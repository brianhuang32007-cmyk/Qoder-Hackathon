(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var DISC = '<p class="disclaimer">' + MF.icon('warn') + '<span>' + t('money.disc', 'This compares, it does not recommend. Not financial advice.') + '</span></p>';
  var SRC = function (who) { return '<p class="meta">' + t('money.source', 'Source') + ': ' + MF.esc(who) + ' - ' + t('money.sample_real', 'Terms from the official program page, math done in this app') + '</p>'; };
  // Label rows inside .choices are <label class="choice">; theme.css gives labels a top margin, so reset it here.
  var NOM = ' style="margin:0"';

  // Keep what the owner typed and the last result for this screen, so a page refresh
  // (for example when new matches arrive from the agent server) does not wipe them.
  var CACHE = {};
  function keep(root) {
    var key = location.hash || '';
    var c = CACHE[key] || (CACHE[key] = { vals: {}, out: null });
    function fid(f) { return f.type === 'checkbox' ? 'cb:' + f.value : f.id; }
    var fields = root.querySelectorAll('input, select, textarea');
    [].forEach.call(fields, function (f) {
      var k = fid(f); if (!k || !(k in c.vals)) return;
      if (f.type === 'checkbox') f.checked = c.vals[k]; else f.value = c.vals[k];
    });
    function rec(e) { var f = e.target, k = f && fid(f); if (k) c.vals[k] = f.type === 'checkbox' ? f.checked : f.value; }
    root.addEventListener('input', rec); root.addEventListener('change', rec);
    var out = root.querySelector('#out');
    if (out && c.out != null) out.innerHTML = c.out;
    return { done: function () { if (out) c.out = out.innerHTML; } };
  }

  function query() {
    var h = location.hash || '', i = h.indexOf('?'), out = {};
    if (i < 0) return out;
    h.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); out[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); });
    return out;
  }
  function loanMatches() {
    var p = MF.state.profile;
    if (!p || !MF.match) return [];
    try { return MF.match(p).filter(function (m) { return m.program.loan; }); } catch (e) { return []; }
  }
  function weeklySales() { var p = MF.state.profile || {}; return Math.round((Number(p.monthlySales) || 0) / 4.33); }
  function toInput(prog) {
    var l = prog.loan, amt = prog.amountMax || prog.amountMin || 10000;
    return { principal: amt, upfrontFee: l.upfrontFee || 0, rate: l.rate, ratePer: l.ratePer, flat: !!l.flat, months: l.months, freq: l.freq, weeklySales: weeklySales() };
  }
  function levelWord(lv) {
    if (lv === 'green') return MF.icon('check') + ' ' + t('money.green', 'Lower cost');
    if (lv === 'yellow') return MF.icon('warn') + ' ' + t('money.yellow', 'Be careful');
    return MF.icon('x') + ' ' + t('money.red', 'High cost');
  }
  function levelBadge(lv) {
    var cls = lv === 'green' ? 'ok' : lv === 'yellow' ? 'caution' : 'danger';
    return '<span class="badge ' + cls + '">' + levelWord(lv) + '</span>';
  }
  function pct(n) { return (Math.round((n || 0) * 10) / 10) + '%'; }
  function daysWord(share) {
    var d = Math.round((share || 0) / 100 * 7 * 10) / 10;
    return t('money.about', 'about') + ' ' + d + ' ' + t('money.days', 'days of your sales each week');
  }
  function rows(r) {
    return [
      [t('money.inhand', 'Money in your hand'), MF.money(r.moneyInHand)],
      [t('money.total', 'Total you pay back'), MF.money(r.totalRepaid)],
      [t('money.extra', 'Extra cost'), MF.money(r.extraCost)],
      [t('money.quoted', 'Quoted rate'), pct(r.quotedYearlyPct) + ' ' + t('money.peryear', 'per year')],
      [t('money.real', 'Real yearly cost'), pct(r.realYearlyPct)],
      [t('money.payment', 'Payment and how often'), MF.money(r.payment) + ' ' + t('money.every', 'every') + ' ' + MF.esc(r.freq) + ' x ' + r.paymentsCount],
      [t('money.share', 'Share of your weekly sales'), r.shareOfWeeklySales ? pct(r.shareOfWeeklySales) + ' - ' + daysWord(r.shareOfWeeklySales) : t('money.nosales', 'Add your weekly sales to see this')]
    ];
  }
  function speakText(r) {
    return t('money.speak1', 'You get') + ' ' + MF.money(r.moneyInHand) + '. ' + t('money.speak2', 'You pay back') + ' ' + MF.money(r.totalRepaid) + '. ' +
      t('money.speak3', 'The real yearly cost is') + ' ' + pct(r.realYearlyPct) + '. ' + (r.flags || []).join('. ');
  }
  // Text box with the microphone inside its top-right corner, plus a visible label.
  function textBox(id, label, rowsN, placeholder) {
    return '<label for="' + id + '">' + label + '</label>' +
      '<div class="with-mic"><textarea id="' + id + '" rows="' + rowsN + '" placeholder="' + placeholder + '"></textarea>' + MF.micBtn(id) + '</div>';
  }

  // ---------- /afford ----------
  MF.page('/afford', {
    title: 'Can I afford it?', nav: true, auth: true,
    render: function () {
      var q = query(), inp = null, prog = null;
      if (q.id && MF.PROGRAMS) prog = MF.PROGRAMS.filter(function (p) { return p.id === q.id && p.loan; })[0];
      if (!prog) { var lm = loanMatches(); if (lm.length) prog = lm[0].program; }
      inp = prog ? toInput(prog) : { principal: 10000, upfrontFee: 300, rate: 12, ratePer: 'year', flat: false, months: 24, freq: 'month', weeklySales: weeklySales() };
      var cur = MF.cur();
      function num(id, label, v) {
        return '<label>' + t('money.' + id, label) + '<input id="' + id + '" type="number" min="0" value="' + MF.esc(v) + '"></label>';
      }
      function sel(id, label, opts, v) {
        return '<label>' + t('money.' + id, label) + '<select id="' + id + '">' + opts.map(function (o) {
          return '<option value="' + o[0] + '"' + (String(o[0]) === String(v) ? ' selected' : '') + '>' + t('money.o_' + o[0], o[1]) + '</option>';
        }).join('') + '</select></label>';
      }
      var filled = prog
        ? '<p class="note">' + MF.icon('doc') + '<span>' + t('money.from', 'Filled from') + ': <b>' + MF.esc(prog.name) + '</b> <span class="badge sample">Sample</span> ' + MF.typeBadge(prog.type) + '</span></p>'
        : '<p class="note">' + MF.icon('doc') + '<span>' + t('money.noloan', 'No matched loan yet. Example numbers are filled in.') + '</span></p>';
      var form =
        '<h3>' + t('money.theLoan', 'The loan') + '</h3>' +
        '<div class="cols-3">' +
          num('principal', 'Amount (' + cur + ')', inp.principal) + num('upfrontFee', 'Fee taken at start (' + cur + ')', inp.upfrontFee) +
          num('rate', 'Rate (%)', inp.rate) +
          sel('ratePer', 'Per', [['day', 'day'], ['week', 'week'], ['month', 'month'], ['year', 'year']], inp.ratePer) +
          sel('flat', 'How interest is counted', [['true', 'Flat (on full amount)'], ['false', 'On balance left']], String(inp.flat)) +
        '</div>' +
        '<h3 style="margin-top:32px">' + t('money.payingBack', 'Paying it back') + '</h3>' +
        '<div class="cols-3">' +
          num('months', 'Months', inp.months) +
          sel('freq', 'Payment frequency', [['week', 'Every week'], ['month', 'Every month']], inp.freq) +
          num('weeklySales', 'Weekly sales (' + cur + ')', inp.weeklySales) +
        '</div>' +
        '<div class="form-actions"><button class="btn" id="go">' + MF.icon('scale') + ' ' + t('money.check', 'Check the cost') + '</button></div>';
      return MF.backLink('/results', t('nav.find', 'Find')) +
        MF.pageHead(t('money.afford', 'Can I afford it?'), t('money.affordDesc', 'Type the loan details. See what you really pay back.'),
          MF.speakBtn(t('money.affordHelp', 'Type the loan details and press Check the cost.'))) +
        filled +
        MF.section(t('money.details', 'Loan details'), form) +
        MF.section(t('money.yourResult', 'Your result'), '<div id="out"><div class="empty">' + t('money.empty', 'Your result will show here.') + '</div></div>') +
        DISC;
    },
    mount: function (root) {
      var k = keep(root);
      var g = function (id) { return root.querySelector('#' + id).value; };
      root.querySelector('#go').onclick = function () {
        var out = root.querySelector('#out');
        out.innerHTML = '<div class="empty">' + t('money.loading', 'Checking...') + '</div>';
        var r;
        try {
          r = MF.loan.analyze({ principal: +g('principal'), upfrontFee: +g('upfrontFee'), rate: +g('rate'), ratePer: g('ratePer'), flat: g('flat') === 'true', months: +g('months'), freq: g('freq'), weeklySales: +g('weeklySales') });
        } catch (e) { out.innerHTML = '<div class="empty">' + t('money.err', 'Could not check these numbers. Please look at them again.') + '</div>'; return; }
        var txt = speakText(r);
        out.innerHTML = '<div class="result r-' + r.level + '" style="margin-top:0"><h2>' + levelWord(r.level) + '</h2>' +
          ((r.flags || []).length ? '<ul>' + r.flags.map(function (f) { return '<li>' + MF.icon('warn') + ' ' + MF.esc(f) + '</li>'; }).join('') + '</ul>' : '') + '</div>' +
          '<table class="fp">' + rows(r).map(function (x) { return '<tr><th>' + x[0] + '</th><td>' + x[1] + '</td></tr>'; }).join('') + '</table>' +
          SRC(t('agent.terms', 'Cost helper')) +
          '<div class="actions">' + MF.speakBtn(txt) +
          '<a class="btn ghost" href="#/fineprint">' + MF.icon('doc') + ' ' + t('money.fp', 'Fine print check') + '</a>' +
          '<a class="btn ghost" href="#/compare">' + MF.icon('scale') + ' ' + t('money.compare', 'Compare loans') + '</a></div>';
        k.done();
        MF.state.loanChecked = true; MF.save();
        MF.log && MF.log('Checked loan cost: real yearly ' + pct(r.realYearlyPct));
      };
    }
  });

  // ---------- /compare ----------
  MF.page('/compare', {
    title: 'Compare loans', nav: true, auth: true,
    render: function () {
      var lm = loanMatches();
      var head = MF.backLink('/afford', t('money.afford', 'Can I afford it?')) +
        MF.pageHead(t('money.compareT', 'Compare loans side by side'), t('money.compareDesc', 'Pick two or three loans. See their real cost next to each other.'),
          MF.speakBtn(t('money.compareHelp', 'Pick two or three loans to see them side by side.')));
      if (!lm.length) return head + '<div class="empty"><p>' + t('money.noloans', 'No matched loans yet. Finish your profile to see loans.') + '</p>' +
        '<div class="actions"><a class="btn" href="#/profile">' + MF.icon('user') + ' ' + t('money.toProfile', 'Open my profile') + '</a></div></div>';
      var pick = '<p class="sub">' + t('money.pickHint', 'Tick two or three loans, then press Show side by side.') + '</p>' +
        '<div class="choices">' + lm.map(function (m, i) {
          return '<label class="choice"' + NOM + '><input type="checkbox" style="margin:0;flex:none" value="' + m.program.id + '"' + (i < 2 ? ' checked' : '') + '>' +
            '<span>' + MF.esc(m.program.name) + '<span class="badges" style="margin-top:6px">' + MF.typeBadge(m.program.type) + '<span class="badge sample">Sample</span></span></span></label>';
        }).join('') + '</div>' +
        '<div class="form-actions"><button class="btn" id="go">' + MF.icon('scale') + ' ' + t('money.compareBtn', 'Show side by side') + '</button></div>';
      return head +
        MF.section(t('money.step1', 'Pick the loans'), pick) +
        MF.section(t('money.step2', 'Side by side'), '<div id="out"><div class="empty">' + t('money.cmpEmpty', 'Your table will show here.') + '</div></div>') +
        DISC;
    },
    mount: function (root) {
      var b = root.querySelector('#go'); if (!b) return;
      var k = keep(root);
      b.onclick = function () {
        var ids = [].slice.call(root.querySelectorAll('input[type=checkbox]:checked')).map(function (c) { return c.value; });
        var out = root.querySelector('#out');
        if (ids.length < 2 || ids.length > 3) { MF.toast(t('money.pick', 'Pick 2 or 3 loans')); return; }
        var cols = ids.map(function (id) { var p = MF.PROGRAMS.filter(function (x) { return x.id === id; })[0]; return { p: p, r: MF.loan.analyze(toInput(p)) }; });
        var labels = rows(cols[0].r).map(function (x) { return x[0]; });
        out.innerHTML = '<div class="table-wrap"><table class="table"><thead><tr><th></th>' + cols.map(function (c) {
            return '<th><span style="display:block;color:var(--green-dark);font-size:var(--t-md)">' + MF.esc(c.p.name) + '</span><span class="badges" style="margin-top:6px">' + MF.typeBadge(c.p.type) + '<span class="badge sample">Sample</span></span></th>';
          }).join('') + '</tr></thead><tbody>' +
          '<tr><th>' + t('money.level', 'Cost level') + '</th>' + cols.map(function (c) { return '<td>' + levelBadge(c.r.level) + '</td>'; }).join('') + '</tr>' +
          labels.map(function (l, i) { return '<tr><th>' + l + '</th>' + cols.map(function (c) { return '<td>' + rows(c.r)[i][1] + '</td>'; }).join('') + '</tr>'; }).join('') +
          '</tbody></table></div>' +
          SRC(t('agent.terms', 'Cost helper'));
        k.done();
        MF.state.loanChecked = true; MF.save();
      };
    }
  });

  // ---------- /fineprint ----------
  MF.page('/fineprint', {
    title: 'What this really says', nav: true, auth: true,
    render: function () {
      var input = textBox('fptext', t('money.offerLabel', 'The loan offer'), 7, t('money.paste', 'Paste the loan offer here')) +
        '<div class="form-actions"><button class="btn" id="go">' + MF.icon('check') + ' ' + t('money.checkBtn', 'Check') + '</button>' +
        '<button class="btn ghost" id="sample">' + MF.icon('doc') + ' ' + t('money.useSample', 'Use a sample offer') + '</button></div>';
      return MF.backLink('/afford', t('money.afford', 'Can I afford it?')) +
        MF.pageHead(t('money.fpT', 'What this really says'), t('money.fpDesc', 'Paste a loan offer. See every term in plain words, and what to ask.'),
          MF.speakBtn(t('money.fpHelp', 'Paste or say the loan offer, then press Check.'))) +
        MF.section(t('money.theOffer', 'The offer'), input) +
        MF.section(t('money.whatSays', 'The 16 things to know'), '<div id="out"><div class="empty">' + t('money.fpEmpty', 'The 16 things to know will show here.') + '</div></div>') +
        DISC;
    },
    mount: function (root) {
      var k = keep(root);
      var ta = root.querySelector('#fptext');
      root.querySelector('#sample').onclick = function () { ta.value = MF.SAMPLE_OFFER || ''; ta.dispatchEvent(new Event('input', { bubbles: true })); };
      root.querySelector('#go').onclick = function () {
        var out = root.querySelector('#out');
        if (!ta.value.trim()) { MF.toast(t('money.needText', 'Please paste or say the offer first')); return; }
        var r = MF.fineprint(ta.value, {});
        var qs = r.questions || [];
        out.innerHTML = '<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>' + t('money.item', 'Item') + '</th><th>' + t('money.fact', 'Plain fact') + '</th><th>' + t('money.quote', 'The exact words') + '</th></tr></thead><tbody>' +
          r.lines.map(function (l) {
            var cls = l.trap ? 'r-red' : (!l.stated ? 'r-yellow' : '');
            return '<tr class="' + cls + '"><td>' + l.n + '</td><td><b>' + MF.esc(l.item) + '</b></td><td>' + (l.stated ? MF.esc(l.fact) : '<span class="ns">' + MF.icon('warn') + ' ' + t('money.notStated', 'Not stated') + '</span>') +
              (l.trap ? '<div class="flag" style="margin-top:6px">' + MF.icon('x') + ' ' + t('money.trap', 'Trap') + ': ' + MF.esc(l.trap) + '</div>' : '') + '</td><td>' + (l.quote ? '<span class="quote" style="display:block;margin:0">"' + MF.esc(l.quote) + '"</span>' : '-') + '</td></tr>';
          }).join('') + '</tbody></table></div>' + SRC(t('agent.terms', 'Cost helper') + ' - ' + t('money.fromText', 'from the text you pasted')) +
          '<div class="r-blue" style="margin-top:24px"><h3>' + MF.icon('help') + ' ' + t('money.ask', 'Ask before you sign') + '</h3><ul>' +
          qs.map(function (q) { return '<li>' + MF.esc(q) + '</li>'; }).join('') + '</ul>' +
          '<p class="meta">' + t('money.trusted', 'If the contract asks for collateral, a personal guarantee or a confession of judgment, have a trusted person or advisor read it with you before signing.') + '</p>' +
          '<div class="actions">' + MF.speakBtn(qs.join('. ')) + '</div></div>';
        k.done();
        MF.log && MF.log('Checked loan fine print');
      };
    }
  });

  // ---------- /scam ----------
  var EXAMPLE = 'Congratulations! Your SBA grant of $15,000 is approved. Pay the $250 processing fee by gift card or Zelle today to release your funds.';
  MF.page('/scam', {
    title: 'Is this real?', nav: true, auth: true,
    render: function () {
      var input = textBox('scamtext', t('money.msgLabel', 'The message'), 6, t('money.pasteMsg', 'Paste the message here')) +
        '<div class="form-actions"><button class="btn" id="go">' + MF.icon('shield') + ' ' + t('money.checkBtn', 'Check') + '</button>' +
        '<button class="btn ghost" id="ex">' + MF.icon('doc') + ' ' + t('money.tryEx', 'Try an example') + '</button></div>';
      var signs = ['You must pay a fee to get a grant.', 'You "won" something you never applied for.', 'They rush you to answer today.', 'They want payment by gift card, Zelle or wire.', 'They ask for your PIN, password or bank login.'];
      return MF.backLink('/home', t('nav_dashboard', 'Dashboard')) +
        MF.pageHead(t('money.scamT', 'Is this real?'), t('money.scamDesc', 'Paste a message about a grant or loan. Your agent checks it for scam signs.'),
          MF.speakBtn(t('money.scamHelp', 'Paste a message about a grant or loan, then press Check.'))) +
        MF.section(t('money.theMsg', 'The message'), input) +
        MF.section(t('money.yourResult', 'Your result'), '<div id="out"><div class="empty">' + t('money.scamEmpty', 'Your result will show here.') + '</div></div>') +
        MF.section(t('money.signs', 'Warning signs to look for'), '<ul>' + signs.map(function (s) { return '<li>' + MF.esc(t(s, s)) + '</li>'; }).join('') + '</ul>' +
          '<p class="meta">' + t('money.neverPin', 'A real grant never asks you to pay to receive it. Never share your PIN, password or bank login.') + '</p>', null, 'tint');
    },
    mount: function (root) {
      var k = keep(root);
      var ta = root.querySelector('#scamtext');
      root.querySelector('#ex').onclick = function () { ta.value = EXAMPLE; ta.dispatchEvent(new Event('input', { bubbles: true })); };
      root.querySelector('#go').onclick = function () {
        if (!ta.value.trim()) { MF.toast(t('money.needMsg', 'Please paste or say the message first')); return; }
        var r = MF.scam(ta.value);
        var map = {
          suspicious: ['r-red', MF.icon('x') + ' ' + t('money.susp', 'Suspicious'), t('money.doSusp', 'Do not pay any fee and never share your PIN, password or bank login. Real grants do not charge to release money. If you already paid, call your bank or payment app right away and report the message.')],
          unverified: ['r-yellow', MF.icon('warn') + ' ' + t('money.unver', 'Not checked yet'), t('money.doUnver', 'Call the provider using a phone number from their official office, not from this message. Do not pay anything until you are sure.')],
          looks_ok: ['r-green', MF.icon('check') + ' ' + t('money.ok', 'Looks OK'), t('money.doOk', 'No warning signs found. Still confirm with the provider office before sharing documents.')]
        };
        var m = map[r.rating] || map.unverified;
        root.querySelector('#out').innerHTML = '<div class="result ' + m[0] + '" style="margin-top:0"><h2>' + m[1] + '</h2>' +
          ((r.reasons || []).length ? '<ul>' + r.reasons.map(function (x) { return '<li>' + MF.esc(x) + '</li>'; }).join('') + '</ul>' : '') +
          '<h3 style="margin-top:16px">' + t('money.next', 'What to do next') + '</h3><p>' + m[2] + '</p>' +
          '<div class="actions">' + MF.speakBtn(m[1].replace(/<[^>]*>/g, '') + '. ' + m[2]) + '</div></div>' +
          SRC(t('agent.trust', 'Checker'));
        k.done();
        MF.log && MF.log('Checked a message: ' + r.rating);
      };
    }
  });
})();
