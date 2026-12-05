/* Agent system page (#/agents), modeled on BearRok's Agents page: a sky header, a dark live-run
   panel with Run now and Agent settings, "Tell your agent", counters, the goal, the agent map by
   level with labeled arrows, and a run history with each run's steps. Everything shown comes from
   the agent server (/api/runs, /api/agents/status, /api/schedules); nothing on this page is
   simulated. Replaces the /agents route registered in home.js (MF.page keeps the last one). */
(function () {
  if (!window.MF) return;
  var esc = MF.esc;
  var t = function (k, en) { return MF.t ? MF.t(k, en) : en; };

  // Stylesheet for this page only.
  if (!document.querySelector('link[data-agx]')) {
    var link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = 'agents.css'; link.setAttribute('data-agx', '1');
    document.head.appendChild(link);
  }

  /* ---------- data ---------- */
  var D = { runs: null, latest: null, status: null, schedules: null, health: null, programsTotal: null, alerts: null, loadedAt: 0, loading: false, dirty: true, open: {}, details: {} };
  var ui = { settings: false, draft: null, tellReply: null, tellBusy: false, running: false };

  function online() { return !!(MF.api && MF.api.online); }
  function api(path) { return MF.api.get(path, 6000); }
  function ownerId() { return (MF.state && MF.state.serverOwnerId) || null; }

  function load(force) {
    if (!online() || D.loading) return;
    if (!force && !D.dirty && Date.now() - D.loadedAt < 4000) return;
    D.loading = true; D.dirty = false;
    var oid = ownerId();
    Promise.all([
      api('/api/runs').catch(function () { return { runs: [] }; }),
      api('/api/agents/status').catch(function () { return null; }),
      api('/api/schedules').catch(function () { return null; }),
      api('/api/health').catch(function () { return null; }),
      D.programsTotal == null ? api('/api/programs?status=all').catch(function () { return null; }) : Promise.resolve(null),
      oid ? api('/api/alerts?owner_id=' + encodeURIComponent(oid)).catch(function () { return null; }) : Promise.resolve(null)
    ]).then(function (r) {
      D.runs = (r[0] && r[0].runs) || [];
      D.status = r[1];
      D.schedules = r[2] || D.schedules;
      D.health = r[3] || D.health;
      if (r[4] && r[4].programs) D.programsTotal = r[4].programs.length;
      D.alerts = r[5] ? (r[5].alerts || []) : D.alerts;
      var newest = D.runs[0];
      if (!newest) { D.latest = null; return null; }
      return api('/api/runs/' + encodeURIComponent(newest.run_id)).then(function (x) { D.latest = x; D.details[newest.run_id] = x; }).catch(function () { D.latest = { run: newest, steps: [] }; });
    }).then(function () {
      D.loading = false; D.loadedAt = Date.now();
      if (onPage()) MF.render();
    }, function () { D.loading = false; });
  }
  function onPage() { return (location.hash || '').replace(/^#/, '').split('?')[0] === '/agents'; }

  // Refresh when the server reports activity (wire.js owns the one EventSource).
  function hookEvents() {
    var es = MF.wire && MF.wire.es;
    if (!es || es.__agx) return;
    es.__agx = true;
    ['run_finished', 'schedules_updated', 'alert'].forEach(function (n) {
      es.addEventListener(n, function () { D.dirty = true; if (onPage() && !ui.settings) load(true); });
    });
  }

  /* ---------- words ---------- */
  var NAME = { orchestrator: 'Organizer', profile: 'Listener', scout: 'Finder', trust: 'Checker', matching: 'Matcher', terms: 'Cost helper', application: 'Paper helper', deadline: 'Reminder', records: 'Sales notebook' };
  var ROLE = { orchestrator: 'Organizer', profile: 'Profile', scout: 'Scout', trust: 'Trust', matching: 'Matching', terms: 'Costs', application: 'Papers', deadline: 'Deadlines', records: 'Records' };
  var JOB = { profile: 'Talks with you and keeps your profile', scout: 'Finds new programs', trust: 'Checks offers and messages for scams', matching: 'Checks every program rule against your profile', terms: 'Works out the real cost of each loan', application: 'Gets your papers ready', deadline: 'Warns you before deadlines', records: 'Keeps your sales record' };
  var LEVEL = { profile: 'helper', matching: 'helper', terms: 'helper', scout: 'helper', application: 'helper', records: 'helper', trust: 'check', deadline: 'helper' };
  var KIND = { owner_match: 'Find funding that fits you', profile_chat: 'Learn about your business', manual: 'Answer your question', fine_print: 'Read a loan offer', scam_check: 'Check a message for scams', terms: 'Work out loan costs', scheduled_scout: 'Look for new programs' };
  var BUILT = { orchestrator: 1, profile: 1, matching: 1, terms: 1, trust: 1, deadline: 1, scout: 1 };

  function dur(ms) { ms = Math.max(0, ms || 0); return ms < 1000 ? ms + ' ms' : (ms / 1000).toFixed(ms < 10000 ? 1 : 0) + ' s'; }
  function clock(iso) { try { return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } }
  function ago(iso) {
    if (!iso) return t('agx.never', 'not yet');
    var s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
    if (s < 60) return t('agx.justNow', 'just now');
    if (s < 3600) return Math.round(s / 60) + ' min ago';
    if (s < 86400) return Math.round(s / 3600) + ' h ago';
    return Math.round(s / 86400) + ' d ago';
  }

  /* ---------- pieces ---------- */
  function chip(tone, text) { return '<span class="agx-chip" data-tone="' + tone + '"><span class="agx-dot" aria-hidden="true"></span>' + esc(text) + '</span>'; }
  function avatar(kind, letter) { return '<span class="agx-av" data-kind="' + kind + '" aria-hidden="true">' + esc(letter) + '</span>'; }
  function node(o) {
    return '<div class="agx-node" data-state="' + o.state + '">' + avatar(o.kind, o.letter) +
      '<span class="agx-tag">' + esc(o.tag) + '</span>' +
      '<b class="agx-name">' + esc(o.name) + '</b>' +
      '<span class="agx-desc">' + esc(o.desc) + '</span>' +
      (o.meta ? '<span class="agx-meta">' + esc(o.meta) + '</span>' : '') + '</div>';
  }
  function arrow(label, up) {
    return '<div class="agx-arrow"><span class="agx-arrow-label">' + esc(label) + '</span>' +
      '<svg viewBox="0 0 24 36" width="24" height="36" aria-hidden="true">' +
      (up ? '<line x1="12" y1="30" x2="12" y2="10"/><polyline points="6,15 12,5 18,15"/>' : '<line x1="12" y1="3" x2="12" y2="25"/><polyline points="6,19 12,29 18,19"/>') + '</svg></div>';
  }
  function stat(n, label) { return '<div class="agx-stat"><b>' + esc(n == null ? '-' : String(n)) + '</b><span>' + esc(label) + '</span></div>'; }

  /* ---------- the live run panel ---------- */
  function runPanel() {
    var run = D.latest && D.latest.run;
    var steps = (D.latest && D.latest.steps) || [];
    var mode = D.health ? (D.health.mode === 'live' ? 'Live · ' + (D.health.model || 'model') : 'Built-in answers') : '...';
    var running = (D.status && (D.status.agents || []).some(function (a) { return a.state === 'running'; })) || (run && run.status === 'running') || ui.running;
    var statusChip = !run ? chip('idle', t('agx.noRuns', 'No runs yet')) : running ? chip('run', t('agx.running', 'Running')) :
      chip(run.status === 'done' ? 'done' : 'warn', (run.status === 'done' ? t('agx.finished', 'Finished') : run.status) + ' · ' + dur(run.total_duration_ms));
    var runNo = D.runs ? D.runs.length : 0;

    var head = '<div class="agx-runhead"><div class="agx-runtitle"><h2>' + esc(t('agx.liveRun', 'Live run')) + ' <span class="agx-runno">#' + runNo + '</span></h2>' + statusChip + chip(D.health && D.health.mode === 'live' ? 'done' : 'idle', mode) + '</div>' +
      '<div class="agx-actions"><button type="button" class="agx-btn" data-primary="true" id="agx-run"' + (running ? ' disabled' : '') + '>' +
      '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polygon points="7,4 20,12 7,20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' +
      esc(running ? t('agx.runningShort', 'Running...') : t('agx.runNow', 'Run now')) + '</button>' +
      '<button type="button" class="agx-btn" id="agx-settings"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="16" cy="7" r="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="10" cy="17" r="2" fill="none" stroke="currentColor" stroke-width="2"/></svg>' +
      esc(t('agx.settings', 'Agent settings')) + '</button>' + autoNote() + '</div></div>';

    var sub = '<p class="agx-sub">' + esc(run ? t('agx.runOn', 'Run on') + ' ' + mode + ' · ' + clock(run.started_at) : t('agx.firstRun', 'Press Run now to start your first search.')) + '</p>';
    var request = run ? '<p class="agx-request"><span>' + esc(t('agx.request', 'Request')) + '</span>' + esc(KIND[run.kind] || run.kind) + (steps[0] && steps[0].input_summary ? ' · ' + esc(steps[0].input_summary) : '') + '</p>' : '';

    var tell = '<form class="agx-tell" id="agx-tell"><input id="agx-tell-in" autocomplete="off" placeholder="' + esc(t('agx.tellPh', 'Tell your agent... "find grants for a second food truck"')) + '" aria-label="' + esc(t('agx.tellLabel', 'Tell your agent')) + '">' +
      '<button type="submit" class="agx-send"' + (ui.tellBusy ? ' disabled' : '') + '><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M3 11l18-8-8 18-2-8z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' +
      esc(ui.tellBusy ? t('agx.sending', 'Sending...') : t('agx.send', 'Send to your agent')) + '</button></form>' +
      '<div class="agx-try"><span>' + esc(t('agx.try', 'Try')) + '</span>' +
      ['Find grants for me', 'How much would a loan cost me?', 'My deadlines'].map(function (q) { return '<button type="button" class="agx-trychip" data-try="' + esc(q) + '">' + esc(q) + '</button>'; }).join('') + '</div>' +
      (ui.tellReply ? '<div class="agx-reply" role="status">' + ui.tellReply + '</div>' : '');

    var matches = (MF.wire && MF.wire.serverMatches) || null;
    var working = D.status ? (D.status.agents || []).filter(function (a) { return a.state === 'running'; }).length : 0;
    var done = steps.filter(function (s) { return s.status === 'done'; }).length;
    var stats = '<div class="agx-stats">' +
      stat(working, t('agx.working', 'agents working')) +
      stat(done, t('agx.done', 'agents done')) +
      stat(D.programsTotal, t('agx.checked', 'programs checked')) +
      stat(matches ? matches.length : null, t('agx.found', 'found for you')) +
      stat(matches ? matches.filter(function (m) { return m.status === 'qualifies'; }).length : null, t('agx.kept', 'you qualify')) +
      stat(D.alerts ? D.alerts.length : null, t('agx.alerts', 'alerts')) + '</div>';

    var p = (MF.state && MF.state.profile) || null;
    var goalText = p ? ('Find funding ' + (p.businessName ? esc(p.businessName) : 'your business') + ' qualifies for' + (p.amountNeeded ? ': ' + esc(MF.money ? MF.money(p.amountNeeded) : MF.kes ? MF.kes(p.amountNeeded) : '$' + Number(p.amountNeeded).toLocaleString('en-US')) : '') + (p.purpose ? ' for: ' + esc(String(p.purpose)) : '') + '.') : esc(t('agx.noGoal', 'Set up your profile so your agents know what to look for.'));
    var goal = '<div class="agx-goal"><span>' + esc(t('agx.goal', 'Goal')) + '</span><p>' + goalText + '</p></div>';

    return '<section class="agx-panel" aria-labelledby="agx-run-title"><span id="agx-run-title" class="sr-only">Live run</span>' + head + sub + request + tell + stats + goal + map(run, steps) + '</section>';
  }

  function autoNote() {
    var s = D.schedules;
    if (!s) return '';
    if (s.paused) return '<span class="agx-autonote">' + esc(t('agx.autoOff', 'Automode is off')) + '</span>';
    var r = s.jobs && s.jobs.rematch;
    return '<span class="agx-autonote">' + esc(t('agx.autoOn', 'Automode on')) + (r && r.enabled ? ' · ' + esc(every(r.every_minutes)) : '') + '</span>';
  }
  function every(m) { return m >= 1440 ? (m === 1440 ? 'every day' : 'every ' + Math.round(m / 1440) + ' days') : m >= 60 ? (m === 60 ? 'every hour' : 'every ' + Math.round(m / 60) + ' hours') : 'every ' + m + ' min'; }

  /* ---------- the agent map ---------- */
  function map(run, steps) {
    var byAgent = {};
    steps.forEach(function (s) { (byAgent[s.agent_name] = byAgent[s.agent_name] || []).push(s); });
    var ran = Object.keys(byAgent);
    var statusOf = {};
    ((D.status && D.status.agents) || []).forEach(function (a) { statusOf[a.agent] = a; });

    var organizer = node({
      kind: 'master', letter: 'O', tag: 'Organizer', name: 'Organizer',
      state: run ? (run.status === 'running' ? 'run' : 'done') : 'idle',
      desc: run ? 'Sent ' + steps.length + ' task' + (steps.length === 1 ? '' : 's') + ' to ' + ran.length + ' helper' + (ran.length === 1 ? '' : 's') + ': ' + (KIND[run.kind] || run.kind).toLowerCase() + '.' : 'Plans the work and decides which helper runs next.',
      meta: run ? dur(run.total_duration_ms) : ''
    });

    function helperNode(a) {
      var mine = byAgent[a];
      var st = statusOf[a];
      var state = mine ? (mine.some(function (s) { return s.status === 'running'; }) ? 'run' : mine.some(function (s) { return s.status === 'failed' || s.status === 'needs_review'; }) ? 'warn' : 'done') : (st && st.state === 'running' ? 'run' : BUILT[a] ? 'idle' : 'later');
      var desc = mine ? mine[mine.length - 1].output_summary : (BUILT[a] ? JOB[a] : 'Coming in a later version');
      var meta = mine ? dur(mine.reduce(function (n, s) { return n + s.duration_ms; }, 0)) + (mine.reduce(function (n, s) { return n + (s.tokens_used || 0); }, 0) ? ' · ' + mine.reduce(function (n, s) { return n + (s.tokens_used || 0); }, 0) + ' tokens' : '') :
        (st && st.runs_total ? st.runs_total + ' runs · last ' + ago(st.last_run_at) : '');
      if (a === 'deadline' && !mine) { desc = 'Warns you before deadlines (autorun)'; var dj = D.schedules && D.schedules.jobs && D.schedules.jobs.deadline_check; meta = dj ? 'last ' + ago(dj.last_run_at) : ''; }
      if (a === 'scout' && !mine) { desc = 'Refreshes the program list (autorun)'; var sj = D.schedules && D.schedules.jobs && D.schedules.jobs.program_refresh; meta = sj ? 'last ' + ago(sj.last_run_at) : ''; }
      return node({ kind: LEVEL[a] === 'check' ? 'check' : 'helper', letter: NAME[a].charAt(0), tag: ROLE[a], name: NAME[a], state: state, desc: desc, meta: meta });
    }

    var helpers = ['profile', 'matching', 'terms', 'scout', 'deadline', 'application', 'records'];
    var checks = ['trust'];
    var helpersDone = helpers.filter(function (a) { return byAgent[a]; }).length;
    var checksDone = checks.filter(function (a) { return byAgent[a]; }).length;
    var lastOut = steps.length ? steps[steps.length - 1].output_summary : '';

    var level = function (name, count, body, cls) {
      return '<div class="agx-level ' + (cls || '') + '"><h3>' + esc(name) + ' <span>' + esc(count) + '</span></h3>' + body + '</div>';
    };

    return '<div class="agx-map">' +
      level(t('agx.lvOrganizer', 'Organizer'), run ? '1 done' : 'idle', '<div class="agx-row agx-row-1">' + organizer + '</div>') +
      arrow((steps.length || 0) + ' tasks') +
      level(t('agx.lvHelpers', 'Helpers'), helpersDone + ' ran this time', '<div class="agx-cols">' +
        '<div class="agx-col"><span class="agx-col-label">' + esc(t('agx.colOwner', 'For you')) + '</span>' + ['profile', 'matching', 'terms'].map(helperNode).join('') + '</div>' +
        '<div class="agx-col"><span class="agx-col-label">' + esc(t('agx.colWatch', 'Keeping watch')) + '</span>' + ['scout', 'deadline'].map(helperNode).join('') + '</div>' +
        '<div class="agx-col"><span class="agx-col-label">' + esc(t('agx.colLater', 'Later')) + '</span>' + ['application', 'records'].map(helperNode).join('') + '</div>' +
        '</div>') +
      arrow(steps.length ? (helpersDone + checksDone) + ' brought back' : 'nothing yet', true) +
      level(t('agx.lvCheck', 'Checks'), checksDone + ' done', '<div class="agx-row agx-row-1">' + checks.map(helperNode).join('') + '</div>') +
      arrow(lastOut ? 'to you' : '') +
      level(t('agx.lvYou', 'Your results'), run ? '1 ready' : '', '<div class="agx-row agx-row-1">' + node({
        kind: 'present', letter: 'Y', tag: 'Results', name: t('agx.toYou', 'Ready for you'),
        state: run ? 'done' : 'idle', desc: lastOut || t('agx.nothingYet', 'Results show here after a run.'),
        meta: run && run.kind === 'owner_match' ? t('agx.openMatches', 'See them on Find') : ''
      }) + '</div>') +
      '</div>';
  }

  /* ---------- run history ---------- */
  function history() {
    var runs = D.runs || [];
    var rows = runs.slice(0, 12).map(function (r, i) {
      var open = !!D.open[r.run_id];
      var det = D.details[r.run_id];
      var stepsHtml = open ? (det ? '<table class="agx-steps"><thead><tr><th>Helper</th><th>What it did</th><th>Time</th><th>Status</th></tr></thead><tbody>' +
        det.steps.map(function (s) { return '<tr><td><b>' + esc(NAME[s.agent_name] || s.agent_name) + '</b><div class="agx-dim">' + esc(s.input_summary) + '</div></td><td>' + esc(s.output_summary) + '</td><td>' + esc(dur(s.duration_ms)) + (s.tokens_used ? '<div class="agx-dim">' + s.tokens_used + ' tokens</div>' : '') + '</td><td>' + chip(s.status === 'done' ? 'done' : 'warn', s.status) + '</td></tr>'; }).join('') +
        '</tbody></table>' : '<p class="agx-dim">' + esc(t('loading', 'Loading')) + '...</p>') : '';
      return '<li class="agx-hrow" data-open="' + open + '"><button type="button" class="agx-hbtn" data-run="' + esc(r.run_id) + '" aria-expanded="' + open + '">' +
        '<span class="agx-hno">#' + (runs.length - i) + '</span><span class="agx-hkind">' + esc(KIND[r.kind] || r.kind) + '<span class="agx-dim">' + esc((r.path || []).map(function (a) { return NAME[a] || a; }).join(' > ')) + '</span></span>' +
        '<span class="agx-htime">' + esc(clock(r.started_at)) + '</span><span class="agx-hdur">' + esc(dur(r.total_duration_ms)) + '</span>' + chip(r.status === 'done' ? 'done' : r.status === 'running' ? 'run' : 'warn', r.status) + '</button>' + stepsHtml + '</li>';
    }).join('');
    return '<section class="agx-panel agx-history" aria-labelledby="agx-h-title"><h2 id="agx-h-title">' + esc(t('agx.history', 'Run history')) + '</h2>' +
      '<p class="agx-sub">' + esc(t('agx.historySub', 'Every run your agents made, newest first. Open one to see what each helper did.')) + '</p>' +
      (rows ? '<ol class="agx-hlist">' + rows + '</ol>' : '<p class="agx-dim">' + esc(t('agx.noHistory', 'No runs yet.')) + '</p>') + '</section>';
  }

  /* ---------- settings window ---------- */
  var JOBS = [['program_refresh', 'Look for new and changed programs'], ['rematch', 'Check my matches again'], ['deadline_check', 'Warn me before deadlines']];
  var EVERY = [15, 30, 60, 360, 1440];
  var TYPES = [['grant', 'Grants'], ['microloan', 'Small loans'], ['crowdfunded_loan', 'Crowdfunded loans'], ['competition', 'Prize competitions']];
  var DAYS = [30, 14, 7, 3, 2, 1];

  function draftFrom(s) {
    s = s || { paused: false, watch_programs: true, reminder_days: [14, 7, 2], search_types: [], include_likely: true, jobs: {} };
    var d = { paused: !!s.paused, watch_programs: s.watch_programs !== false, reminder_days: (s.reminder_days || []).slice(), search_types: (s.search_types || []).slice(), include_likely: s.include_likely !== false, jobs: {} };
    JOBS.forEach(function (j) { var x = (s.jobs || {})[j[0]] || {}; d.jobs[j[0]] = { enabled: x.enabled !== false, every_minutes: x.every_minutes || 60 }; });
    return d;
  }
  function toggle(id, on, label) { return '<label class="agx-switch"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + '><span class="agx-track" aria-hidden="true"></span><span class="sr-only">' + esc(label) + '</span></label>'; }
  function box(attr, on, label) { return '<label class="agx-box"><input type="checkbox" ' + attr + (on ? ' checked' : '') + '><span>' + esc(label) + '</span></label>'; }

  function settingsModal() {
    if (!ui.settings) return '';
    var d = ui.draft;
    var s = D.schedules || {};
    var allTypes = !d.search_types.length;
    var jobs = JOBS.map(function (j) {
      var x = d.jobs[j[0]], live = (s.jobs || {})[j[0]] || {};
      return '<div class="agx-jobrow"><div class="agx-jobtext"><b>' + esc(j[1]) + '</b><span>' + esc(t('agx.lastRun', 'Last run')) + ': ' + esc(ago(live.last_run_at)) + (live.last_summary ? ' · ' + esc(live.last_summary) : '') + '</span></div>' +
        '<select data-job-every="' + j[0] + '" aria-label="How often: ' + esc(j[1]) + '"' + (x.enabled ? '' : ' disabled') + '>' + EVERY.map(function (m) { return '<option value="' + m + '"' + (x.every_minutes === m ? ' selected' : '') + '>' + esc(every(m).replace(/^e/, 'E')) + '</option>'; }).join('') + '</select>' +
        toggle('agx-job-' + j[0], x.enabled, j[1]) + '</div>';
    }).join('');
    return '<div class="agx-backdrop" id="agx-backdrop"><div class="agx-modal" role="dialog" aria-modal="true" aria-labelledby="agx-modal-title">' +
      '<header><h2 id="agx-modal-title">' + esc(t('agx.settings', 'Agent settings')) + '</h2><button type="button" class="agx-x" id="agx-close" aria-label="Close">&times;</button></header>' +
      '<div class="agx-mbody">' +
      '<section><h3>' + esc(t('agx.sRun', 'Run')) + '</h3><p>' + esc(t('agx.sRunText', 'Save these settings and run a search for you now. Your profile is checked against every program again.')) + '</p>' +
      '<button type="button" class="agx-mbtn" data-primary="true" id="agx-save-run"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polygon points="7,4 20,12 7,20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>' + esc(t('agx.saveRun', 'Save and run a search')) + '</button></section>' +
      modelSection(d) +
      '<section><div class="agx-shead"><h3>' + esc(t('agx.sAuto', 'Automode')) + '</h3>' + toggle('agx-auto', !d.paused, 'Automode') + '</div>' +
      '<p>' + esc(t('agx.sAutoText', 'Your agents check on their own at these times while MicroFind is open: new programs, your matches, and deadlines. Turn it off to pause every automatic run.')) + '</p>' +
      '<div class="agx-jobs" data-off="' + d.paused + '">' + jobs + '</div></section>' +
      '<section><h3>' + esc(t('agx.sFor', 'Search for')) + '</h3><p>' + esc(allTypes ? t('agx.sForAll', 'Nothing ticked, so your agents look for every kind: grants, small loans, crowdfunded loans and prize competitions.') : t('agx.sForSome', 'Your agents only look for the kinds ticked below.')) + '</p>' +
      '<div class="agx-grid">' + box('data-type-all', allTypes, 'All') + TYPES.map(function (x) { return box('data-type="' + x[0] + '"', d.search_types.indexOf(x[0]) >= 0, x[1]); }).join('') + '</div></section>' +
      '<section><div class="agx-shead"><h3>' + esc(t('agx.sLikely', 'Programs you may qualify for')) + '</h3>' + toggle('agx-likely', d.include_likely, 'Show programs you may qualify for') + '</div>' +
      '<p>' + esc(t('agx.sLikelyText', 'Some programs need a fact your profile does not have yet. Turn this off to see only programs every rule says you qualify for. Fake or suspicious programs are never shown.')) + '</p></section>' +
      '<section><h3>' + esc(t('agx.sRemind', 'Deadline reminders')) + '</h3><p>' + esc(t('agx.sRemindText', 'How many days before a deadline your agent warns you.')) + '</p>' +
      '<div class="agx-grid agx-grid-days">' + DAYS.map(function (n) { return box('data-day="' + n + '"', d.reminder_days.indexOf(n) >= 0, n + (n === 1 ? ' day' : ' days')); }).join('') + '</div></section>' +
      '<section><div class="agx-shead"><h3>' + esc(t('agx.sWatch', 'Update automatically')) + '</h3>' + toggle('agx-watch', d.watch_programs, 'Update automatically') + '</div>' +
      '<p>' + esc(t('agx.sWatchText', 'When the program list changes, your agents re-check your matches right away and tell you about new ones.')) + '</p></section>' +
      '</div><footer><span class="agx-msaved" id="agx-msaved" role="status"></span><button type="button" class="agx-mbtn" id="agx-cancel">' + esc(t('close', 'Close')) + '</button><button type="button" class="agx-mbtn" data-primary="true" id="agx-save">' + esc(t('save', 'Save')) + '</button></footer>' +
      '</div></div>';
  }

  /* AI model every agent uses (GET/POST /api/model on the agent server). */
  function modelSection(d) {
    var m = D.model;
    var body;
    if (!m) body = '<p class="agx-dim">' + esc(t('loading', 'Loading')) + '...</p>';
    else if (!m.models || !m.models.length) body = '<p>' + esc(t('agx.sModelNone', 'In use: ')) + '<b>' + esc(m.model || '-') + '</b>. ' + esc(t('agx.sModelNoList', 'The list of models could not be loaded, so it can only be changed in the .env file.')) + '</p>';
    else {
      var opts = '<option value=""' + (!d.model ? ' selected' : '') + '>' + esc(t('agx.sModelDefault', 'Default')) + (m.default_model ? ' (' + esc(m.default_model) + ')' : '') + '</option>' +
        m.models.map(function (x) { return '<option value="' + esc(x) + '"' + (d.model === x ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('');
      body = '<div class="agx-modelrow"><select id="agx-model" aria-label="AI model">' + opts + '</select>' +
        (m.provider === 'qoder' ? '<span class="agx-dim">' + esc(t('agx.sModelVia', 'Runs through Qoder CLI')) + '</span>' : '') + '</div>';
    }
    return '<section><h3>' + esc(t('agx.sModel', 'AI model')) + '</h3><p>' + esc(t('agx.sModelText', 'The model every agent uses. Flash and Fast models answer sooner; Max models follow the rules more closely. Rules and loan math stay in code on every model.')) + '</p>' + body + '</section>';
  }
  function loadModel() {
    return api('/api/model').then(function (m) {
      D.model = m;
      if (ui.draft && ui.draft.model === undefined) ui.draft.model = m.chosen || '';
      if (ui.settings) MF.render();
    }, function () {});
  }

  function saveSettings() {
    var d = ui.draft;
    var modelCall = D.model && d.model !== undefined && (d.model || null) !== (D.model.chosen || null)
      ? MF.api.post('/api/model', { model: d.model || null }, 30000).then(function (m) { D.model = m; })
      : Promise.resolve();
    var calls = [modelCall, MF.api.post('/api/schedules', { paused: d.paused, watch_programs: d.watch_programs, reminder_days: d.reminder_days, search_types: d.search_types, include_likely: d.include_likely })];
    JOBS.forEach(function (j) { calls.push(MF.api.post('/api/schedules/' + j[0], d.jobs[j[0]])); });
    return Promise.all(calls).then(function (r) { D.schedules = r[r.length - 1] || D.schedules; return true; });
  }

  /* ---------- actions ---------- */
  function runNow() {
    if (!online()) return Promise.resolve();
    ui.running = true; MF.render();
    var p = MF.wire && MF.wire.refreshMatches ? MF.wire.refreshMatches(true) : MF.api.post('/api/schedules/rematch/run', {}, 60000);
    return Promise.resolve(p).catch(function () {}).then(function () { ui.running = false; D.dirty = true; load(true); });
  }

  function tell(text) {
    if (!text || ui.tellBusy || !MF.wire || !MF.wire.chat) return;
    ui.tellBusy = true; ui.tellReply = '<span class="agx-dim">' + esc(t('agx.thinking', 'Your agent is working on it')) + '...</span>'; MF.render();
    MF.wire.chat([{ from: 'me', text: text }]).then(function (r) {
      ui.tellBusy = false;
      ui.tellReply = r && r.reply ? '<p>' + esc(r.reply).replace(/\n/g, '<br>') + '</p>' + (MF.wire.actionsHtml ? MF.wire.actionsHtml(r.actions) : '') : '<p>' + esc(t('agx.tellOffline', 'Your agent could not be reached. Try again in a moment.')) + '</p>';
      D.dirty = true; load(true); MF.render();
    }, function () { ui.tellBusy = false; ui.tellReply = null; MF.render(); });
  }

  /* ---------- page ---------- */
  function offline() {
    return '<section class="agx-panel agx-connect"><h2>' + esc(t('agx.offTitle', 'The agent server is not running')) + '</h2>' +
      '<p>' + esc(t('agx.offText', 'Your agents run in MicroFind’s agent server on this computer. It starts when MicroFind opens; if it does not, quit and open MicroFind again. Your matches still work on this computer meanwhile.')) + '</p>' +
      '<a class="agx-btn" data-primary="true" href="#/status">' + esc(t('agx.checkStatus', 'Check system status')) + '</a></section>';
  }

  MF.page('/agents', {
    title: 'Agent system', nav: true, auth: true,
    render: function () {
      var body = !online() ? offline() : (D.runs === null ? '<section class="agx-panel"><p class="agx-sub">' + esc(t('loading', 'Loading')) + '...</p></section>' : runPanel() + history());
      return '<div class="agx" data-agents-v2="1"><header class="agx-hero"><h1>' + esc(t('agx.title', 'Your agents')) + '</h1>' +
        '<p>' + esc(t('agx.subtitle', 'Every agent of the latest run, what it did and how long it took, and a report of each past run.')) + '</p></header>' + body + settingsModal() + '</div>';
    },
    mount: function (root) {
      hookEvents();
      load(false);
      var q = function (s) { return root.querySelector(s); };
      var run = q('#agx-run'); if (run) run.onclick = runNow;
      var st = q('#agx-settings'); if (st) st.onclick = function () { ui.draft = draftFrom(D.schedules); ui.draft.model = D.model ? (D.model.chosen || '') : undefined; ui.settings = true; MF.render(); loadModel(); };
      var form = q('#agx-tell');
      if (form) form.onsubmit = function (e) { e.preventDefault(); var i = q('#agx-tell-in'); tell(i && i.value.trim()); };
      root.querySelectorAll('[data-try]').forEach(function (b) { b.onclick = function () { tell(b.getAttribute('data-try')); }; });
      root.querySelectorAll('[data-run]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-run');
          D.open[id] = !D.open[id];
          if (D.open[id] && !D.details[id]) api('/api/runs/' + encodeURIComponent(id)).then(function (x) { D.details[id] = x; MF.render(); }).catch(function () {});
          MF.render();
        };
      });

      if (!ui.settings) return;
      var d = ui.draft;
      var close = function () { ui.settings = false; MF.render(); };
      var bd = q('#agx-backdrop');
      if (bd) bd.onclick = function (e) { if (e.target === bd) close(); };
      q('#agx-close').onclick = close; q('#agx-cancel').onclick = close;
      root.onkeydown = function (e) { if (e.key === 'Escape' && ui.settings) close(); };
      var first = q('#agx-modal-title'); if (first && !root.querySelector('.agx-modal :focus')) { var c = q('#agx-close'); if (c) c.focus(); }
      var rerender = function () { MF.render(); };
      q('#agx-auto').onchange = function (e) { d.paused = !e.target.checked; rerender(); };
      q('#agx-likely').onchange = function (e) { d.include_likely = e.target.checked; };
      var ms = q('#agx-model'); if (ms) ms.onchange = function (e) { d.model = e.target.value; };
      q('#agx-watch').onchange = function (e) { d.watch_programs = e.target.checked; };
      JOBS.forEach(function (j) {
        q('#agx-job-' + j[0]).onchange = function (e) { d.jobs[j[0]].enabled = e.target.checked; rerender(); };
        q('[data-job-every="' + j[0] + '"]').onchange = function (e) { d.jobs[j[0]].every_minutes = Number(e.target.value); };
      });
      q('[data-type-all]').onchange = function () { d.search_types = []; rerender(); };
      root.querySelectorAll('[data-type]').forEach(function (b) {
        b.onchange = function () { var k = b.getAttribute('data-type'); d.search_types = b.checked ? d.search_types.concat([k]) : d.search_types.filter(function (x) { return x !== k; }); if (d.search_types.length === TYPES.length) d.search_types = []; rerender(); };
      });
      root.querySelectorAll('[data-day]').forEach(function (b) {
        b.onchange = function () { var n = Number(b.getAttribute('data-day')); d.reminder_days = b.checked ? d.reminder_days.concat([n]) : d.reminder_days.filter(function (x) { return x !== n; }); };
      });
      var note = q('#agx-msaved');
      q('#agx-save').onclick = function () { note.textContent = t('agx.saving', 'Saving...'); saveSettings().then(function () { ui.settings = false; MF.toast && MF.toast(t('saved', 'Saved')); MF.render(); }, function () { note.textContent = t('agx.saveFail', 'Not saved: the agent server did not answer.'); }); };
      q('#agx-save-run').onclick = function () { note.textContent = t('agx.saving', 'Saving...'); saveSettings().then(function () { ui.settings = false; MF.render(); return runNow(); }, function () { note.textContent = t('agx.saveFail', 'Not saved: the agent server did not answer.'); }); };
    }
  });
})();
