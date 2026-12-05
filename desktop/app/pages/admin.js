(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var esc = function (s) { return MF.esc(s == null ? '' : s); };
  var S = function () { return MF.state; };
  // Page header: optional back link, h1, one plain line, actions on the right.
  // The top bar already has a page-wide "Read aloud" button, so no second speak button here.
  function head(title, back, desc, actionsHtml) {
    return (back ? MF.backLink(back, t('back', 'Back')) : '') + MF.pageHead(title, desc, actionsHtml);
  }
  var STATE = { done: ['s-done', 'Done'], running: ['s-run', 'Running'], waiting: ['s-wait', 'Waiting'], needs_review: ['s-wait', 'Needs review'], failed: ['s-fail', 'Failed'] };
  function stateTag(st) {
    var x = STATE[st] || ['s-idle', st || 'Unknown'];
    return '<span class="state ' + x[0] + '">' + esc(x[1]) + '</span>';
  }
  function human(k) { k = String(k == null ? '' : k).replace(/_/g, ' '); return k.charAt(0).toUpperCase() + k.slice(1); }
  function sampleTag() { return '<span class="badge sample">' + esc(t('sample', 'Sample')) + '</span>'; }
  function qs() { return new URLSearchParams(location.hash.split('?')[1] || ''); }
  function arr(x) { return Array.isArray(x) ? x : (x && typeof x === 'object' ? Object.keys(x).map(function (k) { return x[k]; }) : []); }
  function feeOf(p) {
    if (p.loan && p.loan.upfrontFee > 0) return MF.money(p.loan.upfrontFee);
    var d = (p.requiredDocuments || []).filter(function (x) { return /fee|upfront|pay/i.test(x); });
    return d.length ? d[0] : null;
  }
  function reasonsOf(p) {
    var r = [];
    if (p.status === 'pending_review') r.push('New listing, not yet checked by a person.');
    if (p.trust === 'suspicious') r.push('Marked suspicious by the scam check.');
    var f = feeOf(p); if (f) r.push('Asks for money before paying out: ' + f + '.');
    if (p.loan && p.loan.flat) r.push('Interest is flat, so the real cost is higher than it looks.');
    if (p.loan && p.loan.ratePer === 'month') r.push('Rate is per month (' + p.loan.rate + '% a month).');
    if (p.loan && /not stated/i.test(p.loan.lateFee + ' ' + p.loan.earlyRepay)) r.push('Some loan terms are not stated.');
    if (/anyone|one day|guarantee/i.test(p.story || '')) r.push('Promises money fast or to anyone.');
    var txt = [p.story || '', p.name || ''].concat((p.rules || []).map(function (x) { return x.text || ''; })).join(' ');
    if ((p.loan && p.loan.factorRate) || /factor rate/i.test(txt)) r.push('Uses a factor rate' + (p.loan && p.loan.factorRate ? ' (' + p.loan.factorRate + ')' : '') + ' instead of a yearly rate, so the real cost is hidden.');
    if ((p.loan && p.loan.freq === 'day') || /daily (ach|debit)/i.test(txt)) r.push('Repaid by daily debits from the business bank account.');
    return r;
  }

  // ---------- /admin ----------
  var TABS = [['queue', 'Review queue', 'warn'], ['db', 'Program database', 'doc'], ['runs', 'Agent runs', 'agents'], ['metrics', 'Metrics', 'chart']];
  var ADM = { tab: 'queue', f: '', ty: '', pos: 0, typedAt: 0 };
  function queueList() { return MF.PROGRAMS.filter(function (p) { return p.status === 'pending_review' || p.trust === 'suspicious'; }); }
  function queueHtml() {
    var dec = S().programDecisions || {};
    var list = queueList();
    if (!list.length) return '<div class="empty"><h3>' + MF.icon('check') + ' Nothing waiting for review</h3><p>New and suspicious listings will show here.</p></div>';
    var open = list.filter(function (p) { return !dec[p.id]; }).length;
    return '<p class="sub">' + list.length + ' listings in the queue, ' + open + ' still need a decision. Approved listings become visible to owners.</p>' +
      list.map(function (p) {
        var fee = feeOf(p), d = dec[p.id];
        var decTag = d ? '<span class="badge ' + (d === 'approved' ? 'ok' : 'danger') + '">' + MF.icon(d === 'approved' ? 'check' : 'x') + esc(d === 'approved' ? 'Approved' : 'Rejected') + '</span>'
          : '<span class="badge caution">' + MF.icon('warn') + 'Needs a decision</span>';
        // The safe choice is the primary button: Reject when the listing asks for a fee, Approve otherwise.
        var btns = fee
          ? '<button type="button" class="btn" data-dec="rejected" data-id="' + esc(p.id) + '">' + MF.icon('x') + ' Reject</button>' +
            '<button type="button" class="btn danger" data-dec="approved" data-id="' + esc(p.id) + '">' + MF.icon('warn') + ' Approve anyway</button>'
          : '<button type="button" class="btn" data-dec="approved" data-id="' + esc(p.id) + '">' + MF.icon('check') + ' Approve</button>' +
            '<button type="button" class="btn ghost" data-dec="rejected" data-id="' + esc(p.id) + '">' + MF.icon('x') + ' Reject</button>';
        return '<section class="section">' +
          '<div class="section-head"><h2>' + esc(p.name) + '</h2><div class="badges">' + decTag + '</div></div>' +
          '<div class="badges">' + MF.typeBadge(p.type) + sampleTag() + '</div>' +
          '<p class="meta" style="margin-top:var(--s3)">' + esc(p.provider) + '</p>' +
          '<p>' + esc(p.story) + '</p>' +
          (fee ? '<div class="result r-red"><h3>' + MF.icon('warn') + ' Asks for an upfront fee</h3><p>Real programs do not ask owners to pay before money is sent. Approving this would show it to owners.</p></div>' : '') +
          '<h3>Why it is in the queue</h3>' +
          '<ul>' + reasonsOf(p).map(function (r) { return '<li>' + esc(r) + '</li>'; }).join('') + '</ul>' +
          '<div class="form-actions">' + btns + '</div></section>';
      }).join('');
  }
  function dbHtml(f, ty) {
    var types = {}; MF.PROGRAMS.forEach(function (p) { types[p.type] = 1; });
    var rows = MF.PROGRAMS.filter(function (p) {
      return (!ty || p.type === ty) && (!f || (p.name + ' ' + p.provider).toLowerCase().indexOf(f.toLowerCase()) >= 0);
    });
    return '<section class="section"><div class="section-head"><h2>Program database</h2><span class="meta">' + rows.length + ' of ' + MF.PROGRAMS.length + ' programs</span></div>' +
      '<div class="cols-2" style="margin-bottom:var(--s5)">' +
        '<div class="field" style="margin:0"><label for="adm-f">Name or provider</label><input id="adm-f" placeholder="Type to filter" value="' + esc(f) + '"></div>' +
        '<div class="field" style="margin:0"><label for="adm-t">Type</label><select id="adm-t"><option value="">All types</option>' +
          Object.keys(types).map(function (k) { return '<option value="' + esc(k) + '"' + (k === ty ? ' selected' : '') + '>' + esc(human(k)) + '</option>'; }).join('') + '</select></div>' +
      '</div>' +
      (rows.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>Name</th><th>Type</th><th>Status</th><th>Trust</th><th>Last verified</th></tr></thead><tbody>' +
        rows.map(function (p) {
          var d = (S().programDecisions || {})[p.id];
          return '<tr><td><a href="#/program/' + esc(p.id) + '">' + esc(p.name) + '</a></td><td>' + MF.typeBadge(p.type) + '</td><td>' + esc(human(d || p.status)) + '</td><td>' + esc(p.trust) + '</td><td>' + esc(p.lastVerified) + '</td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty"><p>No programs match. Try a shorter word or All types.</p></div>') +
      '</section>';
  }
  function runsHtml() {
    var runs = arr(S().runs).slice().sort(function (a, b) { return (b.startedAt || 0) > (a.startedAt || 0) ? 1 : -1; });
    if (!runs.length) return '<div class="empty"><h3>' + MF.icon('agents') + ' No agent runs yet</h3><p>Runs appear after the owner searches.</p></div>';
    return '<section class="section"><div class="section-head"><h2>Agent runs</h2><span class="meta">' + runs.length + ' runs, newest first</span></div>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th>Time</th><th>Agent</th><th>Task</th><th>Status</th><th>Detail</th></tr></thead><tbody>' +
      runs.map(function (r) {
        return '<tr><td>' + esc(r.startedAt ? new Date(r.startedAt).toLocaleString() : '-') + '</td><td>' + esc(human(r.agent)) + '</td><td>' + esc(r.label) + '</td><td>' + stateTag(r.status) + '</td><td>' + esc(r.detail) + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';
  }
  function count(list, key) { var o = {}; list.forEach(function (x) { var k = x[key] || 'unknown'; o[k] = (o[k] || 0) + 1; }); return o; }
  function metricsHtml() {
    var s = S(), matches = [];
    try { matches = s.profile ? MF.match(s.profile) : []; } catch (e) { matches = []; }
    var papers = arr(s.papers), have = papers.filter(function (p) { return p === true || (p && (p.have || p.status === 'have' || p.done)); }).length;
    var scams = arr(s.history).filter(function (h) { return /scam|is this real/i.test(JSON.stringify(h)); }).length;
    function tile(label, val) { return '<div class="card"><span class="eyebrow">' + esc(label) + '</span><b class="num" style="font-size:var(--t-2xl);color:var(--green-dark);margin-top:auto">' + esc(val) + '</b></div>'; }
    function group(title, o) {
      var ks = Object.keys(o);
      return MF.section(title, ks.length ? '<table class="table"><tbody>' + ks.map(function (k) { return '<tr><td>' + esc(human(k)) + '</td><td class="num" style="text-align:end"><b>' + o[k] + '</b></td></tr>'; }).join('') + '</tbody></table>' : '<p class="sub">None yet.</p>');
    }
    return MF.section('Owner activity on this device', '<div class="grid3">' + tile('Matches for current profile', matches.length) + tile('Saved programs', arr(s.saved).length) +
      tile('Papers ready', have) + tile('Papers missing', papers.length - have) + tile('Sales entries', arr(s.sales).length) + tile('Scam checks', scams) + '</div>') +
      '<div class="cols-2">' + group('Programs by type', count(MF.PROGRAMS, 'type')) + group('Runs by status', count(arr(s.runs), 'status')) + '</div>';
  }
  MF.page('/admin', {
    title: 'Builder console', nav: true, auth: true,
    render: function () {
      return head('Builder console', null, 'Internal tool for the operator. Decisions are stored on this device.',
          '<a class="btn ghost" href="#/status">' + MF.icon('check') + ' System status</a>') +
        '<div class="chips" id="adm-tabs" role="tablist" aria-label="Console sections">' + TABS.map(function (x, i) {
          return '<button type="button" role="tab" class="chip' + (x[0] === ADM.tab ? ' on' : '') + '" data-tab="' + x[0] + '">' + MF.icon(x[2]) + ' ' + x[1] + '</button>';
        }).join('') + '</div>' +
        '<div id="adm-body"></div>';
    },
    mount: function (root) {
      // Tab and filter live in ADM (module scope) so a full app re-render, such as a live
      // agent-run event from wire.js, keeps the operator on the same tab and keeps their typing.
      var body = root.querySelector('#adm-body');
      function draw() {
        var tab = ADM.tab, f = ADM.f, ty = ADM.ty;
        body.innerHTML = tab === 'queue' ? queueHtml() : tab === 'db' ? dbHtml(f, ty) : tab === 'runs' ? runsHtml() : metricsHtml();
        root.querySelectorAll('[data-tab]').forEach(function (b) { var on = b.getAttribute('data-tab') === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
        var fi = body.querySelector('#adm-f');
        if (fi) {
          fi.oninput = function () { ADM.f = fi.value; ADM.pos = fi.selectionStart; ADM.typedAt = Date.now(); draw(); };
          body.querySelector('#adm-t').onchange = function (e) { ADM.ty = e.target.value; draw(); };
          if (Date.now() - ADM.typedAt < 4000) { var pos = Math.min(ADM.pos, fi.value.length); fi.focus(); fi.setSelectionRange(pos, pos); }
        }
      }
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tab]');
        if (b) { ADM.tab = b.getAttribute('data-tab'); ADM.typedAt = 0; draw(); return; }
        var d = e.target.closest('[data-dec]');
        if (!d) return;
        var id = d.getAttribute('data-id'), val = d.getAttribute('data-dec');
        var p = MF.PROGRAMS.filter(function (x) { return x.id === id; })[0] || {};
        function apply() {
          var dec = Object.assign({}, S().programDecisions || {}); dec[id] = val;
          MF.set({ programDecisions: dec }); MF.save();
          MF.log('Operator ' + val + ' program: ' + (p.name || id));
          MF.toast(val === 'approved' ? 'Approved' : 'Rejected'); draw();
        }
        if (val === 'approved' && feeOf(p)) MF.confirm('This program asks owners to pay an upfront fee. Approve it anyway?', apply);
        else apply();
      });
      draw();
    }
  });

  // ---------- /status ----------
  function statusRow(name, ok, text) {
    var tag = ok === null ? '<span class="state s-run pulse">Checking</span>'
      : ok === 'info' ? '<span class="badge">Info</span>'
      : ok ? '<span class="badge ok">' + MF.icon('check') + 'Working</span>'
      : '<span class="badge caution">' + MF.icon('warn') + 'Offline</span>';
    return '<tr><td><b>' + esc(name) + '</b></td><td>' + tag + '</td><td>' + esc(text) + '</td></tr>';
  }
  MF.page('/status', {
    title: 'System status', nav: true, auth: true,
    render: function () {
      return head('System status', null, 'Checks that the agents, saving and network are working on this device.',
          '<button type="button" class="btn" id="st-again">' + MF.icon('arrow') + ' Check again</button>') +
        MF.section('Checks', '<div class="table-wrap"><table class="table"><thead><tr><th>Part</th><th>Status</th><th>Detail</th></tr></thead>' +
          '<tbody id="st-rows">' + statusRow('Agent server', null, 'Checking...') + '</tbody></table></div>');
    },
    mount: function (root) {
      var box = root.querySelector('#st-rows');
      function local() {
        var ok = false;
        try { localStorage.setItem('mf_status_test', '1'); ok = localStorage.getItem('mf_status_test') === '1'; localStorage.removeItem('mf_status_test'); } catch (e) { ok = false; }
        return statusRow('Local storage', ok, ok ? 'Saving on this device works' : 'Cannot save on this device') +
          statusRow('Network', navigator.onLine, navigator.onLine ? 'Connected' : 'No internet connection') +
          statusRow('App version', 'info', '0.2.0') +
          statusRow('Languages available', 'info', String((MF.LANGUAGES || []).length)) +
          statusRow('Programs loaded', 'info', MF.PROGRAMS.filter(function (p) { return !p.sample; }).length + ' real programs, ' + MF.PROGRAMS.filter(function (p) { return p.sample; }).length + ' fictional warning examples');
      }
      function check() {
        box.innerHTML = statusRow('Agent server', null, 'Checking...');
        var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 2500);
        fetch(((window.MF && MF.api && MF.api.base) || 'http://127.0.0.1:8791') + '/api/health', { signal: ctl.signal })
          .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
          .then(function (j) {
            clearTimeout(timer);
            j = j || {};
            var sum = 'Online' + (j.service ? ' (' + j.service + ')' : '');
            var model = j.model ? String(j.model) : (j.mock_mode || j.mode === 'mock') ? 'Built-in answers (no model key)' : j.mode ? String(j.mode) : 'Built-in (no model key)';
            box.innerHTML = statusRow('Agent server', true, sum) + statusRow('AI model mode', 'info', model) + local();
          })
          .catch(function () {
            clearTimeout(timer);
            box.innerHTML = statusRow('Agent server', false, 'Using built-in agents on this device') + statusRow('AI model mode', 'info', 'Built-in (no model key)') + local();
          });
      }
      root.querySelector('#st-again').onclick = check;
      check();
    }
  });

  // ---------- /search ----------
  var PAGES = [['Dashboard', '/home', 'home'], ['Find', '/results', 'results'], ['Money I can get', '/matches', 'money'], ['Can I afford it', '/afford', 'scale'], ['Compare', '/compare', 'scale'],
    ['Fine print', '/fineprint', 'doc'], ['Is this real', '/scam', 'shield'], ['Agent system', '/agents', 'agents'], ['Chatbot', '/chat', 'chat'], ['Profile', '/profile', 'user'], ['Papers', '/papers', 'doc'],
    ['Sales', '/sales', 'chart'], ['Reminders', '/reminders', 'bell'], ['Notifications', '/notifications', 'bell'], ['Account', '/account', 'user'], ['Privacy', '/privacy', 'shield'],
    ['Settings', '/settings', 'settings'], ['Help', '/help', 'help'], ['Learn', '/learn', 'star'], ['Status', '/status', 'check'], ['Feedback', '/feedback', 'chat']];
  function searchResults(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return '<div class="empty"><h3>' + MF.icon('results') + ' Type a word to search</h3><p>Search programs by name, provider or rule, and pages by name.</p></div>';
    var progs = MF.PROGRAMS.filter(function (p) {
      var txt = [p.name, p.provider, p.story, p.type].concat((p.rules || []).map(function (r) { return r.text; })).join(' ').toLowerCase();
      return txt.indexOf(q) >= 0;
    });
    var pages = PAGES.filter(function (p) { return (p[0] + ' ' + p[1]).toLowerCase().indexOf(q) >= 0; });
    if (!progs.length && !pages.length) return '<div class="empty"><h3>Nothing found for "' + esc(q) + '"</h3><p>Try a shorter word, such as loan, grant or food.</p></div>';
    return (progs.length ? MF.section('Programs (' + progs.length + ')', '<div class="grid">' + progs.map(function (p) { return MF.programCard({ program: p }); }).join('') + '</div>', '', 'plain') : '') +
      (pages.length ? MF.section('Pages (' + pages.length + ')', '<div class="grid3">' + pages.map(function (p) {
        return '<a class="tile" href="#' + p[1] + '">' + MF.icon(p[2]) + '<b>' + esc(t(p[0], p[0])) + '</b><span class="sub">Open page</span></a>';
      }).join('') + '</div>', '', 'plain') : '');
  }
  MF.page('/search', {
    title: 'Search', nav: true, auth: true,
    render: function () {
      var q = qs().get('q') || '';
      return head('Search', null, 'Find programs and pages by typing or saying a word.') +
        '<div class="narrow" style="margin-bottom:var(--s6)"><label for="srch-q">Search word</label>' +
        '<div class="with-mic"><input id="srch-q" type="search" placeholder="For example: grant, loan, food" value="' + esc(q) + '">' + MF.micBtn('srch-q') + '</div></div>' +
        '<div id="srch-res">' + searchResults(q) + '</div>';
    },
    mount: function (root) {
      var inp = root.querySelector('#srch-q'), res = root.querySelector('#srch-res');
      function run() { res.innerHTML = searchResults(inp.value); }
      inp.addEventListener('input', run);
      inp.addEventListener('change', run);
      inp.focus();
    }
  });

  // ---------- /feedback ----------
  var FTYPES = ['Something is wrong', 'Idea', 'Translation problem', 'Other'];
  var FB = { savedAt: 0 };
  function fbThanks() {
    return '<div class="section-head"><h2>Send feedback</h2></div>' +
      '<div class="result r-green"><h3>' + MF.icon('check') + ' Saved</h3><p>' + esc(t('fbThanks', 'Thanks. Saved on this device; it will be sent when feedback sending is turned on.')) + '</p></div>' +
      '<div class="actions"><a class="btn" href="#/home">' + MF.icon('home') + ' Back to Dashboard</a>' +
      '<button type="button" class="btn ghost" data-fb-again="1">' + MF.icon('plus') + ' Send more feedback</button></div>';
  }
  MF.page('/feedback', {
    title: 'Feedback', nav: true, auth: true,
    render: function () {
      var top = head('Feedback', null, 'Tell us what to fix or add. It is saved on this device.');
      if (FB.savedAt && Date.now() - FB.savedAt < 60000) return top + '<section class="section narrow" id="fb-form">' + fbThanks() + '</section>';
      FB.savedAt = 0;
      return top +
        '<section class="section narrow" id="fb-form">' +
        '<div class="section-head"><h2>Send feedback</h2></div>' +
        '<div class="field"><label>1. What kind of feedback?</label><div class="choices" role="group" aria-label="Kind of feedback">' +
        FTYPES.map(function (x) { return '<button type="button" class="choice" data-ft="' + esc(x) + '">' + esc(t(x, x)) + '</button>'; }).join('') + '</div></div>' +
        '<div class="field"><label for="fb-msg">2. Your message</label><div class="with-mic"><textarea id="fb-msg" rows="5" placeholder="Say it in your own words"></textarea>' + MF.micBtn('fb-msg') + '</div></div>' +
        '<label style="display:flex;align-items:center;gap:var(--s3);font-weight:500;color:var(--ink)"><input type="checkbox" id="fb-page" style="width:22px;height:22px;flex:none;margin:0"> Include the page I was on</label>' +
        '<p class="hint" id="fb-err" role="status" style="color:var(--red);font-weight:600"></p>' +
        '<div class="form-actions"><button type="button" class="btn" id="fb-send">' + MF.icon('check') + ' Save feedback</button></div></section>';
    },
    mount: function (root) {
      var again = root.querySelector('[data-fb-again]');
      if (again) { again.onclick = function () { FB.savedAt = 0; MF.render(); }; return; }
      var type = null, prev = (document.referrer || '') + '';
      try { prev = sessionStorage.getItem('mf_prev_route') || S().lastRoute || ''; } catch (e) { prev = ''; }
      root.querySelectorAll('[data-ft]').forEach(function (b) {
        b.onclick = function () { type = b.getAttribute('data-ft'); root.querySelectorAll('[data-ft]').forEach(function (x) { x.classList.toggle('on', x === b); }); };
      });
      root.querySelector('#fb-send').onclick = function () {
        var msg = root.querySelector('#fb-msg').value.trim(), err = root.querySelector('#fb-err');
        if (!type) { err.textContent = 'Choose a kind of feedback first.'; return; }
        if (!msg) { err.textContent = 'Write a short message first.'; return; }
        var item = { id: 'f' + Date.now().toString(36), type: type, message: msg, at: new Date().toISOString(), page: root.querySelector('#fb-page').checked ? (prev || 'unknown') : null };
        FB.savedAt = Date.now();
        MF.set({ feedback: arr(S().feedback).concat([item]) }); MF.save();
        MF.log('Saved feedback: ' + type);
        // MF.set already re-rendered this page; FB.savedAt makes that render show the thanks panel.
        var live = document.getElementById('fb-form');
        if (live && !live.querySelector('[data-fb-again]')) {
          live.innerHTML = fbThanks();
          live.querySelector('[data-fb-again]').onclick = function () { FB.savedAt = 0; MF.render(); };
        }
      };
    }
  });

  // ---------- /404 ----------
  MF.page('/404', {
    title: 'Page not found', nav: false, auth: false,
    render: function () {
      return head('Page not found', null, 'We could not find that page. It may have moved.') +
        '<div class="empty"><h3>' + MF.icon('help') + ' Where would you like to go?</h3>' +
        '<div class="actions"><a class="btn" href="#/home">' + MF.icon('home') + ' Go to Dashboard</a><a class="btn ghost" href="#/search">' + MF.icon('results') + ' Search</a></div></div>';
    }
  });
  MF.notFound = '/404';
})();
