window.MF = window.MF || {};
(function (MF) {
  'use strict';

  // All programs, providers, offices and phone numbers below are FICTIONAL sample data
  // for one small business owner in San Francisco. Phone numbers use the 555-01xx range
  // reserved for fiction. Nothing here describes a real organization or program.

  function office(name, neighborhood, phone) {
    return { name: name, address: 'Sample Address, ' + neighborhood + ', San Francisco, CA', phone: phone, hours: 'Mon-Fri 9:00-17:00' };
  }
  var N = 0;
  function P(o) {
    N++;
    var base = {
      id: 'p' + N, currency: 'USD', sourceLink: 'https://example.org/sample/program-' + N,
      lastVerified: '2026-11-' + String(10 + (N % 18)).padStart(2, '0'),
      deadline: '2027-0' + (1 + (N % 9)) + '-' + String(5 + (N % 20)).padStart(2, '0'),
      requiredDocuments: ['Photo ID', 'Business bank statements (3 months)'],
      applyRoute: 'direct', fieldPartner: null, loan: null, fundedPct: 0,
      trust: 'verified', status: 'open', sample: true
    };
    for (var k in o) base[k] = o[k];
    if (!base.office) base.office = office(base.provider + ' Office', 'Mission District', '+1 415 555 ' + String(100 + N).padStart(4, '0'));
    return base;
  }
  function R(key, op, value, text) { return { key: key, op: op, value: value, text: text }; }
  var US = R('country', 'eq', 'US', 'Business is in the United States');
  var SF = R('town', 'eq', 'San Francisco', 'Business is in San Francisco');
  var PLACE_TEXTS = [US.text, SF.text];
  var REG_DOCS = ['Photo ID', 'Business registration certificate', 'Business bank statements (3 months)'];
  var CROWD = 'Sample Neighbor Lending Platform', TRUSTEE = 'Sample Bay Lending Trustee';
  var trusteeOffice = office(TRUSTEE, 'Richmond', '+1 415 555 0190');

  MF.PROGRAMS = [
    // ----- Grants (money that is not repaid) -----
    P({ name: 'Sample Storefront Refresh Grant', provider: 'Sample SF Storefront Fund', type: 'grant', amountMin: 5000, amountMax: 20000,
      story: 'Helps registered shops fix up their storefront: signs, lighting, paint and safety repairs.',
      rules: [US, SF, R('registered', 'eq', true, 'Business is registered with the city')], requiredDocuments: REG_DOCS }),
    P({ name: 'Sample Women Founders Grant', provider: 'Sample Bay Women Founders Fund', type: 'grant', amountMin: 2500, amountMax: 15000,
      story: 'Backs women who own and run a small business that has been open at least a year.',
      rules: [US, SF, R('womanOwned', 'eq', true, 'Business is owned by a woman'), R('yearsOperating', 'gte', 1, 'Operating at least 1 year')] }),
    P({ name: 'Sample Legacy Business Grant', provider: 'Sample Legacy Shops Trust', type: 'grant', amountMin: 5000, amountMax: 25000,
      story: 'Helps long-running neighborhood businesses stay open and upgrade equipment.',
      rules: [US, SF, R('yearsOperating', 'gte', 10, 'Operating 10 years or more')], office: office('Sample Legacy Shops Trust', 'Chinatown', '+1 415 555 0103') }),
    P({ name: 'Sample Small Business Resilience Grant', provider: 'Sample Resilience Fund', type: 'grant', amountMin: 2500, amountMax: 10000,
      story: 'Helps smaller businesses recover from a slow season, a break-in or a repair they did not plan for.',
      rules: [US, SF, R('monthlySales', 'lte', 30000, 'Monthly sales of $30,000 or less'), R('yearsOperating', 'gte', 1, 'Operating at least 1 year')] }),
    P({ name: 'Sample Neighborhood Corridor Grant', provider: 'Sample Corridor Partners', type: 'grant', amountMin: 5000, amountMax: 15000,
      story: 'Supports businesses on busy neighborhood shopping streets that keep the block lively.',
      rules: [US, SF, R('neighborhood', 'in', ['Mission District', 'Chinatown', 'Bayview', 'Tenderloin'],
        'Business is on a listed corridor: Mission District, Chinatown, Bayview or Tenderloin')],
      office: office('Sample Corridor Partners', 'Bayview', '+1 415 555 0105') }),
    P({ name: 'Sample Food Business Equipment Grant', provider: 'Sample Good Food Fund', type: 'grant', amountMin: 5000, amountMax: 20000,
      story: 'Helps food trucks and small restaurants buy fridges, ovens and safe storage.',
      rules: [US, SF, R('businessType', 'eq', 'food', 'Business sells food')] }),
    P({ name: 'Sample Merchant Association Member Grant', provider: 'Sample Merchants Network Fund', type: 'grant', amountMin: 2500, amountMax: 10000,
      story: 'Small grants for members of a neighborhood merchants association.',
      rules: [US, SF, R('memberships', 'has', 'association', 'Member of a merchants association')] }),
    P({ name: 'Sample Makers and Tailors Equipment Grant', provider: 'Sample Craft Trades Fund', type: 'grant', amountMin: 2500, amountMax: 8000,
      story: 'Helps tailors and makers buy machines and tools of their own.',
      rules: [US, SF, R('businessType', 'eq', 'tailoring', 'Business is tailoring or alterations')],
      office: office('Sample Craft Trades Fund', 'Chinatown', '+1 415 555 0108') }),

    // ----- Microloans (repaid with interest, declining balance, monthly) -----
    P({ name: 'Sample Community Microloan', provider: 'Sample Bay Community Lender', type: 'microloan', amountMin: 5000, amountMax: 50000,
      story: 'A community lender loan repaid monthly; interest is charged only on what you still owe.',
      rules: [US, SF, R('yearsOperating', 'gte', 1, 'Operating at least 1 year'), R('hasBank', 'eq', true, 'Has a business bank account')],
      loan: { rate: 8, ratePer: 'year', flat: false, upfrontFee: 150, months: 36, freq: 'month', lateFee: '$25 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Starter Microloan', provider: 'Sample Mission Community Credit', type: 'microloan', amountMin: 5000, amountMax: 25000,
      story: 'For newer businesses that do not yet have a long credit history.',
      rules: [US, SF, R('yearsOperating', 'lte', 3, 'Operating 3 years or less')],
      loan: { rate: 12, ratePer: 'year', flat: false, upfrontFee: 100, months: 24, freq: 'month', lateFee: '$30 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Women Owned Business Loan', provider: 'Sample Women Capital Fund', type: 'microloan', amountMin: 5000, amountMax: 50000,
      story: 'Loans for women-owned businesses with free coaching while you repay.',
      rules: [US, SF, R('womanOwned', 'eq', true, 'Business is owned by a woman')],
      loan: { rate: 7, ratePer: 'year', flat: false, upfrontFee: 0, months: 48, freq: 'month', lateFee: '$25 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Food Truck Equipment Loan', provider: 'Sample Kitchen Capital', type: 'microloan', amountMin: 10000, amountMax: 50000,
      story: 'Pays for kitchen equipment and truck upgrades, repaid over up to five years.',
      rules: [US, SF, R('businessType', 'eq', 'food', 'Business sells food'), R('monthlySales', 'gte', 10000, 'Monthly sales at least $10,000')],
      loan: { rate: 10, ratePer: 'year', flat: false, upfrontFee: 250, months: 60, freq: 'month', lateFee: '5% of the missed payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Repair Shop Tool Loan', provider: 'Sample Trades Credit', type: 'microloan', amountMin: 5000, amountMax: 15000,
      story: 'Helps repair shops buy tools and parts that pay for themselves.',
      rules: [US, SF, R('businessType', 'eq', 'repair', 'Business does repairs')],
      office: office('Sample Trades Credit', 'Outer Sunset', '+1 415 555 0113'),
      loan: { rate: 9, ratePer: 'year', flat: false, upfrontFee: 75, months: 24, freq: 'month', lateFee: '$20 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Retail Inventory Loan', provider: 'Sample Corner Shop Lending', type: 'microloan', amountMin: 5000, amountMax: 30000,
      story: 'Short loans to stock up before a busy season.',
      rules: [US, SF, R('businessType', 'in', ['retail', 'food', 'salon'], 'Business is a shop, salon or food seller')],
      loan: { rate: 14, ratePer: 'year', flat: false, upfrontFee: 200, months: 12, freq: 'month', lateFee: '$35 per late payment', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Legacy Shop Loan', provider: 'Sample Legacy Community Lender', type: 'microloan', amountMin: 5000, amountMax: 40000,
      story: 'Low-rate loans for registered businesses that have served their block for a decade.',
      rules: [US, SF, R('yearsOperating', 'gte', 10, 'Operating 10 years or more'), R('registered', 'eq', true, 'Business is registered with the city')],
      requiredDocuments: REG_DOCS, office: office('Sample Legacy Community Lender', 'Chinatown', '+1 415 555 0115'),
      loan: { rate: 6, ratePer: 'year', flat: false, upfrontFee: 0, months: 60, freq: 'month', lateFee: '$20 per late payment', earlyRepay: 'Allowed, no charge' } }),

    // ----- Crowdfunded loans (0% interest, still repaid) -----
    P({ name: 'Sample Crowd Loan for Women Owners', provider: CROWD, type: 'crowdfunded_loan', amountMin: 1000, amountMax: 15000,
      story: 'Many people each lend a small part of your loan at zero interest. You still pay it all back.',
      rules: [US, SF, R('womanOwned', 'eq', true, 'Business is owned by a woman')], fundedPct: 64,
      applyRoute: 'field_partner', fieldPartner: TRUSTEE, office: trusteeOffice,
      loan: { rate: 0, ratePer: 'year', flat: false, upfrontFee: 0, months: 24, freq: 'month', lateFee: 'None stated by the trustee', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Crowd Loan for New Shops', provider: CROWD, type: 'crowdfunded_loan', amountMin: 1000, amountMax: 10000,
      story: 'Supporters fund newer businesses in small parts at zero interest, repaid monthly.',
      rules: [US, SF, R('yearsOperating', 'lte', 3, 'Operating 3 years or less')], fundedPct: 38,
      applyRoute: 'field_partner', fieldPartner: TRUSTEE, office: trusteeOffice,
      loan: { rate: 0, ratePer: 'year', flat: false, upfrontFee: 0, months: 18, freq: 'month', lateFee: 'None stated by the trustee', earlyRepay: 'Allowed, no charge' } }),
    P({ name: 'Sample Crowd Loan for Neighborhood Businesses', provider: CROWD, type: 'crowdfunded_loan', amountMin: 1000, amountMax: 15000,
      story: 'Neighbors and customers fund local businesses at zero interest.',
      rules: [US, SF, R('yearsOperating', 'gte', 1, 'Operating at least 1 year')], fundedPct: 81,
      applyRoute: 'field_partner', fieldPartner: TRUSTEE, office: trusteeOffice,
      loan: { rate: 0, ratePer: 'year', flat: false, upfrontFee: 0, months: 36, freq: 'month', lateFee: 'None stated by the trustee', earlyRepay: 'Allowed, no charge' } }),

    // ----- Lending circle (0% loan through your own group) -----
    P({ name: 'Sample Lending Circle Loan', provider: 'Sample Lending Circle Network', type: 'microloan', amountMin: 1000, amountMax: 5000,
      story: 'Members of a lending circle take turns borrowing from money the group saves together. Everyone in the circle shares responsibility for repayment.',
      rules: [US, SF, R('memberships', 'has', 'savings_group', 'Member of a lending circle or savings group')],
      office: office('Sample Lending Circle Network', 'Chinatown', '+1 415 555 0119'),
      loan: { rate: 0, ratePer: 'year', flat: false, upfrontFee: 0, months: 10, freq: 'month', lateFee: 'Set by your circle', earlyRepay: 'Allowed, no charge' } }),

    // ----- Competitions and pitch prizes -----
    P({ name: 'Sample Small Business Pitch Prize', provider: 'Sample Startup Hub', type: 'competition', amountMin: 5000, amountMax: 20000,
      story: 'Tell your business story in five minutes and compete for a cash prize plus mentoring.',
      rules: [US, SF, R('yearsOperating', 'gte', 1, 'Operating at least 1 year')] }),
    P({ name: 'Sample Women in Business Pitch Award', provider: 'Sample Founders Awards', type: 'competition', amountMin: 5000, amountMax: 15000,
      story: 'Celebrates women owners who grow and hire in their neighborhood.',
      rules: [US, SF, R('womanOwned', 'eq', true, 'Business is owned by a woman')] }),
    P({ name: 'Sample Green Storefront Challenge', provider: 'Sample Climate Lab', type: 'competition', amountMin: 5000, amountMax: 10000,
      story: 'Prizes for simple ideas that cut waste or save energy in a small shop.',
      rules: [US, SF] }),

    // ----- Held for review (never shown to owners) -----
    P({ name: 'Sample Federal Small Business Grant Release', provider: 'Sample Grant Release Office', type: 'grant', amountMin: 15000, amountMax: 15000,
      story: 'Claims a federal grant is already approved and asks for a processing fee to release it.',
      rules: [US, SF], trust: 'suspicious', status: 'pending_review',
      requiredDocuments: ['Photo ID', 'Processing fee of $250 paid upfront by gift card or Zelle'] }),
    P({ name: 'Sample Fast Cash Advance', provider: 'Sample Quick Capital', type: 'microloan', amountMin: 5000, amountMax: 50000,
      story: 'A merchant cash advance: sold as an advance, repaid like a loan by daily debits from your bank account. We are still checking it.',
      rules: [US, SF], trust: 'suspicious', status: 'pending_review',
      // Factor rate 1.40 over 8 months is the same total as 5% a month flat for 8 months.
      loan: { rate: 5, ratePer: 'month', flat: true, factor: 1.40, upfrontFee: 0, months: 8, freq: 'day',
        lateFee: 'Not stated', earlyRepay: 'Not stated; the full factor amount is still owed' } })
  ];

  MF.SAMPLE_OWNERS = [
    { id: 'o1', name: 'Maria Lopez', phone: '+1 415 555 0101', profile: {
      businessName: 'La Palma Taqueria', businessType: 'food', country: 'US', region: 'California', town: 'San Francisco', neighborhood: 'Mission District',
      currency: 'USD', languages: ['en', 'es'],
      yearsOperating: 4, registered: true, monthlySales: 28000, workers: 2, amountNeeded: 25000,
      purpose: 'A commercial kitchen fridge and equipment for a second food truck',
      hasMobileMoney: true, hasBank: true, womanOwned: true,
      memberships: [{ groupType: 'association', name: 'Mission Merchants Association', borrowsThroughIt: false }],
      goals: 'Open a second food truck', uncertain: [] } },
    { id: 'o2', name: 'Kevin Tran', phone: '+1 415 555 0102', profile: {
      businessName: 'Sunset Spokes', businessType: 'repair', country: 'US', region: 'California', town: 'San Francisco', neighborhood: 'Outer Sunset',
      currency: 'USD', languages: ['en', 'vi'],
      yearsOperating: 1.5, registered: true, monthlySales: 9000, workers: 1, amountNeeded: 8000, purpose: 'Tools and parts inventory',
      hasMobileMoney: true, hasBank: true, womanOwned: false, memberships: [], goals: 'Fix more bikes each week and stock parts', uncertain: [] } },
    { id: 'o3', name: 'Grace Chen', phone: '+1 415 555 0103', profile: {
      businessName: 'Golden Thread Alterations', businessType: 'tailoring', country: 'US', region: 'California', town: 'San Francisco', neighborhood: 'Chinatown',
      currency: 'USD', languages: ['en', 'zh'],
      yearsOperating: 12, registered: null, monthlySales: 6500, workers: 0, amountNeeded: 5000, purpose: 'Two industrial sewing machines',
      hasMobileMoney: false, hasBank: true, womanOwned: true,
      memberships: [{ groupType: 'savings_group', name: 'Chinatown Lending Circle', borrowsThroughIt: true }],
      goals: 'Take on more alteration orders', uncertain: ['registered'] } }
  ];

  // ---------- Money format ----------
  function money(n) {
    var v = Math.round((+n || 0) * 100) / 100, whole = Math.abs(v - Math.round(v)) < 0.005;
    var s = Math.abs(v).toLocaleString('en-US', whole ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return (v < 0 ? '-' : '') + '$' + s;
  }

  // ---------- Loan math ----------
  // Payments per year: daily debits happen on business days (about 21 a month, 252 a year).
  var PPY = { day: 252, week: 52, month: 12 };
  function perMonth(rate, per) { return per === 'year' ? rate / 12 : per === 'week' ? rate * 52 / 12 : per === 'day' ? rate * 365 / 12 : rate; }
  function irr(cf) {
    function npv(r) { var s = 0; for (var i = 0; i < cf.length; i++) s += cf[i] / Math.pow(1 + r, i); return s; }
    var lo = -0.99, hi = 10;
    if (npv(0) >= 0) return 0;
    // cf0 > 0, later cf < 0: npv rises with r, so npv(mid) > 0 means rate too high
    for (var k = 0; k < 200; k++) { var mid = (lo + hi) / 2; if (npv(mid) > 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }
  MF.loan = {
    // Inputs: principal, upfrontFee, rate, ratePer (day|week|month|year), flat, months, freq (day|week|month), weeklySales.
    // Optional: factor (total repaid = principal x factor), payment (amount each time), payments (count).
    analyze: function (o) {
      var P0 = +o.principal || 0, fee = +o.upfrontFee || 0, months = +o.months || 1;
      var freq = o.freq === 'week' || o.freq === 'day' ? o.freq : 'month';
      var ppy = PPY[freq], factor = +o.factor || 0;
      var mRate = perMonth(+o.rate || 0, o.ratePer || 'month') / 100;
      var givenCount = +o.payments > 0, givenPay = +o.payment > 0;
      var n = givenCount ? Math.round(+o.payments) : Math.max(1, Math.round(months * ppy / 12));
      var payment, totalRepaid, quoted;
      if (factor > 0) {
        totalRepaid = P0 * factor;
        if (givenPay && !givenCount) n = Math.max(1, Math.round(totalRepaid / +o.payment));
        payment = totalRepaid / n;
        quoted = (factor - 1) * 100; // what a factor rate "sounds like" as a percent
      } else if (givenPay && givenCount) {
        payment = +o.payment; totalRepaid = payment * n;
        quoted = P0 > 0 ? (totalRepaid / P0 - 1) * 100 * ppy / n : 0;
      } else {
        if (o.flat) payment = (P0 + P0 * mRate * months) / n;
        else {
          var r = mRate * 12 / ppy;
          payment = r === 0 ? P0 / n : P0 * r / (1 - Math.pow(1 + r, -n));
        }
        totalRepaid = payment * n;
        quoted = mRate * 1200;
      }
      var moneyInHand = P0 - fee;
      var cf = [moneyInHand]; for (var i = 0; i < n; i++) cf.push(-payment);
      var pr = irr(cf), real = (Math.pow(1 + pr, ppy) - 1) * 100;
      var weeklyEq = freq === 'week' ? payment : freq === 'day' ? payment * 5 : payment * 12 / 52;
      var ws = +o.weeklySales || 0, share = ws > 0 ? weeklyEq / ws * 100 : null;
      var level = share == null ? 'yellow' : share <= 20 ? 'green' : share <= 35 ? 'yellow' : 'red';
      var flags = [];
      if (fee > 0) flags.push('A fee of ' + money(fee) + ' is taken before you get the money.');
      if (factor > 0) flags.push('Factor rate hides the real yearly cost: the charge is fixed on the full amount, so paying it down does not lower it.');
      else if (o.flat) flags.push('Interest is flat: you pay interest on the full amount even after paying some back.');
      if (freq === 'day') flags.push('Payments are taken every business day.');
      if (freq === 'week') flags.push('Payments are every week.');
      if (real > quoted * 1.3) flags.push('The real yearly cost is much higher than the quoted rate.');
      if (real > 50) flags.push('The real yearly cost is above 50 percent.');
      if (level === 'red') flags.push('Payments would take more than 35 percent of your weekly sales.');
      return { moneyInHand: Math.round(moneyInHand), totalRepaid: Math.round(totalRepaid), extraCost: Math.round(totalRepaid - moneyInHand),
        quotedYearlyPct: +quoted.toFixed(1), realYearlyPct: +real.toFixed(1), payment: Math.round(payment), paymentsCount: n, freq: freq,
        weeklyEquivalent: Math.round(weeklyEq), shareOfWeeklySales: share == null ? null : +share.toFixed(1), level: level, flags: flags };
    }
  };
  function realCost(p) {
    if (!p.loan) return 0;
    return MF.loan.analyze({ principal: p.amountMax, upfrontFee: p.loan.upfrontFee, rate: p.loan.rate, ratePer: p.loan.ratePer,
      flat: p.loan.flat, factor: p.loan.factor, months: p.loan.months, freq: p.loan.freq }).realYearlyPct;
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
      var reasons = used.filter(function (t) { return PLACE_TEXTS.indexOf(t) < 0; }).map(function (t) { return t.charAt(0).toLowerCase() + t.slice(1); });
      var reason = 'You qualify because ' + (reasons.length ? reasons.join(' and ') : 'your business is in San Francisco') + '.';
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
  function splitSentences(text) {
    return text.split(/(?<=[.!?])\s+|\s*\n\s*/).map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function sentence(text, re) {
    var parts = splitSentences(text);
    for (var i = 0; i < parts.length; i++) if (re.test(parts[i])) return parts[i];
    return '';
  }
  function amounts(s) {
    var out = [], re = /(?:\$|\bUSD\s*)\s*(\d[\d,]*(?:\.\d+)?)/gi, m;
    while ((m = re.exec(s))) out.push(num(m[1]));
    return out;
  }
  var NOT_PRINCIPAL = /fee|charge|debit|payment|instal|repa|late|penalt|renew|roll ?over|total/i;
  MF.fineprint = function (text, defaults) {
    text = String(text || ''); defaults = defaults || {};
    var t = text.toLowerCase(), L = [], S = splitSentences(text);
    function add(i, fact, src, trap) {
      var q = typeof src === 'string' ? src : src ? sentence(text, src) : '';
      var stated = !!fact;
      L.push({ n: i + 1, item: ITEMS[i], fact: stated ? fact : 'Not stated', quote: q, stated: stated, trap: trap || null });
    }

    // Amount borrowed
    var principalS = S.filter(function (s) { return amounts(s).length && /advance|loan|borrow|approved for|financing|credit/i.test(s) && !NOT_PRINCIPAL.test(s); })[0] ||
      S.filter(function (s) { return amounts(s).length && !NOT_PRINCIPAL.test(s); })[0] || '';
    var principal = principalS ? amounts(principalS)[0] : (+defaults.principal || 0);

    // Price: factor rate or interest rate
    var factorM = t.match(/factor(?:\s+rate)?\s*(?:of|is|:)?\s*(\d+(?:\.\d+)?)/);
    var factor = factorM && +factorM[1] > 1 && +factorM[1] < 3 ? +factorM[1] : 0;
    var rateM = t.match(/([\d.]+)\s*%\s*(?:interest\s*)?(?:per|a|each|every|\/)\s*(day|week|month|year|annum)/) ||
      t.match(/([\d.]+)\s*%\s*(apr|annual|yearly)/);
    var per = rateM ? (/annum|apr|annual|yearly/.test(rateM[2]) ? 'year' : rateM[2]) : null;
    var rate = rateM ? +rateM[1] : null;
    var quotedPer = per;
    if (per === 'day') { rate = rate * 365 / 12; per = 'month'; }

    // Fees taken at the start (renewal and late charges are counted separately)
    var fee = 0, deducted = false, feeList = [];
    S.forEach(function (s) {
      if (!/\bfee|\bcharge/i.test(s) || /\bno (?:fee|charge)|without (?:a )?(?:fee|charge)/i.test(s)) return;
      var nameM = s.match(/([a-z]+)\s+(?:fee|charge)\b/i), name = nameM ? nameM[1].toLowerCase() : 'fee';
      if (/^(?:a|an|the|this|any|of)$/.test(name)) name = 'other';
      var amt = amounts(s)[0], pctM = s.match(/([\d.]+)\s*%/);
      var later = /late|penalt|renew|roll ?over|extend|extension/i.test(s);
      var value = amt != null ? amt : pctM && principal ? principal * (+pctM[1]) / 100 : null;
      feeList.push(name + ' fee ' + (value != null ? money(value) + (later ? ' (only if it applies)' : '') : '(amount not stated' + (later ? ', only if it applies)' : ')')));
      if (later || value == null) return;
      fee += value;
      if (/deduct|taken (?:out|from)|withheld|before (?:you|disburs|funding)|from the (?:advance|loan)/i.test(s)) deducted = true;
    });

    // Payment schedule
    var payS = S.filter(function (s) { return /repa|payment|instal|debit|withdraw/i.test(s) && !/late|penalt|renew|roll ?over/i.test(s); });
    var payText = payS.join(' ').toLowerCase();
    var freq = /daily|every (?:business |working )?day|each (?:business |working )?day|per (?:business )?day/.test(payText) ? 'day' :
      /week|monday|tuesday|wednesday|thursday|friday/.test(payText) ? 'week' : 'month';
    var payStated = payS.length > 0 && (/daily|week|month|day|monday|tuesday|wednesday|thursday|friday/.test(payText));
    var paymentAmt = 0;
    payS.forEach(function (s) {
      if (paymentAmt || /total/i.test(s)) return;
      var v = amounts(s).filter(function (x) { return x !== principal; })[0];
      if (v) paymentAmt = v;
    });
    var countM = payText.match(/(\d+)\s*(?:daily |weekly |monthly |business[- ]day )?(?:payments|instal|debits)/);
    var count = countM ? +countM[1] : 0;
    var termM = t.match(/(?:for|over|term of|within)\s*(\d+)\s*(month|week|day)s?\b/) || t.match(/(\d+)\s*(month|week)s?\b(?! ?ly)/);
    var months = termM ? (termM[2] === 'week' ? +termM[1] * 12 / 52 : termM[2] === 'day' ? +termM[1] * 12 / 365 : +termM[1]) : (+defaults.months || 0);

    var upfront = deducted ? fee : 0, inHand = principal - upfront, a = null, totalOnly = 0;
    if (principal && factor) {
      if (paymentAmt || count || months) {
        a = MF.loan.analyze({ principal: principal, upfrontFee: upfront, factor: factor, payment: paymentAmt, payments: count,
          months: months, freq: freq, weeklySales: defaults.weeklySales });
      } else totalOnly = principal * factor;
    } else if (principal && rate != null && months) {
      a = MF.loan.analyze({ principal: principal, upfrontFee: upfront, rate: rate, ratePer: per, flat: /\bflat\b/.test(t) || !/reducing|declining/.test(t),
        months: months, freq: freq, weeklySales: defaults.weeklySales });
    } else if (principal && paymentAmt && (count || months)) {
      a = MF.loan.analyze({ principal: principal, upfrontFee: upfront, payment: paymentAmt,
        payments: count || Math.max(1, Math.round(months * PPY[freq] / 12)), freq: freq, weeklySales: defaults.weeklySales });
    }
    var flat = /\bflat\b/.test(t), reducing = /reducing|declining/.test(t);

    // 1-3: money in hand, total, extra cost
    add(0, principal ? money(inHand) + (deducted ? ' after the fee is taken out (you borrow ' + money(principal) + ')' : '') : '', principalS || null,
      deducted ? 'You get less than the amount on the offer because a fee is taken first.' : null);
    add(1, a ? money(a.totalRepaid) : totalOnly ? money(totalOnly) : '', /repa|pay back|total|factor/i);
    add(2, a ? money(a.extraCost) : totalOnly ? money(totalOnly - inHand) : '', null);

    // 4: comparable yearly rate
    var rateTrap = [];
    if (factor) rateTrap.push('Factor rate hides the real yearly cost.');
    else if (a && !rateM) rateTrap.push('No yearly rate is stated.');
    else if (rateM && quotedPer !== 'year') rateTrap.push('The rate is quoted per ' + quotedPer + ', not per year.');
    if (a && a.realYearlyPct > 50) rateTrap.push('The real yearly cost is very high.');
    var rateFact = a ? 'About ' + a.realYearlyPct + '% per year' +
      (factor ? ' (the offer only gives a factor rate of ' + factor + ', which sounds like ' + a.quotedYearlyPct + '%)' :
        rateM ? ' (quoted ' + rateM[0] + ')' : ' (worked out from the payments; no rate was quoted)') : '';
    add(3, rateFact, /%|factor|apr/i, rateTrap.length ? rateTrap.join(' ') : null);

    // 5: how interest is counted
    add(4, factor ? 'Factor rate: a fixed charge on the full amount for the whole time' : flat ? 'Flat: on the full amount the whole time' : reducing ? 'On the balance that is left' : '',
      /factor|flat|reducing|declining/i,
      factor ? 'A factor rate works like flat interest: paying it down, or paying early, does not lower the charge.' :
        flat ? 'Flat interest makes the loan cost much more than it sounds.' : null);

    // 6: fees
    add(5, feeList.join('; '), /fee|charge/i, fee && deducted ? 'Fee is deducted upfront.' : null);

    // 7: payment plan
    var every = freq === 'day' ? 'business day' : freq;
    add(6, a ? a.paymentsCount + ' payments of ' + money(a.payment) + ' every ' + every :
      payStated ? (freq === 'day' ? 'Daily payments' : freq === 'week' ? 'Weekly payments' : 'Monthly payments') : '',
      /debit|week|month|daily|instal|repa/i,
      payStated && freq === 'day' ? 'Money is taken every business day, even on slow sales days.' :
        payStated && freq === 'week' ? 'Weekly payments start fast; check your sales can cover them.' : null);

    // 8: late payment
    var lateS = sentence(text, /late|penalt|default/i), late = !!lateS;
    add(7, late ? 'Penalty for late payment' : '', lateS, late && /per day|daily|each day|every day/i.test(lateS) ? 'Late charges grow every day.' : null);

    // 9: paying early
    var earlyRe = /(?:pay(?:ing)?|repay(?:ing|ment)?|pay ?off)[^.\n]*\bearly|\bearly (?:re)?pay|prepay/i, earlyS = sentence(text, earlyRe);
    add(8, earlyS ? (/no (?:fee|charge|penalty)|without (?:a )?(?:fee|charge|penalty)|free of charge/i.test(earlyS) ? 'Allowed with no charge' : 'Mentioned, check for a charge') : '', earlyS);

    // 10: what is at risk
    var risk = [];
    if (/personal guarant|guarantor/.test(t)) risk.push('Personal guarantee: you are personally responsible, not only the business');
    if (/confession of judg/.test(t)) risk.push('Confession of judgment: you agree in advance not to defend yourself in court');
    if (/collateral|security interest|\blien\b|\bucc\b|seize|title/.test(t)) risk.push('Business or personal property can be claimed');
    var riskTrap = risk.length ? ((/confession of judg/.test(t) ? 'A confession of judgment lets the lender ask a court for a judgment against you without you getting to defend yourself first. ' : '') +
      'You could lose personal savings or property if you cannot pay. Have a trusted advisor read this.') : null;
    add(9, risk.join('; '), /guarant|confession|collateral|security interest|lien|ucc|seize|title/i, riskTrap);

    // 11: automatic deductions
    var auto = /\bach\b|auto(?:matic(?:ally)?)?[- ]?(?:deduct|debit|withdraw)|debit(?:ed)? from your|deduct(?:ed)? from your (?:bank|business|checking|account)|withdrawn from your|holdback/.test(t);
    add(10, auto ? 'Money is taken from your bank account automatically' + (freq === 'day' ? ' every business day' : '') : '',
      /\bach\b|automatic|auto|debit|withdrawn/i, auto ? 'Money can leave your account without asking, even when the balance is low.' : null);

    // 12: phone and data
    var phone = /contacts|phone book|call log|\bsms\b|messages|location/.test(t), login = /bank login|banking password|online banking|bank password/.test(t);
    add(11, phone || login ? (login ? 'The lender wants your online banking login' : 'The lender wants access to your phone data') : '',
      /contacts|phone book|call log|sms|messages|location|login|password/i,
      login ? 'Never share your banking login; it gives full access to your account.' : phone ? 'Contacts access can be used to shame you to friends and family.' : null);

    // 13: can terms change
    var change = /(?:may|can|reserve)[^.\n]*(?:change|vary|amend)/.test(t);
    add(12, change ? 'Lender can change the terms' : '', /change|vary|amend/i, change ? 'Terms can change after you sign.' : null);

    // 14: renewal or rollover
    var roll = /roll ?over|renew|extend|extension/.test(t);
    add(13, roll ? 'Renewal or rollover is offered' + (/renew[^.\n]*fee|fee[^.\n]*renew|roll ?over fee/.test(t) ? ', with a fee' : '') : '',
      /roll ?over|renew|extend|extension/i, roll ? 'Renewal or rollover adds new fees and can trap you in debt.' : null);

    // 15: currency
    var foreign = /€|£|\beur\b|\bgbp\b|\bmxn\b|peso|yuan|\brmb\b/.test(t), usd = /\$|\busd\b|dollar/.test(t);
    add(14, foreign ? 'A currency other than US dollars' : usd ? 'US dollars (USD)' : '', /\$|usd|dollar|€|£|eur|peso|yuan/i,
      foreign ? 'Repayments can rise if the exchange rate changes.' : null);

    // 16: way out
    var wayout = /cancel|cooling[- ]off|right to (?:withdraw|rescind)|complain|dispute|regulat/.test(t);
    add(15, wayout ? 'A way to cancel or complain is described' : '', /cancel|cooling|right to|complain|dispute|regulat/i);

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
    var feeWord = /(?:upfront|release|processing|registration|activation|clearance|transfer|unlock)\s*(?:fee|charge|payment)/.test(t) ||
      /pay[^.\n]*(?:fee|charge)[^.\n]*(?:before|to receive|to release|to unlock|release)/.test(t);
    if (feeWord && /grant|prize|award|won|winner|funds/.test(t)) { bad += 2; reasons.push('Asks for a fee to release a grant, prize or funds. Real grants do not charge to release money.'); }
    else if (feeWord) { bad++; reasons.push('Asks for a fee before you receive money.'); }
    if (/gift ?cards?|\bzelle\b|wire (?:transfer|the|it|money|funds)|\bwire\b[^.\n]*\$|western union|moneygram|bitcoin|crypto|cash ?app|venmo|prepaid (?:debit )?card/.test(t)) {
      bad += 2; reasons.push('Asks for payment by gift card, Zelle, wire, payment app or crypto. These are common in scams because the money is hard to get back.');
    }
    if (/(?:sba|federal|government|governor|city|state|irs|treasury)[^.\n]*grant|grant[^.\n]*(?:is |has been )?(?:approved|awarded|guaranteed)/.test(t) &&
      /approved|awarded|won|selected|congratulations|guaranteed/.test(t)) {
      bad++; reasons.push('Says a government grant is already approved without an application. Check with the agency through its official website or office, not the contact in this message.');
    }
    if (/you (?:have )?won|congratulations|winner|selected/.test(t)) { bad++; reasons.push('Says you won or were selected without applying.'); }
    if (/urgent|today only|within 24 hours|act now|immediately|expires? (?:today|soon)|last chance|(?:pay|send)[^.\n]*\btoday\b/.test(t)) { bad++; reasons.push('Pushes you to act fast.'); }
    if (/\bpin\b|password|\botp\b|secret code|verification code|bank login|online banking login/.test(t)) { bad += 2; reasons.push('Asks for your PIN, password, login or code. Never share these.'); }
    if (/social security number|\bssn\b/.test(t)) { bad++; reasons.push('Asks for your Social Security number by message.'); }
    if (/guaranteed|no checks|no credit check|everyone qualifies/.test(t)) { bad++; reasons.push('Promises money to everyone with no checks.'); }
    if (/whatsapp only|text only|personal number|send to this number|text this number/.test(t)) { bad++; reasons.push('Asks you to pay or talk through a personal number.'); }
    var rating = bad >= 2 ? 'suspicious' : bad === 1 ? 'unverified' : 'looks_ok';
    if (!reasons.length) reasons.push('No common scam signs found. Still check the provider through an official office.');
    return { rating: rating, reasons: reasons };
  };

  MF.SAMPLE_OFFER = 'SAMPLE OFFER - Sample Quick Capital\n' +
    'You are approved for a $20,000 advance.\n' +
    'Factor rate 1.38.\n' +
    'Repaid by daily ACH debit of $230 from your business account.\n' +
    'A 3% origination fee is deducted from the advance.\n' +
    'A personal guarantee is required.\n' +
    'You agree to a confession of judgment.\n' +
    'A renewal fee applies if you renew early.';

  // ---------- Self checks ----------
  try {
    var a1 = MF.loan.analyze({ principal: 12000, upfrontFee: 0, rate: 12, ratePer: 'year', flat: false, months: 12, freq: 'month', weeklySales: 1500 });
    console.assert(Math.abs(a1.realYearlyPct - 12.68) < 0.2, 'APR declining 12% nominal ~12.68 effective', a1);
    var a2 = MF.loan.analyze({ principal: 20000, upfrontFee: 600, factor: 1.38, payment: 230, freq: 'day', weeklySales: 6500 });
    console.assert(a2.realYearlyPct > a2.quotedYearlyPct * 3, 'factor rate real >> quoted', a2);
    console.assert(MF.PROGRAMS.length === 24, '24 programs');
    console.assert(MF.match(MF.SAMPLE_OWNERS[0].profile).length > 0, 'Maria has matches');
    console.assert(MF.match(MF.SAMPLE_OWNERS[2].profile).some(function (m) { return m.status === 'likely'; }), 'Grace has likely');
    console.assert(MF.fineprint(MF.SAMPLE_OFFER).lines.length === 16, '16 fineprint lines');
    console.assert(MF.scam('Pay the release fee to get your grant').rating === 'suspicious', 'scam check');
  } catch (e) { console.warn('MicroFind data self-check error', e); }
})(window.MF);
