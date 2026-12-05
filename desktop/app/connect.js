/* connect.js: hooks MicroFind's screens to the agent server, on top of wire.js.
   wire.js already handles live events, owner sync, server matches, and alerts.
   This file only connects the screens without editing page files:
     - Chatbot (/chat): replies come from the personal agent on the server, with action buttons
     - Is this real? (/scam) and Fine print (/fineprint): checks run on the server agents
     - Agent system (/agents): adds the Autoruns panel and the latest server runs
     - Confirm checkpoint: when the owner confirms (or loads a sample owner), the server
       runs Matching + Terms and starts keeping watch
   It listens at the document level in the capture phase, so it runs before a page's own
   handler and survives page markup changes. When the server is offline, the page's own
   on-device behaviour runs unchanged. */
(function () {
  if (!window.MF || !MF.wire || !MF.api) return;
  var W = MF.wire;
  var esc = MF.esc;

  /* Live AI answers (Qwen through Qoder) take 5 to 60 seconds. api.js gives every request 8 s,
     then marks the server offline and falls back to on-device canned replies. Give the routes
     that call the model up to 90 s instead. */
  var AI_ROUTE = /^\/api\/(agent\/chat|profile\/chat|fineprint|scamcheck|programs\/[^/]+\/review)$/;
  var origPost = MF.api.post;
  MF.api.post = function (path, body, ms) {
    if (!ms && AI_ROUTE.test(String(path))) ms = 90000;
    return origPost.call(this, path, body, ms);
  };
  var t = function (k, en) { return MF.t ? MF.t(k, en) : en; };
  var passThrough = false;

  function route() { return (location.hash || '').replace(/^#/, '').split('?')[0]; }
  function root() { return document.getElementById('mf-main') || document.body; }
  function online() { return !!(MF.api && MF.api.online); }
  function serverNote(who) { return '<p class="meta">' + esc(t('connect.source', 'Source')) + ': ' + esc(who) + ' - ' + esc(t('connect.server', 'your agent on the agent server')) + '</p>'; }

  /* ---------- Chatbot ---------- */
  function chatInput() { return root().querySelector('#ch-in') || root().querySelector('textarea, input[type="text"], input:not([type])'); }
  function chatSendButton(el) {
    var b = el && el.closest ? el.closest('button') : null;
    if (!b || !root().contains(b)) return null;
    return b.id === 'ch-send' || /\bsend\b/i.test(b.textContent || '') ? b : null;
  }
  var chatBusy = false;
  function chatSend() {
    var inp = chatInput();
    var text = inp ? inp.value.trim() : '';
    if (!text || chatBusy) return;
    var name = (MF.state.user && MF.state.user.name) || '';
    var list = (MF.state.chat && MF.state.chat.length) ? MF.state.chat.filter(function (m) { return !m.pending; }) : [{ from: 'agent', text: 'Hello ' + esc(name) + '. I am your agent.' }];
    list.push({ from: 'me', text: text });
    var convo = list.slice();
    chatBusy = true;
    MF.set({ chat: list.concat([{ from: 'agent', pending: true, text: '<span class="meta">' + esc(t('connect.thinking', 'Your agent is checking')) + '...</span>' }]).slice(-50) });
    W.chat(convo).then(function (r) {
      chatBusy = false;
      var base = (MF.state.chat || []).filter(function (m) { return !m.pending; });
      if (r && r.reply) {
        base.push({ from: 'agent', source: 'agent server', text: esc(r.reply).replace(/\n/g, '<br>') + W.actionsHtml(r.actions) });
        MF.set({ chat: base.slice(-50) });
        if (MF.state.readAloud && MF.speak) MF.speak(r.reply);
        scrollChat();
        return;
      }
      // Server offline: put the message back and let the page's own on-device reply run.
      base.pop();
      MF.set({ chat: base });
      var i2 = chatInput(), b2 = root().querySelector('#ch-send');
      if (i2 && b2) { i2.value = text; passThrough = true; b2.click(); passThrough = false; }
    }, function () { chatBusy = false; MF.set({ chat: (MF.state.chat || []).filter(function (m) { return !m.pending; }) }); });
  }
  function scrollChat() { var l = root().querySelector('#ch-list, .chat'); if (l) l.scrollTop = l.scrollHeight; }

  /* ---------- Is this real? ---------- */
  var SCAM = {
    suspicious: ['r-red', 'x', 'Suspicious', 'Do not pay any fee and never share your PIN or password. Real grants do not charge to release money.'],
    unverified: ['r-yellow', 'warn', 'Not confirmed', 'Call the provider using a phone number from their official office, not from this message. Do not pay anything until you are sure.'],
    looks_ok: ['r-green', 'check', 'Looks OK', 'No warning signs found. Still confirm with the provider office before sharing documents.']
  };
  function scamCheck(btn) {
    var ta = root().querySelector('#scamtext') || root().querySelector('textarea');
    var out = root().querySelector('#out');
    if (!ta || !out) return false;
    var text = ta.value.trim();
    if (!text) return false; // let the page show its own "paste a message" hint
    out.innerHTML = '<p class="meta">' + esc(t('connect.checking', 'Your agent is checking')) + '...</p>';
    btn.disabled = true;
    W.scam(text).then(function (r) {
      btn.disabled = false;
      var m = SCAM[r.rating] || SCAM.unverified;
      var explanation = r.raw && r.raw.explanation ? r.raw.explanation : m[3];
      out.innerHTML = '<div class="result ' + m[0] + '" style="margin-top:0"><h2>' + MF.icon(m[1]) + ' ' + esc(t('connect.scam_' + r.rating, m[2])) + '</h2>' +
        '<p>' + esc(explanation) + '</p>' +
        ((r.reasons || []).length ? '<ul>' + r.reasons.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        '<div class="actions">' + (MF.speakBtn ? MF.speakBtn(m[2] + '. ' + explanation) : '') + '</div></div>' +
        serverNote(r.source === 'agent server' ? 'Checker' : 'Checker (this device)');
      MF.log && MF.log('Checked a message: ' + r.rating + ' (' + (r.source || 'device') + ')');
    }, function () { btn.disabled = false; out.innerHTML = ''; passThrough = true; btn.click(); passThrough = false; });
    return true;
  }

  /* ---------- Fine print ---------- */
  function finePrint(btn) {
    var ta = root().querySelector('#fptext') || root().querySelector('textarea');
    var out = root().querySelector('#out');
    if (!ta || !out) return false;
    var text = ta.value.trim();
    if (!text) return false;
    out.innerHTML = '<p class="meta">' + esc(t('connect.reading', 'Your agent is reading the offer')) + '...</p>';
    btn.disabled = true;
    var cur = (MF.state.profile && MF.state.profile.currency) || 'USD';
    W.fineprint(text, { currency: cur }).then(function (r) {
      btn.disabled = false;
      var qs = r.questions || [];
      out.innerHTML = '<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>' + esc(t('money.item', 'Item')) + '</th><th>' + esc(t('money.fact', 'Plain fact')) + '</th><th>' + esc(t('money.quote', 'The exact words')) + '</th></tr></thead><tbody>' +
        (r.lines || []).map(function (l) {
          var cls = l.trap ? 'r-red' : (!l.stated ? 'r-yellow' : '');
          return '<tr class="' + cls + '"><td>' + l.n + '</td><td><b>' + esc(String(l.item).replace(/_/g, ' ')) + '</b></td><td>' +
            (l.stated ? esc(l.fact) : '<span class="ns">' + MF.icon('warn') + ' ' + esc(t('money.notStated', 'Not stated')) + '</span>') +
            (l.trap ? '<div class="flag" style="margin-top:6px">' + MF.icon('x') + ' ' + esc(t('money.trap', 'Trap')) + ': ' + esc(String(l.trap).replace(/_/g, ' ')) + '</div>' : '') +
            '</td><td>' + (l.quote ? '<span class="quote" style="display:block;margin:0">"' + esc(l.quote) + '"</span>' : '-') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        serverNote(r.source === 'agent server' ? 'Cost helper' : 'Cost helper (this device)') +
        '<div class="r-blue" style="margin-top:24px"><h3>' + MF.icon('help') + ' ' + esc(t('money.ask', 'Ask before you sign')) + '</h3><ul>' +
        qs.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ul>' +
        '<div class="actions">' + (MF.speakBtn ? MF.speakBtn(qs.join('. ')) : '') + '</div></div>';
      MF.log && MF.log('Checked loan fine print (' + (r.source || 'device') + ')');
    }, function () { btn.disabled = false; out.innerHTML = ''; passThrough = true; btn.click(); passThrough = false; });
    return true;
  }

  /* ---------- Capture clicks and Enter before the page's own handlers ---------- */
  function checkButton(el) {
    var b = el && el.closest ? el.closest('button') : null;
    if (!b || !root().contains(b)) return null;
    return b.id === 'go' || /^\s*check\b/i.test((b.textContent || '').replace(/\s+/g, ' ').trim()) ? b : null;
  }
  document.addEventListener('click', function (e) {
    if (passThrough || !online()) return;
    var r = route();
    if (r === '/chat') {
      if (!chatSendButton(e.target)) return;
      e.preventDefault(); e.stopPropagation(); chatSend();
    } else if (r === '/scam' || r === '/real') {
      var b = checkButton(e.target);
      if (b && scamCheck(b)) { e.preventDefault(); e.stopPropagation(); }
    } else if (r === '/fineprint') {
      var b2 = checkButton(e.target);
      if (b2 && finePrint(b2)) { e.preventDefault(); e.stopPropagation(); }
    }
  }, true);
  document.addEventListener('keydown', function (e) {
    if (passThrough || !online() || e.key !== 'Enter' || route() !== '/chat') return;
    var inp = chatInput();
    if (!inp || e.target !== inp) return;
    e.preventDefault(); e.stopPropagation(); chatSend();
  }, true);

  /* ---------- Agent system page: Autoruns panel + latest server runs ---------- */
  var runsCache = null, runsAt = 0;
  function loadRuns() {
    if (!online() || Date.now() - runsAt < 3000) return;
    runsAt = Date.now();
    MF.api.get('/api/runs').then(function (r) { runsCache = (r.runs || []).slice(0, 6); decorateAgents(); }).catch(function () {});
  }
  var KIND = { owner_match: 'Matching and costs', profile_chat: 'Profile interview', manual: 'Chat with your agent', fine_print: 'Fine print check', scam_check: 'Scam check', terms: 'Loan cost check', scheduled_scout: 'Program refresh' };
  function runsPanel() {
    if (!runsCache) return '';
    var rows = runsCache.map(function (r) {
      var when = r.started_at ? new Date(r.started_at).toLocaleTimeString() : '';
      var st = r.status === 'done' ? 's-done' : r.status === 'running' ? 's-run' : 's-wait';
      return '<tr><td>' + esc(when) + '</td><td><b>' + esc(KIND[r.kind] || r.kind) + '</b><div class="meta">' + esc((r.path || []).join(' > ')) + '</div></td><td><span class="state ' + st + '">' + esc(r.status) + '</span></td><td class="meta">' + esc(r.total_duration_ms + ' ms') + '</td></tr>';
    }).join('');
    return '<section class="section panel" id="server-runs"><h2>' + MF.icon('agents') + ' ' + esc(t('connect.runs', 'Latest runs on the agent server')) + '</h2>' +
      (rows ? '<table class="autorun-table"><tbody>' + rows + '</tbody></table>' : '<p class="sub">' + esc(t('connect.noRuns', 'No runs yet.')) + '</p>') + '</section>';
  }
  function decorateAgents() {
    if (route() !== '/agents') return;
    var main = root();
    if (!main || main === document.body) return;
    // The rebuilt Agent system page (pages/agents.js) has its own settings and history.
    if (main.querySelector('[data-agents-v2]')) return;
    var box = main.querySelector('#mf-connect-agents');
    // If the page already shows its own Autoruns panel, only add the runs list.
    var pageHasAutorun = !!Array.prototype.some.call(main.querySelectorAll('#autorun'), function (el) { return !box || !box.contains(el); });
    var html = (pageHasAutorun ? '' : W.autorunPanel()) + runsPanel();
    if (!box) { box = document.createElement('div'); box.id = 'mf-connect-agents'; main.appendChild(box); }
    box.innerHTML = html;
    if (!pageHasAutorun) W.mountAutorun(box);
  }

  /* ---------- Confirm checkpoint: let the server match and keep watch ---------- */
  var origSet = MF.set;
  var lastConfirmedKey = '';
  MF.set = function (patch) {
    var r = origSet.apply(this, arguments);
    try {
      if (patch && (patch.profileConfirmed === true || (patch.profile && MF.state.profileConfirmed)) && online() && MF.state.profile) {
        var key = JSON.stringify(MF.state.profile);
        if (key !== lastConfirmedKey) { lastConfirmedKey = key; W.confirm(MF.state.profile); }
      }
    } catch (e) { /* never block the app */ }
    return r;
  };

  /* ---------- After every render ---------- */
  var origRender = MF.render;
  MF.render = function () {
    var r = origRender.apply(this, arguments);
    try {
      var p = route();
      if (p === '/agents') { decorateAgents(); loadRuns(); }
      var pm = p.match(/^\/program\/([^/]+)$/);
      if (pm && !document.getElementById('mf-review-link')) {
        var main = root();
        var a = document.createElement('a');
        a.id = 'mf-review-link'; a.className = 'btn'; a.href = '#/review/' + encodeURIComponent(pm[1]);
        a.textContent = t('connect.review', 'Review terms with your agent');
        var box = document.createElement('div'); box.className = 'actions'; box.style.margin = '0 0 16px'; box.appendChild(a);
        var h1 = main.querySelector('h1');
        if (h1 && h1.parentNode) h1.parentNode.insertBefore(box, h1.nextSibling); else main.insertBefore(box, main.firstChild);
      }
      if (p === '/chat') scrollChat();
    } catch (e) { /* never block the app */ }
    return r;
  };

  // Refresh the runs list when the server reports finished runs.
  if (W.es) W.es.addEventListener('run_finished', function () { runsAt = 0; if (route() === '/agents') loadRuns(); });
  var origConnect = W.connectEvents;
  W.connectEvents = function () {
    var had = !!W.es;
    origConnect.apply(this, arguments);
    if (!had && W.es) W.es.addEventListener('run_finished', function () { runsAt = 0; if (route() === '/agents') loadRuns(); });
  };
})();
