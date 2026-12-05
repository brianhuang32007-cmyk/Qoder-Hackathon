(function () {
  var MF = window.MF;
  var T = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  function prof() { return MF.state.profile || {}; }
  function findProg(id) { return (MF.PROGRAMS || []).filter(function (p) { return p.id === id; })[0]; }
  function matchFor(p) {
    var ms = prof() && MF.match ? MF.match(prof()) : [];
    return ms.filter(function (m) { return m.program.id === p.id; })[0] || { program: p, status: 'likely', reason: 'You may qualify. Check the rules below.', rulesUsed: [] };
  }
  function src(text) { return '<p class="meta">' + T('source', 'Source') + ': ' + MF.esc(text) + '</p>'; }
  function isLoan(t) { return t === 'microloan' || t === 'crowdfunded_loan'; }
  function section(title, body, actions, cls) {
    if (MF.section) return MF.section(title, body, actions, cls);
    return '<section class="section ' + (cls || '') + '"><div class="section-head"><h2>' + MF.esc(title) + '</h2>' +
      (actions ? '<div class="actions">' + actions + '</div>' : '') + '</div>' + body + '</section>';
  }
  function pageHead(title, desc, actions) {
    if (MF.pageHead) return MF.pageHead(title, desc, actions);
    return '<header class="page-head"><div class="page-head-text"><h1>' + MF.esc(title) + '</h1>' + (desc ? '<p>' + MF.esc(desc) + '</p>' : '') + '</div>' +
      (actions ? '<div class="actions">' + actions + '</div>' : '') + '</header>';
  }
  function tile(href, icon, title, sub) {
    return '<a class="tile" href="' + href + '">' + MF.icon(icon) + '<b>' + title + '</b><span class="sub">' + sub + '</span></a>';
  }
  function fact(label, value) {
    return '<div><span class="amt-label">' + label + '</span><div class="amt" style="font-size:var(--t-md)">' + value + '</div></div>';
  }
  function paperList(p) {
    var papers = MF.state.papers || [];
    return '<ul style="list-style:none;padding:0">' + (p.requiredDocuments || []).map(function (d) {
      var have = papers.some(function (x) { return x.status === 'have' && x.name.toLowerCase() === String(d).toLowerCase(); });
      return '<li class="row" style="gap:var(--s3);padding:var(--s2) 0;border-bottom:1px solid var(--line);margin:0">' +
        '<span class="badge ' + (have ? 'ok' : 'caution') + '">' + MF.icon(have ? 'check' : 'x') + ' ' + (have ? T('have', 'You have this') : T('missing', 'Missing')) + '</span>' +
        '<span>' + MF.esc(d) + '</span></li>';
    }).join('') + '</ul>';
  }
  function officeBlock(p) {
    return '<p><b>' + MF.esc(p.fieldPartner || p.office.name) + '</b></p>' +
      '<table class="fp"><tr><td>' + T('office', 'Office') + '</td><td>' + MF.esc(p.office.name) + '</td></tr>' +
      '<tr><td>' + T('address', 'Address') + '</td><td>' + MF.esc(p.office.address) + '</td></tr>' +
      '<tr><td>' + T('phone', 'Phone') + '</td><td>' + MF.esc(p.office.phone) + '</td></tr>' +
      '<tr><td>' + T('hours', 'Hours') + '</td><td>' + MF.esc(p.office.hours) + '</td></tr></table>';
  }

  /* ---------- Find (section home) ---------- */
  MF.page('/results', {
    title: 'Results', nav: true, auth: true,
    render: function () {
      var ms = [];
      try { ms = MF.state.profile && MF.match ? MF.match(MF.state.profile) : []; } catch (e) {}
      var savedN = (MF.state.saved || []).length;
      var top = ms.slice(0, 3);
      return '<div class="find">' +
        pageHead(T('find_title', 'Find money and check offers'), T('find_desc', 'Look for money you can get, then check any offer before you say yes.'),
          MF.speakBtn('Find money and check offers. Money I can get. Saved. Can I afford it. Read the fine print. Compare loans. Is this real.')) +
        section(T('find_money', 'Find money'),
          '<div class="cols-2">' +
          tile('#/matches', 'money', T('money_get', 'Money I can get'), ms.length + ' ' + T('money_get_n', 'programs fit you')) +
          tile('#/saved', 'star', T('saved', 'Saved'), savedN + ' ' + T('saved_n', 'saved programs')) +
          '</div>', '', 'plain') +
        section(T('check_offer', 'Check before you borrow'),
          '<div class="cols-2">' +
          tile('#/afford', 'scale', T('afford', 'Can I afford it?'), T('afford_sub', 'See the real cost of a loan')) +
          tile('#/fineprint', 'doc', T('fineprint', 'Read the fine print'), T('fineprint_sub', 'What a loan offer really says')) +
          tile('#/compare', 'chart', T('compare', 'Compare loans'), T('compare_sub', 'Two or three loans side by side')) +
          tile('#/real', 'shield', T('is_real', 'Is this real?'), T('is_real_sub', 'Check an offer for scams')) +
          '</div>', '', 'plain') +
        (top.length ? section(T('top_matches', 'Your top matches'), '<div class="grid">' + top.map(MF.programCard).join('') + '</div>',
          '<a class="btn ghost small" href="#/matches">' + T('see_all', 'See all') + ' ' + ms.length + ' ' + MF.icon('arrow') + '</a>', 'plain') : '') +
      '</div>';
    }
  });

  /* ---------- Matches ---------- */
  var filter = 'all';
  MF.page('/matches', {
    title: 'Matches', nav: true, auth: true,
    render: function () {
      if (!MF.state.matchesSeen) { MF.state.matchesSeen = true; MF.save(); }
      var p = MF.state.profile;
      var ms = p && MF.match ? MF.match(p) : [];
      function ofType(f, m) {
        var t = m.program.type;
        return f === 'all' || (f === 'grant' && t === 'grant') || (f === 'loan' && isLoan(t)) || (f === 'competition' && t === 'competition');
      }
      var shown = ms.filter(function (m) { return ofType(filter, m); });
      var chips = [['all', 'All'], ['grant', 'Grants'], ['loan', 'Loans'], ['competition', 'Competitions']].map(function (c) {
        var n = ms.filter(function (m) { return ofType(c[0], m); }).length;
        return '<button type="button" class="chip' + (filter === c[0] ? ' on active' : '') + '" data-f="' + c[0] + '"' + (filter === c[0] ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' +
          T('f_' + c[0], c[1]) + ' (' + n + ')</button>';
      }).join('');
      var h = '<div class="matches">' + MF.backLink('/results', T('nav_find', 'Find')) +
        pageHead(T('money_get', 'Money I can get'),
          ms.length ? T('found', 'We found') + ' ' + ms.length + ' ' + T('programs_for_you', 'programs for you') + '. ' + T('open_card', 'Open a card to see why you qualify.') : T('none_yet', 'No programs yet.'),
          MF.speakBtn('We found ' + ms.length + ' programs for you. Loans must be paid back.'));
      if (!ms.length) {
        return h + '<div class="empty">' + MF.icon('results') + '<p>' + T('no_matches', 'No matches yet. Add your neighborhood to find some.') + '</p>' +
          '<div class="actions"><a class="btn" href="#/profile">' + MF.icon('user') + ' ' + T('edit_profile', 'Add details') + '</a></div></div></div>';
      }
      return h +
        '<div class="note">' + MF.icon('warn') + '<span>' + T('loan_note_real', 'Loans must be paid back. Grants are not repaid. Real programs, checked on their official pages on 2026-12-04.') + '</span></div>' +
        '<div class="chips" role="group" aria-label="' + T('show', 'Show') + '">' + chips + '</div>' +
        (shown.length ? '<div class="grid">' + shown.map(MF.programCard).join('') + '</div>' : '<div class="empty">' + T('none_type', 'None of this type.') + '</div>') +
        src('Matcher agent, using your profile and each program\'s official rules') + '</div>';
    },
    mount: function (root) {
      root.querySelectorAll('[data-f]').forEach(function (b) {
        b.onclick = function () { filter = b.getAttribute('data-f'); MF.set({}); };
      });
    }
  });

  /* ---------- Program detail ---------- */
  MF.page('/program/:id', {
    title: 'Program', nav: true, auth: true,
    render: function (params) {
      var p = findProg(params.id);
      if (!p) return '<div>' + MF.backLink('/matches', 'Matches') + '<div class="empty">' + T('not_found', 'Program not found.') + '</div></div>';
      var m = matchFor(p), pr = prof();
      var saved = (MF.state.saved || []).indexOf(p.id) >= 0;
      var loan = isLoan(p.type);
      var amount = p.amountMin === p.amountMax ? MF.money(p.amountMax) : MF.money(p.amountMin) + ' - ' + MF.money(p.amountMax);
      var typeWord = p.type === 'grant' ? T('grant_word', 'Grant - not repaid') : loan ? T('loan_word', 'Loan - must be paid back') : p.type === 'competition' ? T('comp_word', 'Competition - prize') : MF.esc(p.type);

      var h = '<div class="program-page">' + MF.backLink('/matches', T('matches', 'Matches')) +
        '<header class="page-head"><div class="page-head-text">' +
          '<div class="badges" style="margin-bottom:var(--s3)">' + MF.typeBadge(p.type) + '<span class="badge sample">' + T('sample', 'Sample') + '</span></div>' +
          '<h1>' + MF.esc(p.name) + '</h1><p>' + MF.esc(p.provider) + '</p></div>' +
          '<div class="actions">' +
          '<a class="btn" href="#/apply/' + p.id + '">' + MF.icon('doc') + ' ' + T('start_app', 'Start application') + '</a>' +
          '<button type="button" class="btn ghost" id="mf-save" aria-pressed="' + saved + '">' + MF.icon('star') + ' ' + (saved ? T('unsave', 'Saved - remove') : T('save', 'Save')) + '</button>' +
          '<button type="button" class="btn ghost" id="mf-listen">' + MF.icon('speaker') + ' ' + T('listen', 'Listen') + '</button>' +
          '</div></header>';

      // At a glance: the story plus the key facts in one row.
      h += section(T('at_glance', 'At a glance'),
        '<p>' + MF.esc(p.story) + '</p>' +
        '<div class="cols-3" style="padding-top:var(--s4);border-top:1px solid var(--line)">' +
        fact(T('amount', 'Amount'), amount) +
        fact(T('type', 'Type'), typeWord) +
        fact(T('deadline', 'Deadline'), p.deadline ? MF.esc(p.deadline) : T('none_stated', 'Not stated')) +
        '</div>' +
        '<div class="trust meta' + (p.trust === 'verified' ? '' : ' bad') + '" style="margin-top:var(--s4)">' + MF.icon(p.trust === 'verified' ? 'shield' : 'warn') + ' ' +
          (p.trust === 'verified' ? T('verified', 'Verified') : T('suspicious', 'Suspicious')) +
          (p.lastVerified ? ' - ' + T('last_verified', 'Last verified') + ' ' + MF.esc(p.lastVerified) : '') + '</div>');

      h += section(T('why_qualify', 'Why you qualify'),
        '<div class="result ' + (m.status === 'qualifies' ? 'r-green' : 'r-yellow') + '" style="margin-top:0">' +
          '<h3>' + MF.icon(m.status === 'qualifies' ? 'check' : 'help') + ' ' + (m.status === 'qualifies' ? T('qualifies', 'You qualify') : T('likely', 'You likely qualify - please check')) + '</h3>' +
          '<p>' + MF.esc(m.reason) + '</p></div>' +
        '<h3>' + T('rules', 'Program rules') + '</h3><ul>' +
        (p.rules || []).map(function (r) {
          return '<li>' + MF.esc(r.text) + ' <span class="meta">(<a href="' + MF.esc(p.sourceLink) + '" target="_blank">' + T('program_rule', 'Program rule') + '</a>, ' + T('last_verified', 'last verified') + ' ' + MF.esc(p.lastVerified) + ')</span></li>';
        }).join('') + '</ul>' + src('Matcher agent, program rules from ' + p.provider + ' (Sample)'));

      if (p.loan && MF.loan) {
        var wk = Math.round((pr.monthlySales || 0) * 12 / 52);
        var a = MF.loan.analyze({ principal: p.amountMax, upfrontFee: p.loan.upfrontFee, rate: p.loan.rate, ratePer: p.loan.ratePer, flat: p.loan.flat, months: p.loan.months, freq: p.loan.freq, weeklySales: wk });
        h += section(T('cost_summary', 'Cost of this loan'),
          '<div class="result r-' + a.level + '" style="margin-top:0"><div class="cols-2">' +
            fact(T('in_hand', 'Money in your hand'), MF.money(a.moneyInHand)) +
            fact(T('total_back', 'Total you pay back'), MF.money(a.totalRepaid)) +
            fact(T('real_yearly', 'Real yearly cost'), Math.round(a.realYearlyPct) + '%') +
            fact(T('payment', 'Payment'), MF.money(a.payment) + ' ' + T('every', 'every') + ' ' + MF.esc(a.freq)) +
          '</div></div>' +
          '<p class="sub">' + T('compare_note', 'This is a loan. It must be paid back. Compare before you choose.') + '</p>' +
          src('Cost helper agent, calculated from the sample terms and your weekly sales of ' + MF.money(wk)),
          '<a class="btn info small" href="#/afford?id=' + p.id + '">' + MF.icon('chart') + ' ' + T('full_cost', 'See the full cost') + '</a>');
      }

      h += section(T('papers_needed', 'Papers needed'), paperList(p),
        '<a class="btn ghost small" href="#/papers">' + MF.icon('doc') + ' ' + T('my_papers', 'My papers') + '</a>');

      var how = '';
      if (p.applyRoute === 'field_partner' && p.office) {
        how += '<p>' + T('visit_partner', 'Contact this local partner') + ':</p>' + officeBlock(p);
      } else {
        how += '<p>' + T('apply_direct', 'Apply directly with the provider.') + '</p>' +
          '<div class="actions" style="margin:0 0 var(--s4)"><a class="btn info" href="' + MF.esc(p.sourceLink) + '" target="_blank">' + MF.icon('globe') + ' ' + T('program_page', 'Program page') + '</a></div>';
      }
      if (p.deadline) how += '<p class="meta">' + T('deadline', 'Deadline') + ': ' + MF.esc(p.deadline) + '</p>';
      how += '<p class="meta">' + T('never_submit', 'MicroFind never submits for you') + '.</p>';
      h += section(T('how_apply', 'How to apply'), how,
        '<a class="btn small" href="#/apply/' + p.id + '">' + MF.icon('doc') + ' ' + T('start_app', 'Start application') + '</a>');
      return h + '</div>';
    },
    mount: function (root, params) {
      var p = findProg(params.id); if (!p) return;
      var s = root.querySelector('#mf-save');
      if (s) s.onclick = function () {
        var list = (MF.state.saved || []).slice(), i = list.indexOf(p.id);
        if (i >= 0) list.splice(i, 1); else list.push(p.id);
        MF.log((i >= 0 ? 'Removed ' : 'Saved ') + p.name);
        MF.toast(i >= 0 ? T('removed', 'Removed') : T('saved_ok', 'Saved'));
        MF.set({ saved: list });
      };
      var l = root.querySelector('#mf-listen');
      if (l) l.onclick = function () { MF.speak(p.name + '. ' + p.story + '. ' + matchFor(p).reason); };
    }
  });

  /* ---------- Apply step by step ---------- */
  var typeWords = { food: 'food', retail: 'retail goods', tailoring: 'tailoring and alterations', salon: 'salon services', repair: 'repair services', other: 'goods and services' };
  function draftFor(p) {
    var d = (MF.state.drafts || {})[p.id];
    if (d) return d;
    var pr = prof();
    var story = [];
    if (pr.businessName) story.push('My business is ' + pr.businessName + (pr.town ? ' in ' + pr.town : '') + '.');
    if (pr.businessType) story.push('I sell ' + (typeWords[pr.businessType] || pr.businessType) + '.');
    if (pr.yearsOperating != null) story.push('I have been operating for ' + pr.yearsOperating + ' years.');
    if (pr.monthlySales) story.push('My monthly sales are about ' + MF.money(pr.monthlySales) + '.');
    if (pr.purpose) story.push('I need the money to ' + pr.purpose + '.');
    return { step: 0, answers: {
      businessName: pr.businessName || '', sell: typeWords[pr.businessType] || '', years: pr.yearsOperating != null ? String(pr.yearsOperating) : '',
      sales: pr.monthlySales ? String(pr.monthlySales) : '', amount: pr.amountNeeded ? String(pr.amountNeeded) : '', purpose: pr.purpose || '', story: story.join(' ')
    } };
  }
  var QS = [['businessName', 'Business name'], ['sell', 'What you sell'], ['years', 'Years operating'], ['sales', 'Monthly sales (USD)'], ['amount', 'Amount you need (USD)'], ['purpose', 'What the money is for'], ['story', 'Short business story']];

  function qLabel(q) { return String(q[1]).replace('(USD)', '(' + ((prof().currency || 'USD').toUpperCase()) + ')'); }

  MF.page('/apply/:id', {
    title: 'Apply', nav: true, auth: true,
    render: function (params) {
      var p = findProg(params.id);
      if (!p) return '<div>' + MF.backLink('/matches', 'Matches') + '<div class="empty">' + T('not_found', 'Program not found.') + '</div></div>';
      var d = draftFor(p), st = d.step || 0, total = QS.length + 3;
      var pct = Math.round(((st + 1) / total) * 100);
      var h = '<div class="apply-page">' + MF.backLink('/program/' + p.id, T('program', 'Program')) +
        '<header class="page-head"><div class="page-head-text">' +
          '<div class="badges" style="margin-bottom:var(--s3)">' + MF.typeBadge(p.type) + '<span class="badge sample">' + T('sample', 'Sample') + '</span></div>' +
          '<h1>' + T('apply_for', 'Apply') + ': ' + MF.esc(p.name) + '</h1>' +
          '<p>' + T('apply_desc', 'One question at a time. Answers come from your profile. You send it yourself.') + '</p></div></header>' +
        '<div class="narrow">' +
        '<div class="row" style="justify-content:space-between"><b>' + T('step', 'Step') + ' ' + (st + 1) + ' / ' + total + '</b><span class="meta">' + pct + '%</span></div>' +
        '<div class="prog" role="progressbar" aria-valuemin="1" aria-valuemax="' + total + '" aria-valuenow="' + (st + 1) + '"><i style="width:' + pct + '%"></i></div>';
      var body = '', title = '', say = '';
      if (st < QS.length) {
        var q = QS[st], v = d.answers[q[0]] || '';
        title = T('q_' + q[0], qLabel(q)); say = qLabel(q) + '. ' + v;
        body = '<div class="with-mic">' +
          (q[0] === 'story' ? '<textarea id="mf-ans" rows="5" aria-labelledby="mf-q">' + MF.esc(v) + '</textarea>' : '<input id="mf-ans" value="' + MF.esc(v) + '" aria-labelledby="mf-q">') +
          MF.micBtn('mf-ans') + '</div>' +
          '<p class="hint">' + T('prefilled', 'Filled in from your profile. Change anything that is wrong.') + '</p>';
      } else if (st === QS.length) {
        title = T('doc_check', 'Document checklist'); say = 'Document checklist';
        body = paperList(p);
      } else if (st === QS.length + 1) {
        title = T('review', 'Review your draft'); say = 'Review your draft. MicroFind never submits for you. ' + d.answers.story;
        body = '<table class="fp">' +
          QS.map(function (q) { return '<tr><td>' + T('q_' + q[0], qLabel(q)) + '</td><td>' + MF.esc(d.answers[q[0]] || '-') + '</td></tr>'; }).join('') +
          '</table><div class="note" style="margin:var(--s4) 0">' + MF.icon('shield') + '<span>' + T('never_submit', 'MicroFind never submits for you') + '</span></div>' +
          src('Paper helper agent, drafted only from your profile facts');
      } else if (p.applyRoute === 'field_partner' && p.office) {
        title = T('who_visit', 'Here is who to visit'); say = 'Here is who to visit. ' + p.office.name + ', ' + p.office.address;
        body = officeBlock(p) + '<p class="sub">' + T('never_submit', 'MicroFind never submits for you') + '. ' + T('draft_saved', 'Your draft is saved.') + '</p>';
      } else {
        title = T('where_send', 'Here is where to send it'); say = 'Here is where to send it.';
        body = '<p><a href="' + MF.esc(p.sourceLink) + '" target="_blank">' + MF.esc(p.sourceLink) + '</a></p>' +
          '<p class="sub">' + T('never_submit', 'MicroFind never submits for you') + '. ' + T('draft_saved', 'Your draft is saved.') + '</p>';
      }
      var nav = '<div class="form-actions">' +
        (st > 0 ? '<button type="button" class="btn ghost" id="mf-prev">' + MF.icon('back') + ' ' + T('back', 'Back') + '</button>' : '') +
        '<span class="spacer" style="flex:1"></span>' +
        (st < total - 1 ? '<button type="button" class="btn" id="mf-next">' + T('next', 'Next') + ' ' + MF.icon('arrow') + '</button>'
          : '<a class="btn" href="#/home">' + MF.icon('home') + ' ' + T('done', 'Done') + '</a>') + '</div>';
      h += '<section class="section"><div class="section-head"><h2 id="mf-q">' + title + '</h2><div class="actions">' + MF.speakBtn(say) + '</div></div>' +
        body + nav + '</section>';
      return h + '</div></div>';
    },
    mount: function (root, params) {
      var p = findProg(params.id); if (!p) return;
      var d = draftFor(p);
      function go(delta) {
        var st = d.step || 0, inp = root.querySelector('#mf-ans');
        if (inp && st < QS.length) d.answers[QS[st][0]] = inp.value;
        d.step = Math.max(0, st + delta);
        var drafts = Object.assign({}, MF.state.drafts || {}); drafts[p.id] = d;
        if (d.step === QS.length + 2) MF.log('Prepared application draft for ' + p.name + ' (not submitted)');
        MF.set({ drafts: drafts });
      }
      var n = root.querySelector('#mf-next'); if (n) n.onclick = function () { go(1); };
      var b = root.querySelector('#mf-prev'); if (b) b.onclick = function () { go(-1); };
    }
  });

  /* ---------- Saved ---------- */
  MF.page('/saved', {
    title: 'Saved', nav: true, auth: true,
    render: function () {
      var ids = MF.state.saved || [];
      var ms = MF.state.profile && MF.match ? MF.match(MF.state.profile) : [];
      var cards = ids.map(function (id) {
        var p = findProg(id); if (!p) return '';
        var m = ms.filter(function (x) { return x.program.id === id; })[0] || { program: p, status: 'likely', reason: 'You saved this program.', rulesUsed: [] };
        return MF.programCard(m);
      }).join('');
      return '<div class="saved-page">' + MF.backLink('/results', T('nav_find', 'Find')) +
        pageHead(T('saved', 'Saved'), cards ? ids.length + ' ' + T('saved_desc', 'programs you marked to come back to.') : T('saved_empty_desc', 'Programs you save show up here.'),
          MF.speakBtn('Saved programs: ' + ids.length)) +
        (cards ? '<div class="grid">' + cards + '</div>'
          : '<div class="empty">' + MF.icon('star') + '<p>' + T('no_saved', 'Nothing saved yet.') + '</p>' +
            '<div class="actions"><a class="btn" href="#/matches">' + MF.icon('money') + ' ' + T('money_get', 'Money I can get') + '</a></div></div>') +
        '</div>';
    }
  });
})();
