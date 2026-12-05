(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var esc = function (s) { return MF.esc ? MF.esc(s) : String(s == null ? '' : s); };

  function safeMatches() {
    try { return (MF.state.profile && MF.match) ? MF.match(MF.state.profile) : []; } catch (e) { return []; }
  }
  // Section panel: h2 title with divider, optional actions on the right, then the body.
  function section(title, body, actions, cls) {
    if (MF.section) return MF.section(title, body, actions, cls);
    return '<section class="section ' + (cls || '') + '"><div class="section-head"><h2>' + esc(title) + '</h2>' +
      (actions ? '<div class="actions">' + actions + '</div>' : '') + '</div>' + body + '</section>';
  }
  function pageHead(title, desc, actions) {
    if (MF.pageHead) return MF.pageHead(title, desc, actions);
    return '<header class="page-head"><div class="page-head-text"><h1>' + esc(title) + '</h1><p>' + esc(desc) + '</p></div>' +
      (actions ? '<div class="actions">' + actions + '</div>' : '') + '</header>';
  }
  function agentName(key) {
    var a = (MF.AGENTS || []).filter(function (x) { return x.key === key; })[0];
    return a ? a.name : key;
  }

  MF.page('/home', {
    title: 'Home', nav: true, auth: true,
    render: function () {
      var s = MF.state;
      var name = (s.user && s.user.name) || '';
      var n = MF.nextStep ? MF.nextStep() : { title: t('setup', 'Tell us about your business'), text: '', hash: '#/setup', icon: 'arrow' };
      var matches = safeMatches();
      var papersMissing = (s.papers || []).some(function (p) { return p.status === 'missing'; });
      var done = [
        !!s.profileConfirmed,
        !!s.matchesSeen,
        !!s.loanChecked,
        (s.papers || []).length > 0 && !papersMissing,
        Object.keys(s.drafts || {}).length > 0
      ];
      var labels = ['Tell us about your business', 'See money you can get', 'Check the cost', 'Get your papers ready', 'Apply'];
      var nowIdx = done.indexOf(false);
      var doneCount = done.filter(Boolean).length;
      // The path sits inside a white section, so its own panel frame is switched off here.
      var path = '<div class="path" style="border:0;box-shadow:none;background:none;padding:var(--s2) 0 0;margin:0">' + labels.map(function (l, i) {
        var cls = done[i] ? 'done' : (i === nowIdx ? 'now' : '');
        return '<div class="step ' + cls + '">' + (done[i] ? MF.icon('check') : '<b>' + (i + 1) + '</b>') +
          '<span>' + esc(t('step' + i, l)) + '</span></div>';
      }).join('') + '</div>';

      var tiles = [
        ['#/matches', 'money', 'Money I can get', 'Grants, loans and prizes that fit you'],
        ['#/afford', 'scale', 'Can I afford it?', 'See the real cost of a loan'],
        ['#/scam', 'shield', 'Is this real?', 'Check a message or offer for scams'],
        ['#/papers', 'doc', 'My papers', 'Documents lenders ask for'],
        ['#/sales', 'chart', 'My sales', 'A simple record to show a lender'],
        ['#/reminders', 'bell', 'Reminders', 'Deadlines and payment dates']
      ].map(function (x) {
        return '<a class="tile" href="' + x[0] + '">' + MF.icon(x[1]) + '<b>' + esc(t(x[2], x[2])) + '</b>' +
          '<span class="sub">' + esc(t(x[2] + '_sub', x[3])) + '</span></a>';
      }).join('');

      var loansChecked = (s.runs || []).filter(function (r) { return r.agent === 'terms'; }).length + (s.loanChecked ? 1 : 0);
      var scamsChecked = (s.runs || []).filter(function (r) { return r.agent === 'trust'; }).length;
      function stat(num, label, href, icon) {
        return '<a class="card" style="margin:0" href="' + href + '">' +
          '<span class="amt-label">' + MF.icon(icon) + ' ' + esc(label) + '</span>' +
          '<span class="amt" style="font-size:var(--t-2xl)">' + num + '</span></a>';
      }
      var stats = '<div class="cols-3">' +
        stat(matches.length, t('matched', 'Programs matched'), '#/matches', 'money') +
        stat(loansChecked, t('loansChecked', 'Loans checked'), '#/afford', 'scale') +
        stat(scamsChecked, t('scamsChecked', 'Offers checked for scams'), '#/scam', 'shield') +
      '</div>';

      var headActions = MF.speakBtn() +
        '<a class="btn ghost" href="#/chat">' + MF.icon('chat') + ' ' + esc(t('talkAgent', 'Talk to your agent')) + '</a>';

      return '<div class="home">' +
        pageHead(t('hello', 'Hello') + (name ? ', ' + name : ''), t('home_desc', 'Here is your next step and what your agent has done.'), headActions) +
        '<div class="next">' + MF.icon(n.icon || 'arrow') +
          '<div><div class="eyebrow">' + esc(t('yourNext', 'Your next step')) + '</div><h2>' + esc(n.title) + '</h2>' +
          (n.text ? '<p>' + esc(n.text) + '</p>' : '') + '</div>' +
          '<a class="btn" href="' + esc(n.hash) + '">' + esc(t('start_step', 'Start')) + ' ' + MF.icon('arrow') + '</a></div>' +
        section(t('your_progress', 'Your progress'), '<p class="meta">' + doneCount + ' ' + esc(t('of_5_done', 'of 5 steps done')) + '</p>' + path) +
        section(t('what_do', 'What do you want to do?'), '<div class="grid3">' + tiles + '</div>', '', 'plain') +
        section(t('agent_did', 'What your agent has done'), stats,
          '<a class="btn ghost small" href="#/agents">' + MF.icon('agents') + ' ' + esc(t('see_agents', 'See agents at work')) + '</a>', 'plain') +
        '<p class="disclaimer">' + MF.icon('help') + ' ' + esc(t('demoNote_real', 'Real programs, checked on their official pages on 2026-12-04. Confirm details on the official site before applying.')) + '</p>' +
      '</div>';
    }
  });

  function latestRun(key) {
    var runs = (MF.state.runs || []).filter(function (r) { return r.agent === key; });
    return runs[runs.length - 1] || null;
  }

  function svgMap() {
    var agents = (MF.AGENTS || []).filter(function (a) { return a.key !== 'orchestrator'; });
    var cx = 200, cy = 150, R = 112, out = '';
    agents.forEach(function (a, i) {
      var ang = (i / agents.length) * Math.PI * 2 - Math.PI / 2;
      var x = cx + R * Math.cos(ang), y = cy + R * Math.sin(ang);
      var on = !!latestRun(a.key);
      var col = on ? (a.color || '#2e7d32') : '#bbb';
      out += '<line x1="' + cx + '" y1="' + cy + '" x2="' + x.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="' + col + '" stroke-width="' + (on ? 3 : 1) + '"/>';
      out += '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="33" fill="' + (on ? col : '#f2f2f2') + '" stroke="' + col + '"/>';
      out += '<text x="' + x.toFixed(1) + '" y="' + (y + 4).toFixed(1) + '" font-size="9.5" text-anchor="middle" fill="' + (on ? '#fff' : '#555') + '">' + esc(a.name) + '</text>';
    });
    out += '<circle cx="' + cx + '" cy="' + cy + '" r="34" fill="#1b5e20"/><text x="' + cx + '" y="' + (cy + 4) + '" font-size="11" text-anchor="middle" fill="#fff">' + esc(t('yourAgent', 'Your agent')) + '</text>';
    return '<svg viewBox="0 0 400 300" width="100%" role="img" aria-label="Workflow map">' + out + '</svg>';
  }

  var TL_MAX = 15;
  MF.page('/agents', {
    title: 'Agents', nav: true, auth: true,
    render: function () {
      var cards = (MF.AGENTS || []).map(function (a) {
        var r = latestRun(a.key);
        var st = r ? (r.status === 'running' ? 'running' : r.status === 'waiting' ? 'waiting' : 'done') : 'idle';
        var cls = st === 'running' ? 's-run' : st === 'done' ? 's-done' : st === 'waiting' ? 's-wait' : 's-idle';
        return '<div class="card agent">' +
          '<div>' + MF.icon(a.icon || 'agents') + ' <b>' + esc(a.name) + '</b> <span class="state ' + cls + '">' + esc(t(st, st)) + '</span></div>' +
          '<p class="sub" style="margin:0">' + esc(a.role) + '</p>' +
          '<div class="card-foot">' +
          (r ? '<p style="margin:0 0 var(--s1)"><b>' + esc(t('last_work', 'Last work')) + ':</b> ' + esc(r.label) + (r.detail ? ' - ' + esc(r.detail) : '') + '</p>' +
               '<p class="meta" style="margin:0">' + esc(t('source', 'Source')) + ': ' + esc(r.source || 'Sample program list') + '</p>'
             : '<p class="meta" style="margin:0">' + esc(t('noWork', 'Nothing yet')) + '</p>') +
          '</div></div>';
      }).join('');
      var all = (MF.state.runs || []).slice().reverse();
      var runs = all.slice(0, TL_MAX);
      var tl = runs.length ? '<div class="timeline">' + runs.map(function (r) {
        var time = r.startedAt ? new Date(r.startedAt).toLocaleTimeString() : '';
        var sc = r.status === 'running' ? 's-run' : r.status === 'waiting' ? 's-wait' : r.status === 'failed' ? 's-fail' : 's-done';
        return '<div class="tl"><div class="row" style="gap:var(--s2)"><b>' + esc(agentName(r.agent)) + '</b> <span class="state ' + sc + '">' + esc(t(r.status, r.status)) + '</span></div>' +
          '<div>' + esc(r.label) + '</div>' + (time ? '<div class="meta">' + esc(time) + '</div>' : '') + '</div>';
      }).join('') + '</div>' +
        (all.length > TL_MAX ? '<p class="meta">' + esc(t('showing_latest', 'Showing the latest')) + ' ' + TL_MAX + ' / ' + all.length + '</p>' : '')
        : '<div class="empty" style="margin:0">' + esc(t('noRuns', 'No agent work yet. Run a fresh search.')) + '</div>';

      var headActions = MF.speakBtn() +
        '<button type="button" class="btn" id="mf-run">' + MF.icon('agents') + ' ' + esc(t('freshSearch', 'Run a fresh search')) + '</button>';

      return '<div class="agents-page">' +
        pageHead(t('agentsAtWork', 'Agents at work'), t('agents_desc', 'See what each helper did and where the facts came from.'), headActions) +
        section(t('your_helpers', 'Your helpers'), '<div class="grid">' + cards + '</div>', '', 'plain') +
        '<div class="cols-2">' +
          section(t('workflowMap', 'Workflow map'), '<p class="meta">' + esc(t('map_note', 'Colored circles have done work for you.')) + '</p>' + svgMap()) +
          section(t('timeline', 'Timeline'), tl) +
        '</div>' +
      '</div>';
    },
    mount: function (root) {
      var b = root.querySelector('#mf-run');
      if (b) b.addEventListener('click', function () {
        b.disabled = true;
        MF.runAgents([
          { agent: 'scout', label: 'Look for new programs' },
          { agent: 'trust', label: 'Check programs are real' },
          { agent: 'matching', label: 'Match programs to your business' },
          { agent: 'terms', label: 'Work out real loan costs' }
        ], function () { MF.toast(t('searchDone', 'Fresh search done')); });
      });
    }
  });
})();
