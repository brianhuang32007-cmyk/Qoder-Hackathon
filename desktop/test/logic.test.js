'use strict';
const test = require('node:test');
const assert = require('node:assert');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'data.js'), 'utf8');
const ctx = { window: {}, console, Math };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const MF = ctx.window.MF;

const TYPES = ['grant', 'microloan', 'crowdfunded_loan', 'competition'];
const owner = (i) => MF.SAMPLE_OWNERS[i].profile;
const line = (r, item) => r.lines.find((l) => l.item === item);

test('every program has id, name, allowed type, sample tag and rule text', () => {
  assert.ok(MF.PROGRAMS.length > 0);
  for (const p of MF.PROGRAMS) {
    assert.ok(p.id && p.name, 'id and name');
    assert.ok(TYPES.includes(p.type), p.name + ' type ' + p.type);
    assert.strictEqual(p.sample, true, p.name + ' sample');
    assert.ok(Array.isArray(p.rules) && p.rules.length > 0);
    for (const r of p.rules) assert.ok(typeof r.text === 'string' && r.text.length > 0);
  }
});

test('program ids are unique', () => {
  const ids = MF.PROGRAMS.map((p) => p.id);
  assert.strictEqual(new Set(ids).size, ids.length);
});

test('no grant carries a loan with interest', () => {
  for (const p of MF.PROGRAMS.filter((x) => x.type === 'grant')) {
    assert.ok(!p.loan || !p.loan.rate, p.name);
  }
});

test('match returns only open and verified programs', () => {
  for (const o of MF.SAMPLE_OWNERS) {
    for (const m of MF.match(o.profile)) {
      assert.strictEqual(m.program.status, 'open');
      assert.strictEqual(m.program.trust, 'verified');
    }
  }
});

test('match never returns pending_review or suspicious, even for a wide-open profile', () => {
  const ms = MF.match({ country: 'US' });
  assert.ok(ms.length > 0);
  for (const m of ms) {
    assert.notStrictEqual(m.program.status, 'pending_review');
    assert.notStrictEqual(m.program.trust, 'suspicious');
  }
});

test('match with no profile returns empty list', () => {
  assert.strictEqual(MF.match(null).length, 0);
});

test('grants rank before loans and loans before competitions', () => {
  const order = { grant: 0, microloan: 1, crowdfunded_loan: 1, competition: 2 };
  for (const o of MF.SAMPLE_OWNERS) {
    const ranks = MF.match(o.profile).map((m) => order[m.program.type]);
    for (let i = 1; i < ranks.length; i++) assert.ok(ranks[i] >= ranks[i - 1], o.name);
  }
});

test('likely status appears when a needed field is null', () => {
  const ms = MF.match(owner(2));
  const reg = ms.find((m) => m.program.rules.some((r) => r.key === 'registered'));
  assert.ok(reg, 'registered program appears');
  assert.strictEqual(reg.status, 'likely');
});

test('fully known profile gives qualifies with a reason', () => {
  const ms = MF.match(owner(0));
  assert.ok(ms.some((m) => m.status === 'qualifies'));
  for (const m of ms) assert.match(m.reason, /^You qualify because/);
});

test('zero interest loan: real yearly about 0, total repaid equals principal', () => {
  const a = MF.loan.analyze({ principal: 12000, rate: 0, ratePer: 'year', months: 12, freq: 'month' });
  assert.ok(Math.abs(a.realYearlyPct) < 0.01);
  assert.strictEqual(a.totalRepaid, 12000);
});

