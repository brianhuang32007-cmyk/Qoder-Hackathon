window.MF = window.MF || {};
(function (MF) {
  'use strict';

  function office(name, town, phone) {
    return { name: name, address: 'Sample Plaza, ' + town + ', Kenya', phone: phone, hours: 'Mon-Fri 8:00-17:00' };
  }
  var N = 0;
  function P(o) {
    N++;
    var base = {
      id: 'p' + N, currency: 'KES', sourceLink: 'https://example.org/sample/program-' + N,
      lastVerified: '2026-11-' + String(10 + (N % 18)).padStart(2, '0'),
      deadline: '2027-0' + (1 + (N % 9)) + '-' + String(5 + (N % 20)).padStart(2, '0'),
      requiredDocuments: ['National ID', 'Mobile money statement (3 months)'],
      applyRoute: 'direct', fieldPartner: null, loan: null, fundedPct: 0,
      trust: 'verified', status: 'open', sample: true
    };
    for (var k in o) base[k] = o[k];
    if (!base.office) base.office = office(base.provider + ' Office', 'Nairobi', '+254 700 000 ' + String(100 + N));
    return base;
  }
  function R(key, op, value, text) { return { key: key, op: op, value: value, text: text }; }
  var KE = R('country', 'eq', 'Kenya', 'Business is in Kenya');

  MF.PROGRAMS = [
    P({ name: 'Sample Women Traders Grant', provider: 'Sample Market Women Fund', type: 'grant', amountMin: 10000, amountMax: 50000,
      story: 'Helps women who sell in local markets buy stock and grow steady income.',
      rules: [KE, R('womanOwned', 'eq', true, 'Business is owned by a woman'), R('yearsOperating', 'gte', 1, 'Operating at least 1 year')] }),
    P({ name: 'Sample Youth Starter Grant', provider: 'Sample County Youth Office', type: 'grant', amountMin: 5000, amountMax: 30000,
      story: 'Gives young owners a first push to buy tools and stock.',
      rules: [KE, R('yearsOperating', 'lte', 3, 'Operating 3 years or less')] }),
    P({ name: 'Sample Green Farmers Grant', provider: 'Sample Green Growth Trust', type: 'grant', amountMin: 20000, amountMax: 100000,
      story: 'Supports small farmers who want to grow more with less water.',
      rules: [KE, R('businessType', 'eq', 'farming', 'Business is farming')] }),
    P({ name: 'Sample Food Vendor Hygiene Grant', provider: 'Sample Healthy Markets Fund', type: 'grant', amountMin: 8000, amountMax: 25000,
      story: 'Helps food sellers buy clean storage and cooking equipment.',
      rules: [KE, R('businessType', 'eq', 'food', 'Business sells food')] }),
    P({ name: 'Sample Western Kenya Traders Grant', provider: 'Sample Lake Region Fund', type: 'grant', amountMin: 15000, amountMax: 60000,
      story: 'Backs traders in western Kenya who keep their town markets alive.',
      rules: [KE, R('region', 'in', ['Western', 'Nyanza', 'Kisumu', 'Kakamega', 'Bungoma'], 'Business is in western Kenya')],
      applyRoute: 'field_partner', fieldPartner: 'Sample Lakeside Partners', office: office('Sample Lakeside Partners', 'Kisumu', '+254 711 000 201') }),
    P({ name: 'Sample Savings Group Boost Grant', provider: 'Sample Community Savings Trust', type: 'grant', amountMin: 10000, amountMax: 40000,
      story: 'Rewards members of savings groups who save together every week.',
      rules: [KE, R('memberships', 'has', 'savings_group', 'Member of a savings group')] }),
    P({ name: 'Sample Registered Business Upgrade Grant', provider: 'Sample Enterprise Development Office', type: 'grant', amountMin: 30000, amountMax: 150000,
      story: 'Helps registered small businesses upgrade equipment.',
      rules: [KE, R('registered', 'eq', true, 'Business is registered')],
      requiredDocuments: ['National ID', 'Business registration certificate', 'KRA PIN certificate'] }),
    P({ name: 'Sample Tailors Machine Grant', provider: 'Sample Crafts Fund', type: 'grant', amountMin: 15000, amountMax: 45000,
      story: 'Helps tailors buy a sewing machine of their own.',
      rules: [KE, R('businessType', 'eq', 'tailoring', 'Business is tailoring')] }),
    P({ name: 'Sample Fair Microloan', provider: 'Sample Community Microfinance', type: 'microloan', amountMin: 5000, amountMax: 100000,
      story: 'A small loan repaid monthly at a declining balance.',
      rules: [KE, R('yearsOperating', 'gte', 1, 'Operating at least 1 year'), R('hasMobileMoney', 'eq', true, 'Has a mobile money account')],
      loan: { rate: 18, ratePer: 'year', flat: false, upfrontFee: 500, months: 12, freq: 'month', lateFee: 'KES 200 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Market Stall Microloan', provider: 'Sample Traders Sacco', type: 'microloan', amountMin: 3000, amountMax: 50000,
      story: 'Weekly payments that fit traders who sell every day.',
      rules: [KE, R('monthlySales', 'gte', 10000, 'Monthly sales at least KES 10,000')],
      loan: { rate: 2, ratePer: 'month', flat: true, upfrontFee: 1000, months: 6, freq: 'week', lateFee: 'KES 100 per day late', earlyRepay: 'Allowed, full interest still charged' } }),
    P({ name: 'Sample Women Group Microloan', provider: 'Sample Village Banking Network', type: 'microloan', amountMin: 5000, amountMax: 60000,
      story: 'Group loans for women who guarantee each other.',
      rules: [KE, R('womanOwned', 'eq', true, 'Business is owned by a woman'), R('memberships', 'has', 'savings_group', 'Member of a savings group')],
      applyRoute: 'field_partner', fieldPartner: 'Sample Village Banking Network',
      loan: { rate: 1.5, ratePer: 'month', flat: false, upfrontFee: 300, months: 12, freq: 'month', lateFee: 'KES 150 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Farm Input Microloan', provider: 'Sample Agri Credit', type: 'microloan', amountMin: 10000, amountMax: 120000,
      story: 'Pays for seed and fertilizer, repaid after harvest months.',
      rules: [KE, R('businessType', 'eq', 'farming', 'Business is farming')],
      loan: { rate: 20, ratePer: 'year', flat: true, upfrontFee: 1500, months: 9, freq: 'month', lateFee: '5% of missed payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Registered SME Loan', provider: 'Sample Business Bank', type: 'microloan', amountMin: 50000, amountMax: 500000,
      story: 'Larger loans for registered businesses with a bank account.',
      rules: [KE, R('registered', 'eq', true, 'Business is registered'), R('hasBank', 'eq', true, 'Has a bank account')],
      requiredDocuments: ['National ID', 'Business registration certificate', 'Bank statement (6 months)'],
      loan: { rate: 16, ratePer: 'year', flat: false, upfrontFee: 3000, months: 24, freq: 'month', lateFee: '3% per month on arrears', earlyRepay: '2% fee on balance' } }),
    P({ name: 'Sample Repair Shop Tool Loan', provider: 'Sample Artisan Credit', type: 'microloan', amountMin: 5000, amountMax: 40000,
      story: 'Helps repair workers buy tools that pay for themselves.',
      rules: [KE, R('businessType', 'eq', 'repair', 'Business does repairs')],
      loan: { rate: 3, ratePer: 'month', flat: true, upfrontFee: 800, months: 6, freq: 'month', lateFee: 'KES 300 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Kiosk Stock Loan', provider: 'Sample City Microfinance', type: 'microloan', amountMin: 5000, amountMax: 80000,
      story: 'Short loans to restock a shop before busy seasons.',
      rules: [KE, R('businessType', 'in', ['retail', 'food'], 'Business is a shop or food seller')],
      loan: { rate: 2.5, ratePer: 'month', flat: false, upfrontFee: 600, months: 6, freq: 'month', lateFee: 'KES 250 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Crowd Loan for Market Women', provider: 'Sample Crowd Lending Platform', type: 'crowdfunded_loan', amountMin: 10000, amountMax: 80000,
      story: 'Lenders from many places each fund a small part of your loan at zero interest.',
      rules: [KE, R('hasMobileMoney', 'eq', true, 'Has a mobile money account')], fundedPct: 64,
      applyRoute: 'field_partner', fieldPartner: 'Sample Lakeside Partners',
      loan: { rate: 0, ratePer: 'year', flat: false, upfrontFee: 0, months: 12, freq: 'month', lateFee: 'None stated by partner', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Crowd Loan for Farmers', provider: 'Sample Crowd Lending Platform', type: 'crowdfunded_loan', amountMin: 15000, amountMax: 100000,
      story: 'Community lenders help farmers buy equipment, repaid over time.',
      rules: [KE, R('businessType', 'eq', 'farming', 'Business is farming')], fundedPct: 38,
      applyRoute: 'field_partner', fieldPartner: 'Sample Rural Partners',
      loan: { rate: 8, ratePer: 'year', flat: false, upfrontFee: 0, months: 12, freq: 'month', lateFee: 'KES 100 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Crowd Loan for Shops', provider: 'Sample Neighbourhood Lenders', type: 'crowdfunded_loan', amountMin: 10000, amountMax: 60000,
      story: 'Neighbours and supporters fund shop owners in small parts.',
      rules: [KE, R('yearsOperating', 'gte', 1, 'Operating at least 1 year')], fundedPct: 81,
      loan: { rate: 5, ratePer: 'year', flat: false, upfrontFee: 200, months: 10, freq: 'month', lateFee: 'KES 100 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Small Business Pitch Competition', provider: 'Sample Innovation Hub', type: 'competition', amountMin: 25000, amountMax: 200000,
      story: 'Tell your business story and win a cash prize plus mentoring.',
      rules: [KE, R('yearsOperating', 'gte', 1, 'Operating at least 1 year')] }),
    P({ name: 'Sample Women in Business Award', provider: 'Sample Enterprise Awards', type: 'competition', amountMin: 50000, amountMax: 150000,
      story: 'Celebrates women owners who grow and hire in their towns.',
      rules: [KE, R('womanOwned', 'eq', true, 'Business is owned by a woman')] }),
    P({ name: 'Sample Green Idea Challenge', provider: 'Sample Climate Lab', type: 'competition', amountMin: 20000, amountMax: 100000,
      story: 'Prizes for simple ideas that cut waste or save energy.',
      rules: [KE] }),
    P({ name: 'Sample Cooperative Equipment Grant', provider: 'Sample Cooperative Union', type: 'grant', amountMin: 40000, amountMax: 200000,
      story: 'Helps cooperative members share equipment they could not buy alone.',
      rules: [KE, R('memberships', 'has', 'cooperative', 'Member of a cooperative')] }),
    P({ name: 'Sample Instant Business Grant', provider: 'Sample Quick Funds Agency', type: 'grant', amountMin: 50000, amountMax: 500000,
      story: 'Claims to give large grants to anyone within one day.',
      rules: [KE], trust: 'suspicious', status: 'pending_review',
      requiredDocuments: ['National ID', 'Release fee of KES 2,500 paid upfront'] }),
    P({ name: 'Sample Rural Traders Microloan', provider: 'Sample New Lender', type: 'microloan', amountMin: 5000, amountMax: 50000,
      story: 'A new lender we are still checking.',
      rules: [KE], status: 'pending_review',
      loan: { rate: 4, ratePer: 'month', flat: true, upfrontFee: 1000, months: 6, freq: 'week', lateFee: 'Not stated', earlyRepay: 'Not stated' } })
  ];

  MF.SAMPLE_OWNERS = [
    { id: 'o1', name: 'Amina', phone: '+254 700 111 001', profile: {
      businessName: "Amina's Vegetables", businessType: 'food', country: 'Kenya', region: 'Western', town: 'Kakamega',
      yearsOperating: 6, registered: false, monthlySales: 30000, workers: 1, amountNeeded: 20000, purpose: 'Buy more stock and a cool box',
      hasMobileMoney: true, hasBank: false, womanOwned: true, memberships: [], goals: 'Sell more vegetables every week', uncertain: [] } },
    { id: 'o2', name: 'Joseph', phone: '+254 700 111 002', profile: {
      businessName: 'Joseph Kiosk', businessType: 'retail', country: 'Kenya', region: 'Nairobi', town: 'Nairobi',
      yearsOperating: 1, registered: true, monthlySales: 60000, workers: 0, amountNeeded: 50000, purpose: 'Restock and add a fridge',
      hasMobileMoney: true, hasBank: true, womanOwned: false, memberships: [], goals: 'Open a second kiosk', uncertain: [] } },
    { id: 'o3', name: 'Grace', phone: '+254 700 111 003', profile: {
      businessName: "Grace's Fish", businessType: 'food', country: 'Kenya', region: 'Kisumu', town: 'Kisumu',
      yearsOperating: 4, registered: null, monthlySales: 25000, workers: 1, amountNeeded: 30000, purpose: 'Buy a freezer',
      hasMobileMoney: true, hasBank: false, womanOwned: true,
      memberships: [{ groupType: 'savings_group', name: 'Sample Lakeside Savings Group', borrowsThroughIt: true }],
      goals: 'Keep fish fresh longer', uncertain: ['registered'] } }
  ];

  // ---------- Loan math ----------
  function perMonth(rate, per) { return per === 'year' ? rate / 12 : per === 'week' ? rate * 52 / 12 : rate; }
  function irr(cf) {
    function npv(r) { var s = 0; for (var i = 0; i < cf.length; i++) s += cf[i] / Math.pow(1 + r, i); return s; }
    var lo = -0.99, hi = 10;
    if (npv(0) >= 0) return 0;
    // cf0 > 0, later cf < 0: npv rises with r, so npv(mid) > 0 means rate too high
    for (var k = 0; k < 200; k++) { var mid = (lo + hi) / 2; if (npv(mid) > 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  MF.loan = {
    analyze: function (o) {
      var P0 = +o.principal || 0, fee = +o.upfrontFee || 0, months = +o.months || 1, freq = o.freq === 'week' ? 'week' : 'month';
      var mRate = perMonth(+o.rate || 0, o.ratePer || 'month') / 100;
      var ppy = freq === 'week' ? 52 : 12;
      var n = freq === 'week' ? Math.max(1, Math.round(months * 52 / 12)) : months;
      var payment;
      if (o.flat) payment = (P0 + P0 * mRate * months) / n;
      else {
        var r = mRate * 12 / ppy;
        payment = r === 0 ? P0 / n : P0 * r / (1 - Math.pow(1 + r, -n));
      }
      var moneyInHand = P0 - fee, totalRepaid = payment * n;
      var cf = [moneyInHand]; for (var i = 0; i < n; i++) cf.push(-payment);
      var pr = irr(cf), real = (Math.pow(1 + pr, ppy) - 1) * 100;
      var weeklyEq = freq === 'week' ? payment : payment * 12 / 52;
      var ws = +o.weeklySales || 0, share = ws > 0 ? weeklyEq / ws * 100 : null;
      var level = share == null ? 'yellow' : share <= 20 ? 'green' : share <= 35 ? 'yellow' : 'red';
      var flags = [];
      if (fee > 0) flags.push('A fee of ' + MF_kes(fee) + ' is taken before you get the money.');
      if (o.flat) flags.push('Interest is flat: you pay interest on the full amount even after paying some back.');
      if (freq === 'week') flags.push('Payments are every week.');
      if (real > mRate * 1200 * 1.3) flags.push('The real yearly cost is much higher than the quoted rate.');
      if (real > 50) flags.push('The real yearly cost is above 50 percent.');
      if (level === 'red') flags.push('Payments would take more than 35 percent of your weekly sales.');
      return { moneyInHand: Math.round(moneyInHand), totalRepaid: Math.round(totalRepaid), extraCost: Math.round(totalRepaid - moneyInHand),
        quotedYearlyPct: +(mRate * 1200).toFixed(1), realYearlyPct: +real.toFixed(1), payment: Math.round(payment), paymentsCount: n, freq: freq,
        weeklyEquivalent: Math.round(weeklyEq), shareOfWeeklySales: share == null ? null : +share.toFixed(1), level: level, flags: flags };
    }
  };
  function MF_kes(n) { return 'KES ' + Math.round(n).toLocaleString('en-US'); }
  function realCost(p) {
    if (!p.loan) return 0;
    return MF.loan.analyze({ principal: p.amountMax, upfrontFee: p.loan.upfrontFee, rate: p.loan.rate, ratePer: p.loan.ratePer,
      flat: p.loan.flat, months: p.loan.months, freq: p.loan.freq }).realYearlyPct;
  }

  // ---------- Matching ----------
  MF.match = function (profile) {
    if (!profile) return [];
    var unc = profile.uncertain || [], out = [];
    MF.PROGRAMS.forEach(function (p) {
      if (p.status !== 'open' || p.trust !== 'verified') return;
      var likely = false, ok = true, used = [];
      p.rules.forEach(function (r) {
        if (!ok) return;
        var v = profile[r.key];
        used.push(r.text);
        if (r.op === 'has') {
          var ms = profile.memberships || [];
          if (unc.indexOf('memberships') >= 0) { likely = true; return; }
          if (!ms.some(function (m) { return m.groupType === r.value; })) ok = false;
          return;
        }
        if (v === null || v === undefined || v === '' || unc.indexOf(r.key) >= 0) { likely = true; return; }
        var pass = r.op === 'eq' ? v === r.value : r.op === 'gte' ? +v >= r.value : r.op === 'lte' ? +v <= r.value :
          r.op === 'in' ? r.value.indexOf(v) >= 0 : true;
        if (!pass) ok = false;
      });
      if (!ok) return;
      var reasons = used.filter(function (t) { return t !== 'Business is in Kenya'; }).map(function (t) { return t.charAt(0).toLowerCase() + t.slice(1); });
      var reason = 'You qualify because ' + (reasons.length ? reasons.join(' and ') : 'your business is in Kenya') + '.';
      if (likely) reason = 'You qualify because most rules fit; please confirm the details you were unsure about.';
      out.push({ program: p, status: likely ? 'likely' : 'qualifies', reason: reason, rulesUsed: used });
    });
    var order = { grant: 0, microloan: 1, crowdfunded_loan: 1, competition: 2 };
    out.sort(function (a, b) {
      var d = order[a.program.type] - order[b.program.type];
      if (d) return d;
      if (order[a.program.type] === 1) return realCost(a.program) - realCost(b.program);
      return 0;
    });
    return out;
  };

  // ---------- Fine print ----------
  var ITEMS = ['Money in your hand', 'Total you pay back', 'Extra cost of borrowing', 'Interest rate made comparable', 'How interest is counted',
    'Every fee', 'Payment plan', 'Late payment', 'Paying early', 'What you put at risk', 'Automatic deductions', 'Your phone and data',
    'Can the terms change', 'Renewal or rollover', 'Currency', 'Way out'];
  function num(s) { return +String(s).replace(/,/g, ''); }
  function sentence(text, re) {
    var parts = text.split(/(?<=[.!?\n])\s+/);
    for (var i = 0; i < parts.length; i++) if (re.test(parts[i])) return parts[i].trim();
    return '';
  }
  MF.fineprint = function (text, defaults) {
    text = String(text || ''); defaults = defaults || {};
    var t = text.toLowerCase(), L = [];
    function add(i, fact, re, trap) {
      var q = re ? sentence(text, re) : '';
      var stated = !!fact;
      L.push({ n: i + 1, item: ITEMS[i], fact: stated ? fact : 'Not stated', quote: q, stated: stated, trap: trap || null });
    }
    var amtM = text.match(/(?:KES|Ksh|KSh)\s*([\d,]+)/i);
    var principal = amtM ? num(amtM[1]) : (defaults.principal || 0);
    var rateM = t.match(/([\d.]+)\s*%\s*(?:interest\s*)?(?:per|a|each|every|\/)\s*(day|week|month|year|annum)/);
    var feeM = text.match(/(?:fee|charge)[^.\n]*?(?:KES|Ksh)\s*([\d,]+)/i) || text.match(/(?:KES|Ksh)\s*([\d,]+)[^.\n]*?(?:fee|charge)/i);
    var feePctM = t.match(/([\d.]+)\s*%[^.\n]*?(?:fee|charge)/) || t.match(/(?:fee|charge)[^.\n]*?([\d.]+)\s*%/);
    var fee = feeM ? num(feeM[1]) : feePctM ? principal * (+feePctM[1]) / 100 : 0;
    var deducted = /deduct|taken from|withheld|before (?:you|disburs)/.test(t) && fee > 0;
    var flat = /\bflat\b/.test(t), reducing = /reducing|declining/.test(t);
    var weekly = /week/.test(t) && /(?:pay|repay|instal)/.test(t), monthsM = t.match(/(\d+)\s*(month|week)s?/);
    var months = monthsM ? (monthsM[2] === 'week' ? +monthsM[1] * 12 / 52 : +monthsM[1]) : (defaults.months || 0);
    var per = rateM ? (rateM[2] === 'annum' ? 'year' : rateM[2]) : null;
    var rate = rateM ? +rateM[1] : null;
    if (per === 'day') { rate = rate * 365 / 12; per = 'month'; }
    var a = null;
    if (principal && rate != null && months) {
      a = MF.loan.analyze({ principal: principal, upfrontFee: deducted ? fee : 0, rate: rate, ratePer: per, flat: flat || !reducing,
        months: months, freq: weekly ? 'week' : 'month', weeklySales: defaults.weeklySales });
    }
    add(0, principal ? MF_kes(principal - (deducted ? fee : 0)) + (deducted ? ' after the fee is taken out' : '') : '', /KES|Ksh/i,
      deducted ? 'You get less than the loan amount because a fee is taken first.' : null);
    add(1, a ? MF_kes(a.totalRepaid) : '', /repay|pay back|total/i);
    add(2, a ? MF_kes(a.extraCost) : '', null);
    add(3, a ? 'About ' + a.realYearlyPct + '% per year (quoted ' + rateM[0] + ')' : '', /%/,
      a && a.realYearlyPct > 50 ? 'The real yearly cost is very high.' : null);
    add(4, flat ? 'Flat: on the full amount the whole time' : reducing ? 'On the balance that is left' : '', /flat|reducing|declining/i,
      flat ? 'Flat interest makes the loan cost much more than it sounds.' : null);
    add(5, fee ? MF_kes(fee) + ' fee' : '', /fee|charge/i, fee && deducted ? 'Fee is deducted upfront.' : null);
    add(6, a ? a.paymentsCount + ' payments of ' + MF_kes(a.payment) + ' every ' + a.freq : (weekly ? 'Weekly payments' : ''), /week|month|instal/i,
      weekly ? 'Weekly payments start fast; check your sales can cover them.' : null);
    var late = /late|penalt|default/.test(t);
    add(7, late ? 'Penalty for late payment' : '', /late|penalt|default/i, late && /per day|daily/.test(t) ? 'Late charges grow every day.' : null);
    var early = /early|prepay/.test(t);
    add(8, early ? (/no (?:fee|charge|penalty)/.test(t) ? 'Allowed with no charge' : 'Mentioned, check for a charge') : '', /early|prepay/i);
    var coll = /collateral|security|guarantor|seize|log ?book|title deed|household items/.test(t);
    add(9, coll ? 'Something you own or a guarantor is at risk' : '', /collateral|security|guarantor|seize|log ?book|title deed/i,
      coll ? 'You could lose property if you cannot pay.' : null);
    var auto = /auto(?:matic)?[- ]?(?:deduct|debit)|deduct(?:ed)? from your (?:m-?pesa|wallet|account)/.test(t);
    add(10, auto ? 'Money can be taken from your account automatically' : '', /automatic|auto|deduct/i, auto ? 'Money can leave your account without asking.' : null);
    var contacts = /contacts|phone book|call log|sms|messages|location/.test(t);
    add(11, contacts ? 'The lender wants access to your phone data' : '', /contacts|phone book|call log|sms|location/i,
      contacts ? 'Contacts access can be used to shame you to friends and family.' : null);
    var change = /(?:may|can|reserve)[^.\n]*(?:change|vary|amend)/.test(t);
    add(12, change ? 'Lender can change the terms' : '', /change|vary|amend/i, change ? 'Terms can change after you sign.' : null);
    var roll = /roll ?over|renew|extend|extension/.test(t);
    add(13, roll ? 'Rollover or renewal is offered' : '', /roll ?over|renew|extend|extension/i,
      roll ? 'Rollover adds new fees and can trap you in debt.' : null);
    add(14, /kes|ksh|shilling/.test(t) ? 'Kenya shillings (KES)' : '', /KES|Ksh|shilling/i);
    var wayout = /cancel|cooling|withdraw|complain|dispute/.test(t);
    add(15, wayout ? 'A way to cancel or complain is described' : '', /cancel|cooling|withdraw|complain|dispute/i);
    var questions = [];
    L.forEach(function (l) {
      if (!l.stated) questions.push('Please tell me in writing: ' + l.item.toLowerCase() + '?');
      if (l.trap) questions.push('About "' + l.item + '": ' + l.trap + ' Can you explain or remove this?');
    });
    return { lines: L, questions: questions };
  };

  // ---------- Scam check ----------
  MF.scam = function (text) {
    var t = String(text || '').toLowerCase(), reasons = [], bad = 0;
    var feeWord = /(?:upfront|release|processing|registration|activation|clearance)\s*(?:fee|charge|payment)/.test(t) || /pay[^.\n]*(?:fee|charge)[^.\n]*(?:before|to receive|to release)/.test(t);
    if (feeWord && /grant|prize|award|won|winner/.test(t)) { bad += 2; reasons.push('Asks for a fee before giving a grant or prize. Real grants do not charge to release money.'); }
    else if (feeWord) { bad++; reasons.push('Asks for a fee before you receive money.'); }
    if (/you (?:have )?won|congratulations|winner|selected/.test(t)) { bad++; reasons.push('Says you won or were selected without applying.'); }
    if (/urgent|today only|within 24 hours|act now|immediately|expires? (?:today|soon)|last chance/.test(t)) { bad++; reasons.push('Pushes you to act fast.'); }
    if (/\bpin\b|password|otp|secret code|verification code/.test(t)) { bad += 2; reasons.push('Asks for your PIN, password or code. Never share these.'); }
    if (/guaranteed|no checks|everyone qualifies/.test(t)) { bad++; reasons.push('Promises money to everyone with no checks.'); }
    if (/whatsapp only|personal number|send to this number/.test(t)) { bad++; reasons.push('Asks you to pay or talk through a personal number.'); }
    var rating = bad >= 2 ? 'suspicious' : bad === 1 ? 'unverified' : 'looks_ok';
    if (!reasons.length) reasons.push('No common scam signs found. Still check the provider through an official office.');
    return { rating: rating, reasons: reasons };
  };

  MF.SAMPLE_OFFER = 'SAMPLE OFFER - Quick Cash Sample Lenders\n' +
    'Congratulations! You are approved for a loan of KES 20,000.\n' +
    'A processing fee of KES 2,000 will be deducted before disbursement.\n' +
    'Interest is 10% per month, flat rate, for 3 months.\n' +
    'Repay in 13 weekly instalments every Monday.\n' +
    'Late payment penalty: KES 200 per day.\n' +
    'By accepting you allow the app to access your contacts and SMS messages.\n' +
    'If you cannot pay, you may roll over the loan for a rollover fee of 15% of the balance.\n' +
    'The lender may change these terms at any time.';

  // ---------- Self checks ----------
  try {
    var a1 = MF.loan.analyze({ principal: 12000, upfrontFee: 0, rate: 12, ratePer: 'year', flat: false, months: 12, freq: 'month', weeklySales: 5000 });
    console.assert(Math.abs(a1.realYearlyPct - 12.68) < 0.2, 'APR declining 12% nominal ~12.68 effective', a1);
    var a2 = MF.loan.analyze({ principal: 20000, upfrontFee: 2000, rate: 10, ratePer: 'month', flat: true, months: 3, freq: 'week', weeklySales: 6000 });
    console.assert(a2.realYearlyPct > a2.quotedYearlyPct, 'flat+fee real > quoted', a2);
    console.assert(MF.PROGRAMS.length === 24, '24 programs');
    console.assert(MF.match(MF.SAMPLE_OWNERS[0].profile).length > 0, 'Amina has matches');
    console.assert(MF.match(MF.SAMPLE_OWNERS[2].profile).some(function (m) { return m.status === 'likely'; }), 'Grace has likely');
    console.assert(MF.fineprint(MF.SAMPLE_OFFER).lines.length === 16, '16 fineprint lines');
    console.assert(MF.scam('Pay the release fee to get your grant').rating === 'suspicious', 'scam check');
  } catch (e) { console.warn('MicroFind data self-check error', e); }
})(window.MF);
