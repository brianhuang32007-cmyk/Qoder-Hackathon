/* MicroFind core: state, router, shell, helpers. Plain JS, no modules. */
(function () {
  var MF = window.MF = window.MF || {};
  var KEY = 'microfind';

  function defaults() {
    return {
      user: null, profile: null, profileConfirmed: false, lang: 'en', textSize: 'normal', readAloud: true,
      saved: [], history: [], papers: [], sales: [], drafts: {}, loanChecked: false, matchesSeen: false,
      chat: [], runs: [], reminders: [], consents: []
    };
  }
  var mem = null;
  function load() {
    var d = defaults();
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) { var o = JSON.parse(raw); for (var k in o) d[k] = o[k]; }
    } catch (e) { if (mem) return mem; }
    return d;
  }
  MF.state = load();
  MF.save = function () {
    mem = MF.state;
    try { window.localStorage.setItem(KEY, JSON.stringify(MF.state)); } catch (e) {}
  };
  MF.set = function (patch) {
    patch = patch || {};
    for (var k in patch) MF.state[k] = patch[k];
    MF.save(); MF.render();
  };
  MF.reset = function () {
    try { window.localStorage.removeItem(KEY); } catch (e) {}
    MF.state = defaults(); mem = null; MF.go('/welcome'); MF.render();
  };
  MF.log = function (text) {
    MF.state.history.unshift({ t: new Date().toISOString(), text: String(text) });
    if (MF.state.history.length > 200) MF.state.history.length = 200;
    MF.save();
  };

  /* ---------- helpers ---------- */
  MF.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  // Money in the owner's currency (USD by default), e.g. "$12,000".
  // MF.kes keeps its old name so existing pages keep working.
  var fmtCache = {};
  function curCode() {
    var c = MF.state && MF.state.profile && MF.state.profile.currency;
    return (typeof c === 'string' && /^[A-Za-z]{3}$/.test(c)) ? c.toUpperCase() : 'USD';
  }
  function moneyFmt(code) {
    if (!fmtCache[code]) {
      try { fmtCache[code] = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, maximumFractionDigits: 0, minimumFractionDigits: 0 }); }
      catch (e) { fmtCache[code] = null; }
    }
    return fmtCache[code];
  }
  MF.money = function (n) {
    var v = Math.round(Number(n) || 0), code = curCode(), f = moneyFmt(code);
    return f ? f.format(v) : code + ' ' + v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };
  MF.kes = MF.money;
  MF.cur = function () {
    var code = curCode(), f = moneyFmt(code);
    if (f && f.formatToParts) {
      var part = f.formatToParts(0).filter(function (x) { return x.type === 'currency'; })[0];
      if (part) return part.value;
    }
    return code;
  };

  MF.i18n = {
    en: {},
    sw: {
      home: 'Nyumbani', results: 'Matokeo', agents: 'Mawakala', me: 'Mimi', back: 'Rudi', yes_sure: 'Ndiyo, nina uhakika',
      cancel: 'Ghairi', try_again: 'Jaribu tena', demo: 'Majaribio', read_aloud: 'Soma kwa sauti', sample: 'Mfano',
      next_step: 'Hatua inayofuata', loading: 'Inapakia', save: 'Hifadhi', continue: 'Endelea', grant: 'Ruzuku',
      loan: 'Mkopo', source: 'Chanzo', verified: 'Imethibitishwa', suspicious: 'Ina shaka', last_verified: 'Ilithibitishwa mwisho',
      qualifies: 'Unastahili', likely: 'Huenda unastahili', open: 'Fungua', error: 'Kuna tatizo', sign_in: 'Ingia',
      sign_out: 'Toka', money: 'Pesa', papers: 'Karatasi', apply: 'Omba', check_cost: 'Angalia gharama', settings: 'Mipangilio'
    }
  };
  MF.t = function (key, english) {
    var l = (MF.state && MF.state.lang) || 'en';
    var d = MF.i18n[l] || {};
    return d[key] != null ? d[key] : (english != null ? english : key);
  };

  var P = {
    home: '<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>',
    results: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-5-5"/>',
    agents: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M14 15c3 0 8 1 8 5"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-7 8-7s8 3 8 7"/>',
    money: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
    scale: '<path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/>',
    shield: '<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/>',
    doc: '<path d="M6 2h9l5 5v15H6z"/><path d="M14 2v6h6M9 13h8M9 17h8"/>',
    chart: '<path d="M3 21h18M6 17v-6M11 17V7M16 17v-9M21 17V4"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4z"/><path d="M10 20a2 2 0 004 0"/>',
    speaker: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8a5 5 0 010 8M19 5a9 9 0 010 14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0M12 18v3"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    check: '<path d="M4 12l5 5L20 6"/>',
    x: '<path d="M5 5l14 14M19 5L5 19"/>',
    warn: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    leaf: '<path d="M4 20C4 10 10 4 20 4c0 10-6 16-16 16z"/><path d="M4 20l9-9"/>',
    store: '<path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18M9 20v-6h6v6"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 015 .5c0 2-2.5 2-2.5 4M12 17v.5"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    star: '<path d="M12 3l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6L3 10l6-1z"/>',
    chat: '<path d="M4 4h16v12H8l-4 4z"/>',
    camera: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7l2-3h4l2 3"/><circle cx="12" cy="13" r="3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
  };
  MF.icon = function (name) {
    return '<svg class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || P.help) + '</svg>';
  };

  var TYPES = {
    grant: ['#1f8a4c', 'GRANT - not repaid', 'leaf'],
    microloan: ['#1f5fbf', 'MICROLOAN - repaid', 'money'],
    crowdfunded_loan: ['#1f5fbf', 'CROWDFUNDED LOAN - repaid', 'agents'],
    competition: ['#7a3fbf', 'COMPETITION - prize', 'star']
  };
  // Type badge: color is a hint only; the words (and icon) carry the meaning.
  MF.typeBadge = function (type) {
    var t = TYPES[type] || ['', String(type || '').toUpperCase(), 'help'];
    return '<span class="badge type type-' + MF.esc(type || 'other') + '">' + MF.icon(t[2]) + MF.esc(t[1]) + '</span>';
  };
  // "Sample" only for fictional examples; real programs get a small link to their official page.
  // insideLink: the badge sits inside another <a> (a whole-card link), so it opens the page by script.
  MF.sourceBadge = function (p, insideLink) {
    p = p || {};
    if (p.sample || !p.sourceLink) return '<span class="badge sample">' + MF.esc(MF.t('sample', 'Sample')) + '</span>';
    var label = MF.icon('globe') + MF.esc(MF.t('official_source', 'Official source'));
    if (insideLink) return '<span class="badge official" role="link" tabindex="0" title="' + MF.esc(p.sourceLink) + '" data-href="' + MF.esc(p.sourceLink) + '"' +
      ' onclick="event.preventDefault();event.stopPropagation();window.open(this.getAttribute(\'data-href\'),\'_blank\')"' +
      ' onkeydown="if(event.key===\'Enter\'){event.preventDefault();event.stopPropagation();window.open(this.getAttribute(\'data-href\'),\'_blank\')}">' + label + '</span>';
    return '<a class="badge official" href="' + MF.esc(p.sourceLink) + '" target="_blank" rel="noopener" title="' + MF.esc(p.sourceLink) + '">' + label + '</a>';
  };
  var ART_LABEL = { grant: 'Grant', microloan: 'Microloan', crowdfunded_loan: 'Crowdfunded loan', competition: 'Competition' };
  MF.programCard = function (m) {
    var p = (m && m.program) || m || {};
    var t = TYPES[p.type] || ['', '', 'help'];
    var amt = MF.esc(MF.amountText ? MF.amountText(p) : MF.money(p.amountMax));
    var status = m && m.status ? (m.status === 'qualifies' ? MF.t('qualifies', 'You qualify') : MF.t('likely', 'You likely qualify - please check')) : '';
    var h = '<a class="card program type-' + MF.esc(p.type || 'other') + '" href="#/program/' + MF.esc(p.id) + '">' +
      (MF.programArt ? '<div class="art art-drawn">' + MF.programArt(p) + '</div>' :
      '<div class="art">' + MF.icon(t[2]) + '<span class="art-label">' + MF.esc(MF.t(p.type || '', ART_LABEL[p.type] || '')) + '</span>' +
      '<span class="art-mark" aria-hidden="true">' + MF.icon(t[2]) + '</span></div>') +
      '<div class="cbody"><div class="row badges">' + MF.typeBadge(p.type) + MF.sourceBadge(p, true) + '</div>' +
      '<div class="ctitle">' + MF.esc(p.name) + '</div>' +
      (p.story ? '<p class="sub story">' + MF.esc(p.story) + '</p>' : '') +
      '<div class="amt"><span class="amt-label">' + MF.esc(MF.t('amount', 'Amount')) + '</span>' + amt + '</div>' +
      (status ? '<div class="' + (m.status === 'qualifies' ? 'status-q' : 'status-l') + '">' + MF.icon(m.status === 'qualifies' ? 'check' : 'help') + ' ' + MF.esc(status) + '</div>' : '') +
      (m && m.reason ? '<div class="reason">' + MF.esc(m.reason) + '</div>' : '');
    if (typeof p.fundedPct === 'number' && p.type === 'crowdfunded_loan') {
      h += '<div class="bar"><span style="width:' + Math.max(0, Math.min(100, p.fundedPct)) + '%"></span></div><div class="meta">' + p.fundedPct + '% funded</div>';
    }
    h += '<div class="card-foot"><div class="trust meta' + (p.trust === 'verified' ? '' : ' bad') + '">' + MF.icon(p.trust === 'verified' ? 'shield' : 'warn') + ' ' +
      (p.trust === 'verified' ? MF.t('verified', 'Verified') : MF.t('suspicious', 'Suspicious')) +
      (p.lastVerified ? ' - ' + MF.t('last_verified', 'Last verified') + ' ' + MF.esc(p.lastVerified) : '') + '</div></div>' +
      '</div></a>';
    return h;
  };

  // Speech locale for read aloud and voice input (US English by default).
  MF.speechLang = function () {
    var l = (MF.state && MF.state.lang) || 'en';
    return ({ en: 'en-US', es: 'es-US', zh: 'zh-CN', vi: 'vi-VN', tl: 'fil-PH', sw: 'sw-KE' })[l] || l;
  };
  MF.speak = function (text) {
    try {
      if (!window.speechSynthesis) { MF.toast('Read aloud not available here'); return; }
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text || ''));
      u.lang = MF.speechLang();
      window.speechSynthesis.speak(u);
    } catch (e) {}
  };
  MF.speakBtn = function (text) {
    var attr = text ? ' data-say="' + MF.esc(text) + '"' : '';
    return '<button type="button" class="btn ghost speak" data-speak="1"' + attr + '>' + MF.icon('speaker') + ' ' + MF.t('read_aloud', 'Read aloud') + '</button>';
  };
  MF.micBtn = function (inputId) {
    return '<button type="button" class="btn ghost mic" data-mic="' + MF.esc(inputId) + '" aria-label="Speak">' + MF.icon('mic') + '</button>';
  };
  function startMic(id) {
    var R = window.SpeechRecognition || window.webkitSpeechRecognition;
    var el = document.getElementById(id);
    if (!R || !el) { MF.toast('Voice input not available here, please type'); return; }
    try {
      var r = new R(); r.lang = MF.speechLang();
      r.onresult = function (e) {
        var txt = e.results[0][0].transcript;
        el.value = el.value ? el.value + ' ' + txt : txt;
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      r.onerror = function () { MF.toast('Voice input not available here, please type'); };
      r.start(); MF.toast('Listening...');
    } catch (e) { MF.toast('Voice input not available here, please type'); }
  }
  MF.toast = function (msg) {
    var old = document.querySelectorAll('.toast');
    for (var i = 0; i < old.length; i++) if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    var t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 2600);
  };
  MF.confirm = function (msg, onYes) {
    var bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mf-modal-msg"><p class="modal-msg" id="mf-modal-msg">' + MF.esc(msg) + '</p>' +
      '<div class="actions">' +
      '<button type="button" class="btn" data-y="1">' + MF.icon('check') + ' ' + MF.t('yes_sure', 'Yes, I am sure') + '</button>' +
      '<button type="button" class="btn ghost" data-n="1">' + MF.icon('x') + ' ' + MF.t('cancel', 'Cancel') + '</button></div></div>';
    document.body.appendChild(bg);
    function close() { if (bg.parentNode) bg.parentNode.removeChild(bg); document.removeEventListener('keydown', onKey); }
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    bg.querySelector('[data-y]').onclick = function () { close(); if (onYes) onYes(); };
    bg.querySelector('[data-n]').onclick = close;
    bg.onclick = function (e) { if (e.target === bg) close(); };
    try { bg.querySelector('[data-n]').focus(); } catch (e) {}
  };
  MF.backLink = function (path, label) {
    return '<a class="back link" href="#' + MF.esc(path) + '">' + MF.icon('back') + '<span>' + MF.esc(label || MF.t('back', 'Back')) + '</span></a>';
  };
  // Page header block: h1 + one-line description on the left, actions on the right.
  // actionsHtml is raw HTML (buttons); title/desc are escaped here.
  MF.pageHead = function (title, desc, actionsHtml) {
    return '<header class="page-head"><div class="page-head-text"><h1>' + MF.esc(title) + '</h1>' +
      (desc ? '<p>' + MF.esc(desc) + '</p>' : '') + '</div>' +
      (actionsHtml ? '<div class="actions">' + actionsHtml + '</div>' : '') + '</header>';
  };
  // Section panel with an h2 title, a thin divider, optional actions on the right, then body HTML.
  MF.section = function (title, bodyHtml, actionsHtml, extraClass) {
    return '<section class="section' + (extraClass ? ' ' + MF.esc(extraClass) : '') + '">' +
      (title ? '<div class="section-head"><h2>' + MF.esc(title) + '</h2>' + (actionsHtml ? '<div class="actions">' + actionsHtml + '</div>' : '') + '</div>' : '') +
      (bodyHtml || '') + '</section>';
  };

  /* ---------- agents ---------- */
  MF.AGENTS = [
    { key: 'orchestrator', name: 'Your agent', role: 'Plans the work and talks with you', color: '#1f3a5f', icon: 'chat' },
    { key: 'profile', name: 'Listener', role: 'Builds your business profile from what you say', color: '#7a5a1f', icon: 'mic' },
    { key: 'scout', name: 'Finder', role: 'Looks for new grants and loans', color: '#1f6f8a', icon: 'results' },
    { key: 'trust', name: 'Checker', role: 'Checks if a program is real and flags scams', color: '#8a1f1f', icon: 'shield' },
    { key: 'matching', name: 'Matcher', role: 'Matches programs to your rules', color: '#1f8a4c', icon: 'check' },
    { key: 'terms', name: 'Cost helper', role: 'Works out the real cost of a loan', color: '#1f5fbf', icon: 'scale' },
    { key: 'application', name: 'Paper helper', role: 'Helps prepare your application papers', color: '#5f3f8a', icon: 'doc' },
    { key: 'deadline', name: 'Reminder', role: 'Tracks deadlines and reminds you', color: '#8a6a1f', icon: 'bell' },
    { key: 'records', name: 'Bookkeeper', role: 'Keeps your sales and expense records', color: '#3f6a3f', icon: 'chart' }
  ];
  MF.runAgents = function (steps, onDone) {
    steps = steps || [];
    var i = 0;
    var ids = steps.map(function (s, k) {
      var run = { id: 'r' + Date.now() + '_' + k, agent: s.agent, label: s.label, status: 'waiting', startedAt: null, detail: s.detail || '', source: s.source || 'Sample data on this device' };
      MF.state.runs.unshift(run);
      return run.id;
    });
    if (MF.state.runs.length > 100) MF.state.runs.length = 100;
    MF.save();
    function find(id) { for (var j = 0; j < MF.state.runs.length; j++) if (MF.state.runs[j].id === id) return MF.state.runs[j]; }
    function onAgents() { return /^#\/agents/.test(location.hash); }
    function next() {
      if (i >= ids.length) { MF.save(); if (onAgents()) MF.render(); if (onDone) onDone(); return; }
      var r = find(ids[i]);
      if (r) { r.status = 'running'; r.startedAt = new Date().toISOString(); }
      MF.save(); if (onAgents()) MF.render();
      setTimeout(function () {
        if (r) r.status = 'done';
        i++; next();
      }, 700);
    }
    next();
  };

  MF.nextStep = function () {
    var s = MF.state;
    if (!s.profile) return { title: MF.t('ns_setup', 'Tell me about your business'), text: 'A few questions so I can find money you qualify for.', hash: '#/setup', icon: 'mic' };
    if (!s.profileConfirmed) return { title: MF.t('ns_confirm', 'Check your profile'), text: 'Make sure what I heard is right.', hash: '#/setup', icon: 'check' };
    var matches = [];
    try { matches = MF.match ? MF.match(s.profile) : []; } catch (e) {}
    if (!s.matchesSeen) return { title: MF.t('ns_matches', 'See your matches'), text: matches.length + ' programs may fit you.', hash: '#/results', icon: 'results' };
    var hasLoan = matches.some(function (m) { return m.program && (MF.loanKnown ? MF.loanKnown(m.program) : m.program.loan); });
    if (hasLoan && !s.loanChecked) return { title: MF.t('ns_cost', 'Check a loan cost'), text: 'See the real yearly cost before you borrow.', hash: '#/money', icon: 'scale' };
    var missing = (s.papers || []).filter(function (p) { return p.status === 'missing'; });
    if (missing.length) return { title: MF.t('ns_papers', 'Get your papers ready'), text: missing.length + ' papers still missing.', hash: '#/me', icon: 'doc' };
    var near = matches.filter(function (m) { return m.program && m.program.deadline; })
      .sort(function (a, b) { return a.program.deadline < b.program.deadline ? -1 : 1; })[0];
    if (near) return { title: MF.t('ns_apply', 'Prepare an application'), text: near.program.name + ' closes ' + near.program.deadline + '.', hash: '#/program/' + near.program.id, icon: 'arrow' };
    return { title: MF.t('ns_results', 'Look at your results'), text: 'Nothing urgent right now.', hash: '#/results', icon: 'results' };
  };

  /* ---------- router ---------- */
  var routes = [];
  MF.page = function (path, opts) {
    opts = opts || {};
    var keys = [];
    var re = new RegExp('^' + path.replace(/\/:([^/]+)/g, function (_, k) { keys.push(k); return '/([^/]+)'; }) + '/?$');
    routes = routes.filter(function (r) { return r.path !== path; });
    routes.push({ path: path, re: re, keys: keys, opts: opts });
  };
  MF.go = function (path) {
    if (location.hash === '#' + path) MF.render(); else location.hash = '#' + path;
  };
  function resolve(path) {
    path = String(path || '').split('?')[0];
    for (var i = 0; i < routes.length; i++) {
      var m = path.match(routes[i].re);
      if (m) {
        var params = {};
        routes[i].keys.forEach(function (k, j) { params[k] = decodeURIComponent(m[j + 1]); });
        return { route: routes[i], params: params };
      }
    }
    return null;
  }
  function has(path) { return !!resolve(path); }

  // Desktop sidebar: six main sections. Each owns the sub-pages listed after it,
  // so the right section stays highlighted on detail pages.
  var SIDE = [
    ['home', '/home', 'nav_dashboard', 'Dashboard', ['/home', '/papers', '/sales', '/reminders']],
    ['results', '/results', 'nav_find', 'Find', ['/results', '/matches', '/program', '/apply', '/saved', '/afford', '/compare', '/fineprint', '/scam', '/real', '/money']],
    ['doc', '/documents', 'nav_documents', 'Documents', ['/documents', '/review']],
    ['agents', '/agents', 'nav_agents', 'Agent system', ['/agents']],
    ['chat', '/chat', 'nav_chat', 'Chatbot', ['/chat']],
    ['me', '/profile', 'nav_profile', 'Profile', ['/profile', '/me', '/history', '/sharing', '/memory', '/memory-graph']],
    ['settings', '/settings', 'nav_settings', 'Settings', ['/settings', '/help', '/learn', '/about']]
  ];

  function isIn(path, list) { return list.some(function (p) { return path === p || path.indexOf(p + '/') === 0; }); }
  function sideShell(path, opts, inner) {
    var items = SIDE.map(function (n) {
      var active = isIn(path, n[4]);
      return '<a href="#' + n[1] + '" class="side-link' + (active ? ' active' : '') + '" title="' + MF.esc(MF.t(n[2], n[3])) + '"' + (active ? ' aria-current="page"' : '') + '>' +
        MF.icon(n[0]) + '<span>' + MF.esc(MF.t(n[2], n[3])) + '</span></a>';
    }).join('');
    var name = (MF.state.user && MF.state.user.name) || '';
    function sub(href, icon, key, label, on) {
      return '<a class="side-sub' + (on ? ' active' : '') + '" href="#' + href + '" title="' + MF.esc(MF.t(key, label)) + '"' + (on ? ' aria-current="page"' : '') + '>' + MF.icon(icon) + '<span>' + MF.esc(MF.t(key, label)) + '</span></a>';
    }
    var side = '<aside class="side" aria-label="Main">' +
      '<a class="side-brand" href="#/home" aria-label="MicroFind home"><img src="logo.svg" alt="" width="30" height="30"><b>MicroFind</b></a>' +
      '<nav class="side-nav" aria-label="Sections">' + items + '</nav>' +
      '<div class="side-foot">' +
      sub('/admin', 'chart', 'nav_admin', 'Builder console', path === '/admin' || path.indexOf('/admin/') === 0) +
      sub('/status', 'check', 'nav_status', 'System status', path === '/status') +
      sub('/help', 'help', 'help', 'Help', false) +
      (name ? '<a class="side-user' + (path === '/account' ? ' active' : '') + '" href="#/account">' + MF.icon('user') + '<span>' + MF.esc(name) + '</span></a>' : '') +
      '<button type="button" class="side-logout" data-logout="1" title="' + MF.esc(MF.t('logout', 'Log out')) + '">' + MF.icon('back') + '<span>' + MF.esc(MF.t('logout', 'Log out')) + '</span></button></div>' +
      '</aside>';
    var sec = SIDE.filter(function (n) { return isIn(path, n[4]); })[0];
    var unread = typeof MF.unreadCount === 'function' ? MF.unreadCount() : 0;
    var head = '<header class="top side-top"><div class="side-title">' + MF.esc(sec ? MF.t(sec[2], sec[3]) : (opts.title || 'MicroFind')) + '</div>' +
      '<form class="top-search" data-search="1" role="search"><input type="search" name="q" placeholder="' + MF.esc(MF.t('search_ph', 'Search programs and pages')) + '" aria-label="' + MF.esc(MF.t('search', 'Search')) + '"></form>' +
      '<span class="spacer"></span>' +
      '<div class="top-actions">' +
      '<div class="bell-wrap"><button type="button" class="chip bell" data-bell="1" aria-haspopup="true" aria-expanded="false" aria-label="' + MF.esc(MF.t('notifications', 'Notifications')) + '" title="' + MF.esc(MF.t('notifications', 'Notifications')) + '">' + MF.icon('bell') + (unread ? '<span class="count">' + unread + '</span>' : '') + '</button></div>' +
      '<button type="button" class="chip lang-toggle" data-lang="1" aria-label="' + MF.esc(MF.t('language', 'Language')) + '">' + MF.icon('globe') + '<span class="label">' + String(MF.state.lang || 'en').toUpperCase() + '</span></button>' +
      '<button type="button" class="chip speak" data-speak="page">' + MF.icon('speaker') + '<span class="label">' + MF.esc(MF.t('read_aloud', 'Read aloud')) + '</span></button>' +
      '</div></header>' +
      (navigator.onLine === false ? '<div class="offline-bar">' + MF.icon('warn') + ' ' + MF.esc(MF.t('offline', 'You are offline. Your work is saved on this device and nothing is lost.')) + '</div>' : '');
    return '<div class="mf-layout">' + side + '<div class="mf-body">' + head + '<main id="mf-main">' + inner + '</main></div></div>';
  }

  // Pages without the sidebar (sign in, setup, not found). The brand row sits where
  // the onboarding header puts it: 34px from the top, 30px logo, 8px gap.
  function shell(path, opts, inner) {
    if (opts.nav !== false) return sideShell(path, opts, inner);
    var top = '<header class="top bare-top"><a class="brand" href="#/home" aria-label="MicroFind home"><img src="logo.svg" alt="" width="30" height="30"><b>MicroFind</b></a>' +
      '<span class="spacer"></span>' +
      '<div class="top-actions">' +
      '<button type="button" class="chip lang-toggle" data-lang="1" aria-label="' + MF.esc(MF.t('language', 'Language')) + '">' + MF.icon('globe') + '<span class="label">' + String(MF.state.lang || 'en').toUpperCase() + '</span></button>' +
      '<button type="button" class="chip speak" data-speak="page">' + MF.icon('speaker') + '<span class="label">' + MF.esc(MF.t('read_aloud', 'Read aloud')) + '</span></button>' +
      '</div></header>';
    return '<div class="mf-bare">' + top + '<main id="mf-main">' + inner + '</main></div>';
  }
  function errorPanel(err) {
    return '<div class="empty error-panel"><h2>' + MF.icon('warn') + ' ' + MF.t('error', 'Something went wrong') + '</h2>' +
      '<p class="sub">This page could not be shown. Your data is safe on this device.</p>' +
      '<p class="meta">' + MF.esc(err && err.message ? err.message : err) + '</p>' +
      '<div class="actions">' +
      '<button type="button" class="btn" data-retry="1">' + MF.icon('arrow') + ' ' + MF.t('try_again', 'Try again') + '</button>' +
      '<a class="btn ghost" href="#/home">' + MF.icon('home') + ' ' + MF.t('home', 'Home') + '</a></div></div>';
  }

  MF.render = function () {
    var root = document.getElementById('app') || document.body;
    var b = document.body;
    if (b) {
      b.classList.remove('large', 'xlarge');
      if (MF.state.textSize === 'large' || MF.state.textSize === 'xlarge') b.classList.add(MF.state.textSize);
    }
    document.documentElement.lang = MF.state.lang || 'en'; document.documentElement.dir = ['ar','ur','fa'].indexOf(MF.state.lang) >= 0 ? 'rtl' : 'ltr';
    var path = (location.hash || '').replace(/^#/, '') || '';
    try { if (MF._cur && MF._cur !== path && MF._cur !== '/feedback') sessionStorage.setItem('mf_prev_route', MF._cur); } catch (e) {}
    MF._cur = path;
    var signed = !!MF.state.user;
    var found = resolve(path);
    if (!found && signed && path && path !== '/' && MF.notFound && has(MF.notFound)) { found = resolve(MF.notFound); }
    if (!found) {
      var fb = signed ? ((MF.state.profileConfirmed || MF.state.skippedSetup) ? '/home' : '/setup') : '/welcome';
      if (!has(fb)) fb = has('/home') ? '/home' : (routes[0] && routes[0].path);
      if (fb && fb !== path && has(fb)) { location.replace('#' + fb); found = resolve(fb); path = fb; }
    }
    if (found && found.route.opts.auth && !signed && path !== '/welcome' && has('/welcome')) {
      location.replace('#/welcome'); path = '/welcome'; found = resolve(path);
    } else if (found && signed && !MF.state.profileConfirmed && !MF.state.skippedSetup && found.route.opts.auth && path !== '/setup' && has('/setup') && !/^\/(me|settings|agents)/.test(path)) {
      location.replace('#/setup'); path = '/setup'; found = resolve(path);
    }
    if (!found) {
      root.innerHTML = shell(path, { nav: false }, '<div class="panel empty">' + MF.t('loading', 'Loading') + '...</div>');
      return;
    }
    var opts = found.route.opts;
    var html;
    try { html = opts.render ? opts.render(found.params) : ''; }
    catch (e) { console.error(e); html = errorPanel(e); opts = { nav: opts.nav, title: opts.title }; }
    root.innerHTML = shell(path, opts, html);
    document.title = (opts.title ? opts.title + ' - ' : '') + 'MicroFind';
    var main = document.getElementById('mf-main');
    if (opts.mount) {
      try { opts.mount(main, found.params); }
      catch (e) { console.error(e); main.innerHTML = errorPanel(e); }
    }
    window.scrollTo(0, 0);
  };

  /* global delegated events */
  document.addEventListener('click', function (e) {
    var lo = e.target.closest ? e.target.closest('[data-logout]') : null;
    if (lo) { MF.confirm(MF.t('logout_q', 'Log out of MicroFind? Your data stays saved on this device.'), function () { MF.log('Logged out'); MF.set({ user: null }); MF.go('/welcome'); }); return; }
    var el = e.target.closest ? e.target.closest('[data-speak],[data-mic],[data-lang],[data-retry]') : null;
    if (!el) return;
    if (el.hasAttribute('data-lang')) { MF.go('/settings'); return; }
    if (el.hasAttribute('data-retry')) { MF.render(); return; }
    if (el.hasAttribute('data-mic')) { e.preventDefault(); startMic(el.getAttribute('data-mic')); return; }
    if (el.hasAttribute('data-speak')) {
      e.preventDefault();
      var say = el.getAttribute('data-say');
      if (!say) { var m = document.getElementById('mf-main'); say = m ? m.innerText : ''; }
      MF.speak(say);
    }
  });

  MF.start = function () {
    if (MF._started) return; MF._started = true;
    window.addEventListener('hashchange', MF.render);
    if (!location.hash || location.hash === '#' || location.hash === '#/') {
      location.replace('#' + (MF.state.user ? ((MF.state.profileConfirmed || MF.state.skippedSetup) ? '/home' : '/setup') : '/welcome'));
    }
    MF.render();
  };
})();

/* Top-bar search and network status (desktop shell) */
document.addEventListener('submit', function (e) {
  var f = e.target;
  if (f && f.getAttribute && f.getAttribute('data-search')) {
    e.preventDefault();
    var q = (f.q && f.q.value || '').trim();
    MF.go('/search' + (q ? '?q=' + encodeURIComponent(q) : ''));
  }
});
window.addEventListener('online', function () { if (MF.render) MF.render(); });
window.addEventListener('offline', function () { if (MF.render) MF.render(); });
