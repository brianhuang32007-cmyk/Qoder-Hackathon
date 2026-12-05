/* Review terms (#/review/:id): one loan or grant, scanned by the agents before the owner applies.
   Features chosen by a 3-agent discussion (owner advocate, risk reviewer, builder):
   type badge and "You must repay", real cost in dollars first, warnings with the quoted words,
   "Not stated" shown as a warning, eligibility rule by rule, fine print checklist, questions to ask,
   documents + how to apply + deadline, ask-about-this-program, and a permanent disclaimer.
   No "safe / avoid" verdict: the app compares and explains, it never recommends.
   Data: POST /api/programs/:id/review on the agent server (eligibility, Terms, fine print agents). */
(function () {
  if (!window.MF) return;
  var esc = MF.esc;
  if (!document.querySelector('link[data-rv]')) {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'review.css'; l.setAttribute('data-rv', '1'); document.head.appendChild(l);
  }

  var cache = {}; // id|amount -> review
  var state = { id: null, amount: null, loading: false, error: null, ask: null, askBusy: false, docs: {} };

  var TYPE = { grant: ['Grant', 'Not repaid'], competition: ['Prize competition', 'Not repaid'], microloan: ['Loan', 'You must repay'], crowdfunded_loan: ['Crowdfunded loan', 'You must repay'] };
  var FLAG = {
    very_high_interest: 'The real yearly cost is very high (over 50%).',
    hidden_fees: 'A fee is taken out before you get the money.',
    payments_exceed_income: 'Payments would take more than a third of your weekly sales.',
    early_repayment_penalty: 'Paying early costs extra.',
    foreign_currency: 'The loan is not in your local money, so payments can rise.'
  };
  var TRAP = {
    fees_deducted_upfront: 'Fees are taken before the money reaches you.',
    rate_without_yearly: 'The rate is quoted per week or month, which hides the yearly cost.',
    flat_rate_presented_as_normal: 'Interest is flat: charged on the full amount even after you pay some back.',
    required_savings_or_insurance: 'Required savings or insurance raise the real cost.',
    payments_start_immediately: 'Payments start right away.',
    unlimited_penalties: 'Late penalties keep growing with no limit.',
    excessive_collateral: 'You may have to put land, a vehicle or household goods at risk.',
    contacts_access: 'The lender wants access to your phone contacts.',
    auto_rollover_fees: 'Extending the loan adds new fees.',
    important_not_stated: 'An important term is not stated.'
  };
  var ITEM = { money_in_hand: 'Money in your hand', total_repaid: 'Total you pay back', extra_cost: 'Extra cost of borrowing', yearly_rate: 'Yearly rate', interest_method: 'How interest is counted', fees: 'Every fee', payment_plan: 'Payment plan', late_payment: 'Late payment', early_repayment: 'Paying early', collateral_risk: 'What you put at risk', automatic_deductions: 'Automatic deductions', phone_data_access: 'Your phone and data', rate_changes: 'Can the terms change', renewal_rollover: 'Renewal or rollover', currency: 'Currency', way_out: 'Way out' };

  function money(n, cur) {
    if (n == null) return 'Cannot calculate';
    var c = (cur || 'USD').toUpperCase(), v = Math.abs(Math.round(n)).toLocaleString('en-US'), neg = n < 0 ? '-' : '';
    return c === 'USD' ? neg + '$' + v : neg + c + ' ' + v;
  }
  function online() { return !!(MF.api && MF.api.online); }
  function profile() { return MF.state && MF.state.profile; }
  function key() { return state.id + '|' + (state.amount || ''); }

  function load() {
    var p = profile();
    if (!online() || !p || state.loading || cache[key()]) return;
    state.loading = true; state.error = null;
    var k = key();
    MF.api.post('/api/programs/' + encodeURIComponent(state.id) + '/review', { profile: MF.api.toServerProfile(p), amount_local: state.amount || undefined }, 90000)
      .then(function (r) { cache[k] = r; }, function (e) { state.error = String((e && e.message) || e); })
      .then(function () { state.loading = false; if (onPage()) MF.render(); });
  }
  function onPage() { return /^#\/review\//.test(location.hash || ''); }

  function section(title, body, id) { return '<section class="rv-sec"' + (id ? ' id="' + id + '"' : '') + '><h2>' + esc(title) + '</h2>' + body + '</section>'; }

  function view(r) {
    var p = r.program, cur = p.currency, isLoan = p.type === 'microloan' || p.type === 'crowdfunded_loan', hasRate = !!(p.interest_rate && p.repayment_term);
    var type = TYPE[p.type] || [p.type, ''];
    var fp = r.fine_print, t = r.terms;
    var warnings = [];
    (t ? t.warning_flags : []).forEach(function (f) { if (FLAG[f]) warnings.push({ text: FLAG[f], quote: null }); });
    (fp ? fp.lines : []).forEach(function (l) { if (l.trap_flag && l.trap_flag !== 'important_not_stated' && TRAP[l.trap_flag]) warnings.push({ text: TRAP[l.trap_flag], quote: l.source_quote }); });
    var seen = {}; warnings = warnings.filter(function (w) { if (seen[w.text]) return false; seen[w.text] = 1; return true; });
    var notStated = fp ? fp.lines.filter(function (l) { return l.status === 'not_stated'; }) : [];
    var e = r.eligibility;
    var pass = e.rules.filter(function (x) { return x.result === 'pass'; }).length, fail = e.rules.filter(function (x) { return x.result === 'fail'; }).length, unk = e.rules.length - pass - fail;
    var eligWord = e.status === 'qualifies' ? 'You meet every rule' : e.status === 'likely' ? 'You may qualify' : 'You do not meet every rule';

    var head = '<header class="rv-head"><div class="rv-badges"><span class="rv-type" data-loan="' + isLoan + '">' + esc(type[0]) + '</span><span class="rv-repay" data-loan="' + isLoan + '">' + esc(type[1]) + '</span>' +
      '<span class="rv-trust" data-tone="' + esc(r.trust.rating) + '">' + esc(r.trust.rating === 'verified' ? 'Verified' : 'Not verified') + '</span>' + (p.is_real ? '<span class="rv-real">Real program · checked ' + esc(p.last_verified || '') + '</span>' : '<span class="rv-sample">Sample data</span>') + '</div>' +
      '<h1>' + esc(p.name) + '</h1><p class="rv-provider">' + esc(p.provider) + (p.summary ? ' · ' + esc(p.summary) : '') + '</p></header>';

    var summary = '<div class="rv-summary">' +
      '<div class="rv-box"><span>Can I get this?</span><b data-tone="' + e.status + '">' + esc(eligWord) + '</b><em>' + pass + ' met · ' + fail + ' not met · ' + unk + ' to confirm</em></div>' +
      (isLoan && !hasRate ? '<div class="rv-box"><span>Cost</span><b data-tone="warn">Not stated</b><em>You must repay · ask the lender</em></div>' : isLoan ? '<div class="rv-box"><span>You get / you pay back</span><b>' + esc(money(fp && fp.money_in_hand, cur)) + ' / ' + esc(money(t && t.total_repaid_local, cur)) + '</b><em>' + esc(t ? money(t.payment_amount, cur) + ' ' + t.payment_frequency : '') + '</em></div>'
        : '<div class="rv-box"><span>Amount</span><b>' + esc(money(p.amount_min, cur)) + ' to ' + esc(money(p.amount_max, cur)) + '</b><em>Not repaid</em></div>') +
      '<div class="rv-box"><span>Warnings</span><b data-tone="' + (warnings.length ? 'warn' : 'ok') + '">' + warnings.length + '</b><em>' + notStated.length + ' terms not stated</em></div>' +
      '<div class="rv-box"><span>Deadline</span><b>' + esc(r.deadline.date || 'Rolling') + '</b><em>' + (r.deadline.days_left != null ? r.deadline.days_left + ' days left' : 'No fixed date') + '</em></div></div>';

    var warn = warnings.length || notStated.length ? section('Warnings', '<ul class="rv-warn">' +
      warnings.map(function (w) { return '<li><b>' + esc(w.text) + '</b>' + (w.quote ? '<q>' + esc(w.quote) + '</q>' : '') + '</li>'; }).join('') +
      notStated.map(function (l) { return '<li data-kind="missing"><b>' + esc(ITEM[l.checklist_item] || l.checklist_item) + ': they did not say this. Ask first.</b></li>'; }).join('') + '</ul>') : '';

    var qualify = section('Do I qualify?', '<p class="rv-note">' + esc(e.summary) + ' Rules come from the program’s own text.</p><ul class="rv-rules">' + e.rules.map(function (x) {
      return '<li data-result="' + x.result + '"><span class="rv-res">' + (x.result === 'pass' ? 'Met' : x.result === 'fail' ? 'Not met' : 'Confirm') + '</span><span>' + esc(x.text) + (x.question ? '<em>' + esc(x.question) + '</em>' : '') + '</span><a href="' + esc(x.source_link) + '" target="_blank" rel="noopener">Source</a></li>';
    }).join('') + '</ul>');

    var cost = isLoan && !hasRate ? section('Real cost', '<p class="rv-note"><b>Not stated.</b> This program does not publish its interest rate or repayment term, so the real cost cannot be worked out. Ask the lender for the yearly rate, every fee, and the payment schedule before you sign.</p>' + (r.apply.link ? '<div class="actions"><a class="btn ghost" href="' + esc(r.apply.link) + '" target="_blank" rel="noopener">Open the official page</a></div>' : '')) : isLoan ? section('Real cost', '<form class="rv-amount" id="rv-amount"><label for="rv-amt">Amount to borrow (' + esc(cur === 'USD' ? '$' : cur) + ')</label><input id="rv-amt" inputmode="numeric" value="' + esc(String(r.amount_local)) + '"><button class="btn" type="submit">Recalculate</button><span class="rv-note">' + esc(money(p.amount_min, cur)) + ' to ' + esc(money(p.amount_max, cur)) + '</span></form>' +
      '<table class="rv-table"><tbody>' +
      '<tr><td>You borrow</td><td>' + esc(money(r.amount_local, cur)) + '</td></tr>' +
      '<tr><td>Money in your hand</td><td>' + esc(money(fp && fp.money_in_hand, cur)) + '</td></tr>' +
      '<tr><td>Each payment</td><td>' + esc(t ? money(t.payment_amount, cur) + ' ' + t.payment_frequency : 'Cannot calculate') + '</td></tr>' +
      '<tr><td>Total you pay back</td><td>' + esc(money(t && t.total_repaid_local, cur)) + '</td></tr>' +
      '<tr><td>Extra cost of borrowing</td><td>' + esc(money(fp && fp.extra_cost, cur)) + '</td></tr>' +
      '<tr><td>Real yearly cost (fees included)</td><td>' + esc(t && t.apr != null ? t.apr + '%' : 'Cannot calculate') + '</td></tr>' +
      '</tbody></table><p class="rv-note">Worked out in code from: ' + esc(p.interest_rate.rate + '% per ' + p.interest_rate.period + ', ' + p.interest_rate.method + ', ' + p.repayment_term.payment_count + ' ' + p.repayment_term.frequency + ' payments, fees ' + (p.fees.map(function (f) { return f.name + ' ' + money(f.amount, cur); }).join(', ') || 'none')) + '.</p>') : '';

    var fine = fp ? section('Fine print: the 16 things to know', '<table class="rv-table rv-fine"><thead><tr><th>Item</th><th>What it says</th><th>The exact words</th></tr></thead><tbody>' + fp.lines.map(function (l) {
      return '<tr data-state="' + (l.trap_flag && l.trap_flag !== 'important_not_stated' ? 'trap' : l.status) + '"><td><b>' + esc(ITEM[l.checklist_item] || l.checklist_item) + '</b></td><td>' + (l.status === 'stated' ? esc(l.plain_fact) : '<span class="rv-ns">Not stated. Ask first.</span>') + '</td><td>' + (l.source_quote ? '<q>' + esc(l.source_quote) + '</q>' : '-') + '</td></tr>';
    }).join('') + '</tbody></table>') : '';

    var qs = r.questions_to_ask || [];
    var ask = section('Ask before you sign', '<ol class="rv-qs">' + qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' +
      '<div class="actions"><button type="button" class="btn ghost" id="rv-copy">Copy questions</button>' + (MF.speakBtn ? MF.speakBtn(qs.join('. ')) : '') + '</div>');

    var docs = r.documents.map(function (d, i) { var on = !!state.docs[p.id + i]; return '<label class="rv-doc"><input type="checkbox" data-doc="' + i + '"' + (on ? ' checked' : '') + '> ' + esc(d.item) + '</label>'; }).join('');
    var next = section('Next step', '<div class="rv-next"><div><h3>Papers you need</h3>' + (docs || '<p class="rv-note">None listed.</p>') + '</div>' +
      '<div><h3>How to apply</h3><p>' + esc(r.apply.route === 'field_partner' ? 'Through ' + (r.apply.partner || 'a local partner office') + '. Visit or call them; MicroFind does not apply for you.' : 'Directly with ' + p.provider + '. You send it yourself; MicroFind never submits for you.') + '</p>' +
      (r.apply.link ? '<a class="btn" href="' + esc(r.apply.link) + '" target="_blank" rel="noopener">Open the official page</a>' : '') + '</div></div>');

    var askAgent = section('Ask about this program', '<form class="rv-ask" id="rv-ask"><input id="rv-ask-in" placeholder="For example: what happens if I pay late?" autocomplete="off"><button class="btn" type="submit"' + (state.askBusy ? ' disabled' : '') + '>' + (state.askBusy ? 'Asking...' : 'Ask your agent') + '</button></form>' + (state.ask ? '<div class="rv-answer">' + state.ask + '</div>' : ''));

    var foot = '<p class="rv-disclaimer">Scanned by your agents on ' + esc(new Date().toLocaleDateString()) + ' from ' + (p.is_real ? 'the program’s official page, last checked ' + esc(p.last_verified || '') + '. Terms can change, so check the official page before applying' : 'the program’s published terms (sample data)') + '. The agents can misread, so confirm every term with the lender. This compares options and explains terms; it is not financial advice, and MicroFind never applies, signs or pays for you.</p>';

    return head + summary + warn + cost + qualify + fine + ask + next + askAgent + foot;
  }

  MF.page('/review/:id', {
    title: 'Review terms', nav: true, auth: true,
    render: function (params) {
      if (state.id !== params.id) { state.id = params.id; state.amount = null; state.ask = null; state.error = null; }
      var back = '<a class="rv-back" href="#/program/' + esc(params.id) + '">Back to program</a>';
      var r = cache[key()];
      var body;
      if (!profile()) body = '<p class="rv-note">Set up your profile first so your agents can check the rules for you.</p>';
      else if (!online()) body = '<p class="rv-note">The agent server is not running, so the terms cannot be scanned right now. Open System status, or reopen MicroFind.</p>';
      else if (state.error) body = '<p class="rv-note">Could not scan this program: ' + esc(state.error) + '</p>';
      else if (!r) body = '<div class="rv-loading"><b>Your agents are scanning the terms...</b><span>Checking every rule, working out the real cost, reading the fine print.</span></div>';
      else body = view(r);
      return '<div class="rv">' + back + body + '</div>';
    },
    mount: function (root) {
      load();
      var q = function (s) { return root.querySelector(s); };
      var r = cache[key()];
      if (!r) return;
      var amt = q('#rv-amount');
      if (amt) amt.onsubmit = function (e) { e.preventDefault(); var v = Number(String(q('#rv-amt').value).replace(/[^\d.]/g, '')); if (v > 0) { state.amount = v; MF.render(); } };
      var copy = q('#rv-copy');
      if (copy) copy.onclick = function () { var text = (r.questions_to_ask || []).map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n'); try { navigator.clipboard.writeText(text).then(function () { MF.toast && MF.toast('Questions copied'); }); } catch (e) {} };
      root.querySelectorAll('[data-doc]').forEach(function (b) { b.onchange = function () { state.docs[r.program.id + b.getAttribute('data-doc')] = b.checked; }; });
      var ask = q('#rv-ask');
      if (ask) ask.onsubmit = function (e) {
        e.preventDefault();
        var v = q('#rv-ask-in').value.trim(); if (!v || !MF.wire || !MF.wire.chat) return;
        state.askBusy = true; MF.render();
        var ctx = 'About ' + r.program.name + ' (' + (TYPE[r.program.type] || [''])[0] + ', id ' + r.program.id + '): ' + v;
        MF.wire.chat([{ from: 'me', text: ctx }]).then(function (x) {
          state.askBusy = false;
          state.ask = x && x.reply ? '<p>' + esc(x.reply).replace(/\n/g, '<br>') + '</p>' + (MF.wire.actionsHtml ? MF.wire.actionsHtml(x.actions) : '') : '<p>Your agent could not be reached. Try again.</p>';
          MF.render();
        }, function () { state.askBusy = false; MF.render(); });
      };
    }
  });
})();
