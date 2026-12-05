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
  const ms = MF.match({ country: 'Kenya' });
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
  assert.ok(trap('How interest is counted'), 'flat');
  assert.ok(trap('Your phone and data'), 'contacts');
  assert.ok(trap('Renewal or rollover'), 'rollover');
  assert.ok(trap('Can the terms change'), 'terms change');
  assert.ok(trap('Late payment'), 'daily late fee');
  assert.match(r.lines[0].fact, /18,000/);
});

test('scam: advance-fee grant is suspicious, plain text is not', () => {
  const bad = MF.scam('Congratulations! You have won a business grant. Pay the release fee of KES 2,500 today to receive it.');
  assert.strictEqual(bad.rating, 'suspicious');
  assert.ok(bad.reasons.length >= 2);
  const ok = MF.scam('The market opens at 8 in the morning on Saturday.');
  assert.strictEqual(ok.rating, 'looks_ok');
  assert.notStrictEqual(ok.rating, 'suspicious');
});

test('scam: asking for a PIN alone is suspicious', () => {
  assert.strictEqual(MF.scam('Send me your M-Pesa PIN so we can verify you').rating, 'suspicious');
});
