/* Documents (#/documents): its own sidebar section for reading terms before applying.
   - Programs you match, each with "Review terms" (opens #/review/:id, scanned by the agents)
   - Scan an offer or contract you were given (fine print agent, inline)
   - Papers the matched programs ask for, with a link to My papers
   Compares and explains; never recommends one program. */
(function () {
  if (!window.MF) return;
  var esc = MF.esc;
  var ui = { filter: 'all', text: '', scanning: false, result: null };
  var TYPE = { grant: ['Grant', 'Not repaid', false], competition: ['Prize', 'Not repaid', false], microloan: ['Loan', 'You must repay', true], crowdfunded_loan: ['Crowdfunded loan', 'You must repay', true] };

  function kes(n, cur) { var c = (cur || 'USD').toUpperCase(), v = Math.round(n || 0).toLocaleString('en-US'); return c === 'USD' ? '$' + v : c + ' ' + v; }
  function matches() {
    var p = MF.state && MF.state.profile;
    if (!p || !MF.match) return [];
    try { return MF.match(p) || []; } catch (e) { return []; }
  }

  function programsList() {
    var all = matches();
    var list = all.filter(function (m) {
      var t = m.program && m.program.type;
      return ui.filter === 'all' || (ui.filter === 'loans' ? (t === 'microloan' || t === 'crowdfunded_loan') : (t === 'grant' || t === 'competition'));
    });
    var tabs = [['all', 'All'], ['loans', 'Loans'], ['grants', 'Grants and prizes']].map(function (x) {
      return '<button type="button" class="btn' + (ui.filter === x[0] ? '' : ' ghost') + '" data-filter="' + x[0] + '" aria-pressed="' + (ui.filter === x[0]) + '">' + esc(x[1]) + '</button>';
    }).join('');
    if (!MF.state.profile) return '<p class="rv-note">Set up your profile so your agents can find programs that fit you.</p><div class="actions"><a class="btn" href="#/setup">Set up my profile</a></div>';
    var rows = list.map(function (m) {
      var p = m.program, ty = TYPE[p.type] || [p.type, '', false];
      return '<tr><td><span class="rv-type" data-loan="' + ty[2] + '">' + esc(ty[0]) + '</span><div class="doc-repay" data-loan="' + ty[2] + '">' + esc(ty[1]) + '</div></td>' +
        '<td><b>' + esc(p.name) + '</b><div class="rv-note">' + esc(p.provider || '') + '</div></td>' +
        '<td>' + esc(kes(p.amountMin, p.currency)) + ' to ' + esc(kes(p.amountMax, p.currency)) + '</td>' +
        '<td>' + esc(p.deadline || 'Rolling') + '</td>' +
        '<td>' + esc(m.status === 'qualifies' ? 'You qualify' : 'You may qualify') + '</td>' +
        '<td><a class="btn" href="#/review/' + encodeURIComponent(p.id) + '">Review terms</a></td></tr>';
    }).join('');
    return '<div class="actions doc-tabs" role="group" aria-label="Show">' + tabs + '</div>' +
      (rows ? '<div class="table-wrap"><table class="rv-table doc-table"><thead><tr><th>Type</th><th>Program</th><th>Amount</th><th>Deadline</th><th>Rules</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>'
        : '<p class="rv-note">No programs of this kind match your profile yet.</p>');
  }

  function scanBox() {
    var r = ui.result;
    var out = '';
    if (r) {
      var qs = r.questions || [];
      out = '<table class="rv-table rv-fine"><thead><tr><th>Item</th><th>What it says</th><th>The exact words</th></tr></thead><tbody>' + (r.lines || []).map(function (l) {
        return '<tr data-state="' + (l.trap ? 'trap' : l.stated ? 'stated' : 'not_stated') + '"><td><b>' + esc(String(l.item).replace(/_/g, ' ')) + '</b></td><td>' + (l.stated ? esc(l.fact) : '<span class="rv-ns">Not stated. Ask first.</span>') +
          (l.trap ? '<div class="rv-ns">Warning: ' + esc(String(l.trap).replace(/_/g, ' ')) + '</div>' : '') + '</td><td>' + (l.quote ? '<q>' + esc(l.quote) + '</q>' : '-') + '</td></tr>';
      }).join('') + '</tbody></table>' +
        (qs.length ? '<h3 class="doc-h3">Ask before you sign</h3><ol class="rv-qs">' + qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>' : '') +
        '<p class="rv-note">Checked by ' + esc(r.source === 'agent server' ? 'your agents on the agent server' : 'this device') + '. Not financial advice: confirm every term with the lender.</p>';
    }
    return '<form id="doc-scan" class="doc-scan"><label for="doc-text">Paste the offer, contract or message</label>' +
      '<textarea id="doc-text" rows="6" placeholder="For example: Advance amount $20,000. Factor rate 1.38. Daily ACH debit...">' + esc(ui.text) + '</textarea>' +
      '<div class="actions"><button type="submit" class="btn"' + (ui.scanning ? ' disabled' : '') + '>' + (ui.scanning ? 'Your agents are reading it...' : 'Scan with your agents') + '</button>' +
      '<button type="button" class="btn ghost" id="doc-sample">Use a sample offer</button></div></form>' + out;
  }

  function papers() {
    var need = {};
    matches().forEach(function (m) { (m.program.requiredDocuments || []).forEach(function (d) { need[d] = (need[d] || 0) + 1; }); });
    var items = Object.keys(need).sort(function (a, b) { return need[b] - need[a]; });
    return (items.length ? '<ul class="doc-papers">' + items.map(function (d) { return '<li><b>' + esc(d) + '</b><span class="rv-note">asked for by ' + need[d] + ' program' + (need[d] === 1 ? '' : 's') + '</span></li>'; }).join('') + '</ul>' : '<p class="rv-note">No papers listed yet.</p>') +
      '<div class="actions"><a class="btn ghost" href="#/papers">Open My papers</a></div>';
  }

  function sec(title, sub, body) { return '<section class="rv-sec"><h2>' + esc(title) + '</h2>' + (sub ? '<p class="rv-note">' + esc(sub) + '</p>' : '') + body + '</section>'; }

  MF.page('/documents', {
    title: 'Documents', nav: true, auth: true,
    render: function () {
      return '<div class="rv doc">' +
        '<header class="rv-head"><h1>Documents</h1><p class="rv-provider">Read the terms of any loan or grant before you apply. Your agents check every rule, work out the real cost, and read the fine print. You decide; MicroFind never applies or signs for you.</p></header>' +
        sec('Review a program’s terms', 'Programs that match your profile. Open one to see what it really says.', programsList()) +
        sec('Scan an offer you were given', 'A lender, a message or a flyer: paste the words and your agents turn every term into a plain fact or mark it "Not stated".', scanBox()) +
        sec('Papers you will need', 'What the programs you match ask for.', papers()) +
        '</div>';
    },
    mount: function (root) {
      root.querySelectorAll('[data-filter]').forEach(function (b) { b.onclick = function () { ui.filter = b.getAttribute('data-filter'); MF.render(); }; });
      var ta = root.querySelector('#doc-text');
      if (ta) ta.oninput = function () { ui.text = ta.value; };
      var sample = root.querySelector('#doc-sample');
      if (sample) sample.onclick = function () { ui.text = MF.SAMPLE_OFFER || 'Advance amount: $20,000. Factor rate 1.38, so the total you repay is $27,600. Origination fee of 3% deducted from the advance before you receive it. Repay $230 every business day by ACH debit from your business bank account for 120 business days. A personal guarantee is required, and you sign a confession of judgment. If you renew before paying in full, a renewal fee of $500 applies.'; MF.render(); };
      var form = root.querySelector('#doc-scan');
      if (form) form.onsubmit = function (e) {
        e.preventDefault();
        var text = (ta && ta.value.trim()) || '';
        if (!text) { MF.toast && MF.toast('Paste the offer first'); return; }
        ui.text = text; ui.scanning = true; ui.result = null; MF.render();
        var go = MF.wire && MF.wire.fineprint ? MF.wire.fineprint(text, { currency: 'USD' }) : Promise.resolve(MF.fineprint ? MF.fineprint(text, {}) : null);
        Promise.resolve(go).then(function (r) { ui.scanning = false; ui.result = r; MF.render(); }, function () { ui.scanning = false; MF.render(); });
      };
    }
  });

  if (!document.querySelector('style[data-doc]')) {
    var st = document.createElement('style'); st.setAttribute('data-doc', '1');
    st.textContent = '.doc .doc-tabs{margin:0 0 12px}.doc-repay{margin-top:4px;font-size:12px;font-weight:700}.doc-repay[data-loan="true"]{color:#7a4a00}.doc-repay[data-loan="false"]{color:#1f7a4d}' +
      '.doc .rv-type{display:inline-block;padding:3px 8px;font-size:12px;font-weight:700;text-transform:uppercase;border:1px solid #e1e6ee}' +
      '.doc-table td{vertical-align:middle}.doc-table td:last-child{text-align:right;font-weight:400}' +
      '.doc-scan label{display:block;font-weight:600;margin-bottom:6px}.doc-scan textarea{width:100%;padding:10px 12px;border:1px solid #cdd4df;font:inherit;border-radius:0}' +
      '.doc-h3{margin:16px 0 6px}.doc-papers{list-style:none;margin:0 0 12px;padding:0}.doc-papers li{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #e1e6ee}';
    document.head.appendChild(st);
  }
})();
