/* Wiring between MicroFind pages and the agent server (via MF.api in api.js).
   Loaded after every page file. Works without page edits where it can:
   - live events (SSE): refresh the agent board, matches, reminders, notifications
   - server matches: MF.match prefers the latest server result for the current profile
   - alerts: copied into MF.state.notifications and reminders
   - owner sync: profile + memory notes saved on the server so autoruns watch for them
   And gives pages small async helpers: MF.wire.chat, .scam, .fineprint, .confirm, .autorunPanel. */
(function () {
  if (!window.MF || !MF.api) return;
  var W = MF.wire = { serverMatches: null, matchKey: null, es: null, lastEventAt: null, schedules: null };
  var localMatch = MF.match;

  function profileKey(p) { try { return JSON.stringify(MF.api.toServerProfile(p)); } catch (e) { return ''; } }
  function onRoute(prefixes) { var h = (location.hash || '').replace(/^#/, ''); return prefixes.some(function (p) { return h === p || h.indexOf(p + '/') === 0 || h.indexOf(p + '?') === 0; }); }
  function rerenderIf(prefixes) { if (onRoute(prefixes) && MF.render) MF.render(); }
  function ownerId() { return (MF.state && MF.state.serverOwnerId) || null; }

  /* ---------- Matches: prefer the server's result for this exact profile ---------- */
  MF.match = function (profile) {
    var local = localMatch ? localMatch(profile) : [];
    if (W.serverMatches && W.matchKey === profileKey(profile)) {
      var conv = W.serverMatches.map(MF.api.toLocalMatch).filter(Boolean).filter(function (m) { return !MF.breaksLimit || !MF.breaksLimit(m); });
      if (conv.length || !local.length) {
        // Server results first, then anything matched on this device the server has not loaded yet.
        var seen = {}; conv.forEach(function (m) { seen[m.program.id] = 1; });
        return conv.concat(local.filter(function (m) { return m && m.program && !seen[m.program.id] && m.program.status === 'open' && m.program.trust === 'verified'; }));
      }
    }
    return local;
  };
  function storeMatches(r, profile) {
    if (!r || !Array.isArray(r.matches)) return;
    if (r.source !== 'agent server') return;
    W.serverMatches = r.matches; W.matchKey = profileKey(profile);
    W.termsReports = r.terms || [];
  }
  // Guarded: one request at a time, at most once every 30s unless forced, so a
  // server event can never trigger a request loop.
  var matchInFlight = false, lastMatchAt = 0;
  W.refreshMatches = function (force) {
    var p = MF.state && MF.state.profile;
    if (!p || !MF.api.online || matchInFlight) return Promise.resolve(null);
    if (!force && Date.now() - lastMatchAt < 30000) return Promise.resolve(null);
    matchInFlight = true; lastMatchAt = Date.now();
    return MF.api.match(p).then(function (r) { matchInFlight = false; storeMatches(r, p); rerenderIf(['/matches', '/home', '/results', '/compare', '/afford']); return r; },
      function () { matchInFlight = false; return null; });
  };

  /* ---------- Owner sync (profile + memory) so autoruns keep watch ---------- */
  var lastSynced = '';
  W.syncOwner = function () {
    var p = MF.state && MF.state.profile;
    if (!p || !MF.api.online || !(MF.state.profileConfirmed || MF.state.skippedSetup)) return Promise.resolve(null);
    var body = { profile: MF.api.toServerProfile(p), memory: MF.api.memoryPayload ? MF.api.memoryPayload() : undefined };
    var key = JSON.stringify(body);
    if (key === lastSynced) return Promise.resolve(null);
    return MF.api.post('/api/owners', body).then(function (r) {
      lastSynced = key;
      if (r && r.owner_id && MF.state.serverOwnerId !== r.owner_id) { MF.state.serverOwnerId = r.owner_id; MF.save && MF.save(); }
      return r;
    }).catch(function () { return null; });
  };

  /* ---------- Alerts -> notifications + reminders ---------- */
  W.pullAlerts = function () {
    var id = ownerId();
    if (!id || !MF.api.online) return Promise.resolve([]);
    return MF.api.get('/api/alerts?owner_id=' + encodeURIComponent(id)).then(function (r) {
      (r.alerts || []).forEach(addAlert);
      return r.alerts || [];
    }).catch(function () { return []; });
  };
  function addAlert(a) {
    if (!a || !a.id) return;
    MF.state.notifications = MF.state.notifications || [];
    if (MF.state.notifications.some(function (n) { return n.id === a.id; })) return;
    var link = a.type === 'new_match' ? '/matches' : a.type === 'deadline' ? '/reminders' : '/papers';
    MF.state.notifications.unshift({ id: a.id, title: a.type === 'new_match' ? 'New program for you' : a.type === 'deadline' ? 'Deadline coming up' : 'Something is missing', text: a.message, date: a.sent_at || a.due_date, read: false, link: link, source: 'agent server' });
    if (a.type === 'deadline' && a.due_date) {
      MF.state.reminders = MF.state.reminders || [];
      if (!MF.state.reminders.some(function (x) { return x.id === a.id; })) MF.state.reminders.push({ id: a.id, title: a.message, date: String(a.due_date).slice(0, 10), kind: 'deadline', source: 'agent server' });
    }
    MF.save && MF.save();
  }

  /* ---------- Live events (Server-Sent Events) ---------- */
  W.connectEvents = function () {
    if (W.es || !MF.api.online || typeof EventSource === 'undefined') return;
    try {
      var es = W.es = new EventSource(MF.api.base + '/api/events');
      var touch = function () { W.lastEventAt = new Date().toISOString(); };
      es.addEventListener('run_started', function () { touch(); rerenderIf(['/agents', '/admin']); });
      es.addEventListener('run_finished', function () { touch(); rerenderIf(['/agents', '/admin', '/notifications']); });
      es.addEventListener('alert', function (e) { touch(); try { addAlert(JSON.parse(e.data).alert); } catch (x) {} if (MF.render) MF.render(); });
      es.addEventListener('matches_updated', function (e) { touch(); var d = {}; try { d = JSON.parse(e.data); } catch (x) {} var fromAutorun = d.reason !== 'owner confirmed' && d.reason !== 'app request'; if ((fromAutorun || (d.new_program_ids || []).length) && (!ownerId() || d.owner_id === ownerId())) W.refreshMatches(); });
      es.addEventListener('programs_updated', function () { touch(); W.refreshMatches(); });
      es.addEventListener('schedules_updated', function (e) { touch(); try { W.schedules = JSON.parse(e.data).schedules || W.schedules; } catch (x) {} rerenderIf(['/agents']); });
      es.onerror = function () { try { es.close(); } catch (x) {} W.es = null; };
    } catch (e) { W.es = null; }
  };

  /* ---------- Page helpers (async, server first, device fallback) ---------- */

  // Chatbot: send the conversation; returns {reply, actions:[{label, route}], source}
  W.chat = function (messages) {
    return MF.api.agentChat(messages).then(function (r) {
      if (r && r.reply) return { reply: r.reply, actions: (r.actions || []).slice(0, 4), source: 'agent server', run_id: r.run_id };
      return null;
    });
  };
  W.actionsHtml = function (actions) {
    if (!actions || !actions.length) return '';
    return '<div class="actions chat-actions">' + actions.map(function (a) {
      return '<a class="btn ghost" href="#' + MF.esc(a.route) + '">' + MF.esc(a.label) + '</a>';
    }).join('') + '</div>';
  };
  W.scam = function (text) { return MF.api.scam(text); };
  W.fineprint = function (text, opts) { return MF.api.fineprint(text, opts); };
  W.profileChat = function (messages, profile) { return MF.api.profileChat(messages, profile); };
  W.terms = function (ids, profile, amount) { return MF.api.terms(ids, profile, amount); };

  // Human checkpoint passed: server runs Matching + Terms and saves the owner.
  W.confirm = function (profile) {
    return MF.api.confirmProfile(profile).then(function (r) {
      storeMatches(r, profile);
      if (r && r.profile && r.profile.owner_id) { MF.state.serverOwnerId = r.profile.owner_id; MF.save && MF.save(); }
      W.syncOwner();
      return r;
    });
  };

  /* ---------- Autorun controls (Agent system page) ---------- */
  var JOBS = [
    ['program_refresh', 'Look for new and changed programs'],
    ['rematch', 'Check my matches again'],
    ['deadline_check', 'Warn me before deadlines']
  ];
  var EVERY = [[15, 'Every 15 minutes'], [30, 'Every 30 minutes'], [60, 'Every hour'], [360, 'Every 6 hours'], [1440, 'Every day']];
  W.loadSchedules = function () {
    if (!MF.api.online) return Promise.resolve(null);
    return MF.api.get('/api/schedules').then(function (s) { W.schedules = s; return s; }).catch(function () { return null; });
  };
  W.autorunPanel = function () {
    var t = MF.t, s = W.schedules;
    var head = '<section class="section panel" id="autorun"><h2>' + MF.icon('bell') + ' ' + MF.esc(t('autorun_title', 'Automatic runs')) + '</h2>';
    if (!MF.api.online) return head + '<p class="sub">' + MF.esc(t('autorun_off', 'Automatic runs need the agent server. It starts with MicroFind; check System status.')) + '</p></section>';
    if (!s) return head + '<p class="sub">' + MF.esc(t('loading', 'Loading')) + '...</p></section>';
    var rows = JOBS.map(function (j) {
      var job = (s.jobs || {})[j[0]] || {};
      var opts = EVERY.map(function (e) { return '<option value="' + e[0] + '"' + (job.every_minutes === e[0] ? ' selected' : '') + '>' + MF.esc(t('every_' + e[0], e[1])) + '</option>'; }).join('');
      var last = job.last_run_at ? new Date(job.last_run_at).toLocaleString() : t('never', 'Not yet');
      var status = job.last_status === 'failed' ? '<span class="state s-wait">' + MF.esc(t('failed', 'Failed')) + '</span>' : job.last_status === 'done' ? '<span class="state s-done">' + MF.esc(t('done', 'Done')) + '</span>' : '';
      var running = (s.running || []).indexOf(j[0]) >= 0;
      return '<tr><td><b>' + MF.esc(t('job_' + j[0], j[1])) + '</b><div class="meta">' + MF.esc(t('last_run', 'Last run')) + ': ' + MF.esc(last) + ' ' + status + (job.last_summary ? '<br>' + MF.esc(job.last_summary) : '') + '</div></td>' +
        '<td><label class="meta"><input type="checkbox" data-job-on="' + j[0] + '"' + (job.enabled ? ' checked' : '') + '> ' + MF.esc(t('on', 'On')) + '</label></td>' +
        '<td><select data-job-every="' + j[0] + '" aria-label="How often">' + opts + '</select></td>' +
        '<td><button type="button" class="btn ghost" data-job-run="' + j[0] + '"' + (running ? ' disabled' : '') + '>' + MF.icon('arrow') + ' ' + MF.esc(running ? t('running', 'Running') : t('run_now', 'Run now')) + '</button></td></tr>';
    }).join('');
    return head + '<p class="sub">' + MF.esc(t('autorun_sub', 'Your agent keeps watch on its own. Choose what it checks and how often.')) + '</p>' +
      '<div class="actions"><label class="meta"><input type="checkbox" data-sched-paused' + (s.paused ? ' checked' : '') + '> ' + MF.esc(t('pause_all', 'Pause all automatic runs')) + '</label></div>' +
      '<table class="autorun-table"><tbody>' + rows + '</tbody></table></section>';
  };
  W.mountAutorun = function (root) {
    var box = root.querySelector('#autorun');
    if (!box) return;
    if (!W.schedules && MF.api.online) W.loadSchedules().then(function () { rerenderIf(['/agents']); });
    box.addEventListener('change', function (e) {
      var el = e.target, job;
      if ((job = el.getAttribute('data-job-on'))) MF.api.post('/api/schedules/' + job, { enabled: el.checked }).then(function (s) { W.schedules = s; MF.toast(MF.t('saved', 'Saved')); });
      else if ((job = el.getAttribute('data-job-every'))) MF.api.post('/api/schedules/' + job, { every_minutes: Number(el.value) }).then(function (s) { W.schedules = s; MF.toast(MF.t('saved', 'Saved')); });
      else if (el.hasAttribute('data-sched-paused')) MF.api.post('/api/schedules', { paused: el.checked }).then(function (s) { W.schedules = s; rerenderIf(['/agents']); });
    });
    box.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-job-run]');
      if (!b) return;
      var job = b.getAttribute('data-job-run');
      b.disabled = true; b.textContent = MF.t('running', 'Running') + '...';
      MF.api.post('/api/schedules/' + job + '/run', {}, 60000).then(function () { return W.loadSchedules(); })
        .then(function () { MF.toast(MF.t('run_done', 'Finished')); rerenderIf(['/agents']); })
        .catch(function () { MF.toast(MF.t('run_failed', 'That run did not finish. Try again.')); rerenderIf(['/agents']); });
    });
  };

  /* ---------- Profile tabs: Basic info | Notes | Graph (added after each render) ---------- */
  function addProfileTabs() {
    var h = (location.hash || '').replace(/^#/, '').split('?')[0];
    if (h !== '/profile') return;
    var main = document.getElementById('mf-main');
    if (!main || main.querySelector('.profile-tabs')) return;
    var t = MF.t;
    var nav = document.createElement('nav');
    nav.className = 'actions profile-tabs';
    nav.setAttribute('aria-label', 'Profile sections');
    nav.innerHTML = '<a class="btn" href="#/profile" aria-current="page">' + MF.icon('user') + ' ' + MF.esc(t('tab_basic', 'Basic info')) + '</a>' +
      '<a class="btn ghost" href="#/memory">' + MF.icon('doc') + ' ' + MF.esc(t('tab_notes', 'Notes')) + '</a>' +
      '<a class="btn ghost" href="#/memory-graph">' + MF.icon('chart') + ' ' + MF.esc(t('tab_graph', 'Graph')) + '</a>';
    main.insertBefore(nav, main.firstChild);
  }
  if (MF.render) { var origRender = MF.render; MF.render = function () { var r = origRender.apply(this, arguments); try { addProfileTabs(); } catch (e) {} return r; }; }
  window.addEventListener('hashchange', function () { setTimeout(addProfileTabs, 0); });

  /* ---------- Startup: when the server comes online, connect everything ---------- */
  function onlineTick() {
    if (!MF.api.online) return;
    W.connectEvents();
    W.syncOwner().then(W.pullAlerts);
    if (!W.serverMatches) W.refreshMatches();
    if (!W.schedules) W.loadSchedules();
  }
  var origCheck = MF.api.check;
  MF.api.check = function () { return origCheck().then(function (h) { onlineTick(); return h; }); };
  MF.api.check();
})();