test('every program is a fictional San Francisco sample in USD', () => {
  for (const p of MF.PROGRAMS) {
    assert.match(p.name, /^Sample /, p.name);
    assert.match(p.provider, /^Sample /, p.provider);
    assert.strictEqual(p.currency, 'USD', p.name);
    assert.match(p.sourceLink, /^https:\/\/example\.org\/sample\//, p.name);
    assert.ok(p.rules.some((r) => r.key === 'town' && r.value === 'San Francisco'), p.name + ' San Francisco rule');
    assert.match(p.deadline, /^2027-/, p.name);
    assert.match(p.lastVerified, /^2026-11-/, p.name);
    const words = JSON.stringify(p);
    assert.doesNotMatch(words, /Kenya|KES|M-?Pesa|Kakamega|Nairobi|Kisumu|\bSBA\b|Kiva|OEWD/i, p.name);
  }
  assert.strictEqual(MF.PROGRAMS.length, 24);
  assert.strictEqual(MF.PROGRAMS.map((p) => p.id).join(), Array.from({ length: 24 }, (_, i) => 'p' + (i + 1)).join());
});

test('sample owners are the three San Francisco owners', () => {
  const names = MF.SAMPLE_OWNERS.map((o) => o.name);
  assert.strictEqual(names.join('|'), 'Maria Lopez|Kevin Tran|Grace Chen');
  assert.strictEqual(MF.SAMPLE_OWNERS.map((o) => o.id).join('|'), 'o1|o2|o3');
  for (const o of MF.SAMPLE_OWNERS) {
    assert.strictEqual(o.profile.country, 'US');
    assert.strictEqual(o.profile.region, 'California');
    assert.strictEqual(o.profile.town, 'San Francisco');
    assert.strictEqual(o.profile.currency, 'USD');
  }
  assert.strictEqual(owner(0).businessName, 'La Palma Taqueria');
  assert.strictEqual(owner(0).businessType, 'food');
  assert.strictEqual(owner(1).businessType, 'repair');
  assert.strictEqual(owner(2).businessType, 'tailoring');
  assert.strictEqual(owner(2).registered, null);
  assert.ok(owner(2).uncertain.includes('registered'));
  assert.strictEqual(owner(2).memberships[0].groupType, 'savings_group');
  assert.strictEqual(owner(2).memberships[0].borrowsThroughIt, true);
  assert.strictEqual(owner(0).memberships[0].groupType, 'association');
});

test('held programs: the merchant cash advance and the fee-to-release grant are never shown', () => {
  const held = MF.PROGRAMS.filter((p) => p.status === 'pending_review');
  assert.strictEqual(held.length, 2);
  for (const p of held) assert.strictEqual(p.trust, 'suspicious');
  const mca = held.find((p) => p.loan && p.loan.factor);
  assert.ok(mca, 'merchant cash advance present');
  assert.strictEqual(mca.loan.factor, 1.4);
  assert.strictEqual(mca.loan.freq, 'day');
  // its rate fields give the same total as its factor rate
  const viaRate = MF.loan.analyze({ principal: 10000, rate: mca.loan.rate, ratePer: mca.loan.ratePer, flat: mca.loan.flat, months: mca.loan.months, freq: 'day' });
  assert.strictEqual(viaRate.totalRepaid, 14000);
  const fake = held.find((p) => p.type === 'grant');
  assert.ok(fake.requiredDocuments.some((d) => /\$250/.test(d)));
  for (const o of MF.SAMPLE_OWNERS) for (const m of MF.match(o.profile)) assert.ok(!held.includes(m.program));
});

test('microloans are declining-balance, monthly, 6 to 14 percent a year; crowdfunded loans are 0 percent', () => {
  for (const p of MF.PROGRAMS.filter((x) => x.status === 'open')) {
    if (p.type === 'crowdfunded_loan') {
      assert.strictEqual(p.loan.rate, 0, p.name);
      assert.strictEqual(p.applyRoute, 'field_partner', p.name);
      assert.match(p.fieldPartner, /^Sample /, p.name);
    }
    if (p.type === 'microloan' && p.loan.rate > 0) {
      assert.strictEqual(p.loan.flat, false, p.name);
      assert.strictEqual(p.loan.freq, 'month', p.name);
      assert.strictEqual(p.loan.ratePer, 'year', p.name);
      assert.ok(p.loan.rate >= 6 && p.loan.rate <= 14, p.name);
      assert.ok(p.loan.months >= 12 && p.loan.months <= 60, p.name);
    }
  }
});

test('upfront fee lowers money in hand by the fee', () => {
  const a = MF.loan.analyze({ principal: 20000, upfrontFee: 1500, rate: 12, ratePer: 'year', months: 12 });
  const b = MF.loan.analyze({ principal: 20000, upfrontFee: 0, rate: 12, ratePer: 'year', months: 12 });
  assert.strictEqual(a.moneyInHand, 18500);
  assert.strictEqual(b.moneyInHand - a.moneyInHand, 1500);
  assert.ok(a.realYearlyPct > b.realYearlyPct);
});

test('flat 10% per month for 6 months is far above quoted flat yearly rate', () => {
  const a = MF.loan.analyze({ principal: 10000, rate: 10, ratePer: 'month', flat: true, months: 6, freq: 'month' });
  assert.strictEqual(a.quotedYearlyPct, 120);
  assert.strictEqual(a.totalRepaid, 16000);
  assert.ok(a.realYearlyPct > 120 * 1.5, 'real ' + a.realYearlyPct);
  assert.ok(a.flags.some((f) => /flat/i.test(f)));
});

test('declining 12% nominal is about 12.68% effective', () => {
  const a = MF.loan.analyze({ principal: 12000, rate: 12, ratePer: 'year', months: 12 });
  assert.ok(Math.abs(a.realYearlyPct - 12.68) < 0.2);
});

test('level thresholds green / yellow / red and unknown sales', () => {
  // payment 1000 per month -> weekly equivalent about 230.77
  const base = { principal: 12000, rate: 0, ratePer: 'year', months: 12 };
  assert.strictEqual(MF.loan.analyze({ ...base, weeklySales: 2000 }).level, 'green');
  assert.strictEqual(MF.loan.analyze({ ...base, weeklySales: 1000 }).level, 'yellow');
  assert.strictEqual(MF.loan.analyze({ ...base, weeklySales: 500 }).level, 'red');
  const none = MF.loan.analyze(base);
  assert.strictEqual(none.level, 'yellow');
  assert.strictEqual(none.shareOfWeeklySales, null);
});

test('fineprint returns 16 lines in fixed order', () => {
  const want = ['Money in your hand', 'Total you pay back', 'Extra cost of borrowing', 'Interest rate made comparable',
    'How interest is counted', 'Every fee', 'Payment plan', 'Late payment', 'Paying early', 'What you put at risk',
    'Automatic deductions', 'Your phone and data', 'Can the terms change', 'Renewal or rollover', 'Currency', 'Way out'];
  const r = MF.fineprint(MF.SAMPLE_OFFER);
  assert.strictEqual(r.lines.length, 16);
  assert.strictEqual(JSON.stringify(r.lines.map((l) => l.item)), JSON.stringify(want));
  assert.strictEqual(r.lines.map((l) => l.n).join(), want.map((_, i) => i + 1).join());
});

test('fineprint marks missing items Not stated and asks questions', () => {
  const r = MF.fineprint('Hello, we can lend you money.');
  assert.strictEqual(r.lines.length, 16);
  for (const l of r.lines) { assert.strictEqual(l.stated, false); assert.strictEqual(l.fact, 'Not stated'); }
  assert.ok(r.questions.length >= 16);
  const s = MF.fineprint(MF.SAMPLE_OFFER);
  const early = s.lines.find((l) => l.item === 'Paying early');
  assert.strictEqual(early.stated, false);
  assert.ok(s.questions.some((q) => /paying early/.test(q)));
});

test('SAMPLE_OFFER triggers trap flags', () => {
  const r = MF.fineprint(MF.SAMPLE_OFFER);
  const trap = (item) => r.lines.find((l) => l.item === item).trap;
  assert.ok(trap('Money in your hand'), 'fee deducted');
  assert.ok(trap('How interest is counted'), 'factor rate works like flat');
  assert.match(trap('Interest rate made comparable'), /Factor rate hides the real yearly cost/);
  assert.match(trap('Payment plan'), /every business day/);
  assert.ok(trap('Automatic deductions'), 'daily ACH debit');
  assert.match(trap('What you put at risk'), /confession of judgment/i);
  assert.ok(trap('Renewal or rollover'), 'renewal fee');
  assert.ok(trap('Every fee'), 'origination fee deducted');
  assert.match(r.lines[0].fact, /^\$19,400/);
  assert.strictEqual(line(r, 'Total you pay back').fact, '$27,600');
  assert.strictEqual(line(r, 'Extra cost of borrowing').fact, '$8,200');
  assert.match(line(r, 'Payment plan').fact, /^120 payments of \$230 every business day$/);
  assert.match(line(r, 'Every fee').fact, /origination fee \$600/);
  assert.match(line(r, 'What you put at risk').fact, /Personal guarantee/);
  assert.strictEqual(line(r, 'Currency').fact, 'US dollars (USD)');
  for (const l of r.lines.filter((x) => x.quote)) assert.ok(MF.SAMPLE_OFFER.includes(l.quote), 'quote is from the offer: ' + l.quote);
});

test('older style offer: flat rate and daily late fee still caught, in dollars', () => {
  const r = MF.fineprint('Borrow $10,000 today. A processing fee of $1,000 is deducted before you receive the money. ' +
    'Interest is 10% per month, flat rate, for 3 months. Repay in 13 weekly instalments every Monday. ' +
    'Late payment penalty: $25 per day. By accepting you allow the app to access your contacts and SMS messages. ' +
    'If you cannot pay, you may roll over the loan for a rollover fee of 15% of the balance. The lender may change these terms at any time.');
  const trap = (item) => line(r, item).trap;
  assert.match(r.lines[0].fact, /^\$9,000/);
  assert.ok(trap('How interest is counted'), 'flat');
  assert.ok(trap('Late payment'), 'daily late fee');
  assert.ok(trap('Your phone and data'), 'contacts');
  assert.ok(trap('Renewal or rollover'), 'rollover');
  assert.ok(trap('Can the terms change'), 'terms change');
  assert.match(line(r, 'Payment plan').fact, /^13 payments of \$1,000 every week$/);
  assert.strictEqual(line(r, 'Paying early').stated, false);
});

test('merchant cash advance: real yearly cost far above the factor rate impression, daily debits flagged', () => {
  const a = MF.loan.analyze({ principal: 20000, upfrontFee: 600, factor: 1.38, payment: 230, freq: 'day' });
  assert.strictEqual(a.moneyInHand, 19400);
  assert.strictEqual(a.totalRepaid, 27600);
  assert.strictEqual(a.paymentsCount, 120);
  assert.strictEqual(a.payment, 230);
  assert.strictEqual(a.freq, 'day');
  assert.strictEqual(a.quotedYearlyPct, 38);
  assert.ok(a.realYearlyPct > 38 * 5, 'real ' + a.realYearlyPct);
  assert.ok(a.flags.some((f) => /factor rate/i.test(f)));
  assert.ok(a.flags.some((f) => /every business day/i.test(f)));
  assert.ok(a.flags.some((f) => /much higher than the quoted/i.test(f)));
  assert.strictEqual(a.weeklyEquivalent, 1150);
  // the fine print reader reaches the same numbers from the offer text alone
  const r = MF.fineprint(MF.SAMPLE_OFFER);
  assert.match(line(r, 'Interest rate made comparable').fact, new RegExp('^About ' + a.realYearlyPct + '% per year'));
});

test('daily payments without a factor rate are counted on business days', () => {
  const a = MF.loan.analyze({ principal: 6300, rate: 0, ratePer: 'year', months: 3, freq: 'day' });
  assert.strictEqual(a.paymentsCount, 63);
  assert.strictEqual(a.payment, 100);
  assert.strictEqual(a.weeklyEquivalent, 500);
});

test('scam: advance-fee grant is suspicious, plain text is not', () => {
  const bad = MF.scam('Congratulations! You have won a business grant. Pay the release fee of $250 today to receive it.');
  assert.strictEqual(bad.rating, 'suspicious');
  assert.ok(bad.reasons.length >= 2);
  const ok = MF.scam('The farmers market opens at 8 in the morning on Saturday.');
  assert.strictEqual(ok.rating, 'looks_ok');
  assert.notStrictEqual(ok.rating, 'suspicious');
});

test('scam: asking for a PIN alone is suspicious', () => {
  assert.strictEqual(MF.scam('Send me your bank PIN so we can verify you').rating, 'suspicious');
});

test('scam: SBA grant approved lure with a gift card or Zelle fee is suspicious', () => {
  const r = MF.scam('Congratulations! Your SBA grant of $15,000 is approved. Pay the $250 processing fee by gift card or Zelle today to release your funds.');
  assert.strictEqual(r.rating, 'suspicious');
  assert.ok(r.reasons.some((x) => /fee/i.test(x)), 'fee reason');
  assert.ok(r.reasons.some((x) => /gift card|Zelle/i.test(x)), 'payment method reason');
  assert.ok(r.reasons.some((x) => /approved/i.test(x)), 'approved lure reason');
  assert.ok(r.reasons.some((x) => /act fast/i.test(x)), 'urgency reason');
});

test('scam: each payment-method red flag alone is enough to be suspicious', () => {
  for (const msg of ['Buy three gift cards and send me the codes to get your loan.',
    'Send the deposit by Zelle to hold your grant spot.',
    'Wire the money to our agent and your funds arrive tomorrow.']) {
    assert.strictEqual(MF.scam(msg).rating, 'suspicious', msg);
  }
});

test('scam: a normal application receipt is not suspicious', () => {
  const r = MF.scam('Your application to the Sample Storefront Refresh Grant was received. We will review it in 4 weeks. There is no fee to apply.');
  assert.notStrictEqual(r.rating, 'suspicious');
});
