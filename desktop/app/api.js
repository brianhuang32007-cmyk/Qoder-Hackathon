/* MicroFind <-> agent server bridge.
   The Electron main process starts the server (server/src/index.ts) on port 8791.
   Every call has a timeout and a built-in fallback, so the app still works when
   the server is down: the page simply uses the on-device logic in data.js. */
(function () {
  window.MF = window.MF || {};
  var BASE = 'http://127.0.0.1:8791';
  var api = MF.api = { base: BASE, online: false, mode: 'offline', model: null, checkedAt: null, lastError: null };

  function withTimeout(ms) {
    var c = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var t = setTimeout(function () { if (c) c.abort(); }, ms);
    return { signal: c ? c.signal : undefined, done: function () { clearTimeout(t); } };
  }

  function request(method, path, body, ms) {
    var to = withTimeout(ms || 8000);
    return fetch(BASE + path, {
      method: method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: to.signal
    }).then(function (res) {
      to.done();
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error((data && (data.error || data.message)) || ('Server error ' + res.status)); e.status = res.status; throw e; }
        return data;
      });
    }, function (err) {
      to.done();
      // A slow answer (timeout) does not mean the server is down; only a failed connection does.
      var aborted = err && (err.name === 'AbortError' || /abort/i.test(String(err.message || err)));
      if (!aborted) api.online = false;
      api.lastError = aborted ? 'The agent took too long to answer.' : String(err && err.message || err);
      throw err;
    });
  }
  api.get = function (path, ms) { return request('GET', path, null, ms); };
  api.post = function (path, body, ms) { return request('POST', path, body || {}, ms); };

  // Health check: sets api.online / api.mode / api.model. Re-runs every 20s.
  api.check = function () {
    return api.get('/api/health', 2500).then(function (h) {
      var was = api.online;
      api.online = !!(h && h.service === 'microfind-agents' && (h.ok || h.status === 'ok'));
      api.mode = h.mode || (h.mock_mode ? 'mock' : 'live');
      api.model = h.model || null;
      api.checkedAt = new Date().toISOString();
      if (was !== api.online && MF.render) MF.render();
      return h;
    }).catch(function () {
      var was = api.online;
      api.online = false; api.mode = 'offline'; api.checkedAt = new Date().toISOString();
      if (was && MF.render) MF.render();
      return null;
    });
  };

  // Run a server call when online, otherwise (or on any error) the local fallback.
  // Results carry .source = 'agent server' | 'this device' so pages can say where an answer came from.
  function prefer(serverCall, localCall) {
    if (!api.online) return Promise.resolve(tag(localCall(), 'this device'));
    return serverCall().then(function (r) { return tag(r, 'agent server'); })
      .catch(function (e) { api.lastError = String(e && e.message || e); return tag(localCall(), 'this device'); });
  }
  function tag(r, src) { if (r && typeof r === 'object') { try { r.source = r.source || src; } catch (e) {} } return r; }

  // Owner's memory notes (Profile > Notes) sent as background context for the agent.
  function memoryPayload() {
    try {
      if (typeof MF.memoryContext !== 'function') return undefined;
      return { context: MF.memoryContext(4000), notes: typeof MF.memoryNotes === 'function' ? MF.memoryNotes() : [] };
    } catch (e) { return undefined; }
  }
  api.memoryPayload = memoryPayload;

  /* ---------- Adapters: server shapes -> the shapes pages already use ---------- */

  function reasonText(x) { return typeof x === 'string' ? x : (x && (x.detail || x.text || x.code)) || ''; }

  // Is this real? -> {rating, reasons[]}
  api.scam = function (text) {
    return prefer(function () {
      return api.post('/api/scamcheck', { text: text }).then(function (r) {
        var rating = r.rating === 'verified' ? 'looks_ok' : (r.rating || 'unverified');
        return { rating: rating, reasons: (r.reasons || []).map(reasonText).filter(Boolean), raw: r };
      });
    }, function () { return MF.scam ? MF.scam(text) : { rating: 'unverified', reasons: [] }; });
  };

  // Fine print -> {lines:[{n,item,fact,quote,stated,trap}], questions[]}
  var ITEMS = ['money_in_hand', 'total_repaid', 'extra_cost', 'yearly_rate', 'interest_method', 'fees', 'payment_plan', 'late_payment', 'early_repayment', 'collateral', 'auto_deduction', 'phone_data', 'terms_change', 'rollover', 'currency', 'way_out'];
  api.fineprint = function (text, opts) {
    opts = opts || {};
    return prefer(function () {
      return api.post('/api/fineprint', { text: text, language: MF.state && MF.state.lang || 'en', local_currency: opts.currency || (MF.state && MF.state.profile && MF.state.profile.currency) || 'USD' }).then(function (r) {
        var local = MF.fineprint ? MF.fineprint(text, opts) : { lines: [] };
        var lines = (r.lines || []).map(function (l, i) {
          var fallbackItem = local.lines && local.lines[i] ? local.lines[i].item : (l.checklist_item || ITEMS[i] || '');
          var stated = l.status ? l.status === 'stated' : !!l.stated;
          return {
            n: i + 1,
            item: fallbackItem,
            fact: stated ? (l.plain_fact || l.fact || '') : 'Not stated',
            quote: l.source_quote || l.quote || '',
            stated: stated,
            trap: l.trap_flag ? (typeof l.trap_flag === 'string' ? l.trap_flag : (l.trap_reason || 'Known trap')) : (l.trap || null)
          };
        });
        return { lines: lines.length ? lines : local.lines, questions: r.questions_to_ask || r.questions || local.questions || [], raw: r };
      });
    }, function () { return MF.fineprint ? MF.fineprint(text, opts) : { lines: [], questions: [] }; });
  };

  // Profile interview turn with the Profile Agent.
  api.profileChat = function (messages, profile) {
    return prefer(function () {
      var msgs = (messages || []).map(function (m) { return { role: m.role === 'agent' || m.from === 'agent' || m.role === 'assistant' ? 'assistant' : 'user', text: m.text || m.content || '' }; });
      return api.post('/api/profile/chat', { messages: msgs, language: MF.state && MF.state.lang || 'en', profile: profile ? toServerProfile(profile) : {}, memory: memoryPayload() });
    }, function () { return { reply: null, profile: profile || null, done: false, offline: true }; });
  };

  // Human checkpoint: owner confirmed the profile -> server runs matching.
  api.confirmProfile = function (profile) {
    return prefer(function () { return api.post('/api/profile/confirm', { profile: toServerProfile(profile), confirmed: true }); },
      function () { return { matches: MF.match ? MF.match(profile) : [], offline: true }; });
  };

  // Matching for an already-confirmed profile -> {matches, follow_up_questions, terms, run_id}
  api.match = function (profile) {
    return prefer(function () { return api.post('/api/match', { profile: toServerProfile(profile) }); },
      function () { return { matches: MF.match ? MF.match(profile) : [], terms: [], offline: true }; });
  };
  // Loan cost for chosen programs -> {terms:[TermsReport]}
  api.terms = function (programIds, profile, amount) {
    return prefer(function () { return api.post('/api/terms', { program_ids: programIds, profile: toServerProfile(profile), amount_local: amount || undefined }); },
      function () { return { terms: [], offline: true }; });
  };
  // Open conversation with the personal agent (server route optional).
  api.agentChat = function (messages) {
    if (!api.online) return Promise.resolve(null);
    var msgs = (messages || []).map(function (m) { return { role: m.from === 'agent' || m.role === 'assistant' ? 'assistant' : 'user', text: m.text || '' }; });
    return api.post('/api/agent/chat', { messages: msgs, language: MF.state && MF.state.lang || 'en', profile: toServerProfile(MF.state && MF.state.profile), memory: memoryPayload() })
      .then(function (r) { return tag(r, 'agent server'); }).catch(function () { return null; });
  };
  // Convert a server Match into the {program, status, reason, rulesUsed} shape pages use.
  api.toLocalMatch = function (m) {
    var prog = (MF.PROGRAMS || []).filter(function (p) { return p.id === m.program_id; })[0];
    if (!prog) return null;
    return { program: prog, status: m.status === 'likely' ? 'likely' : 'qualifies', reason: m.reason,
      rulesUsed: (m.rule_references || []).map(function (r) { return r.rule_text; }), source: 'agent server' };
  };

  api.programs = function () { return prefer(function () { return api.get('/api/programs').then(function (r) { return r.programs || r; }); }, function () { return MF.PROGRAMS || []; }); };
  api.runs = function () { return prefer(function () { return api.get('/api/runs').then(function (r) { return r.runs || r; }); }, function () { return (MF.state && MF.state.runs) || []; }); };
  api.run = function (id) { return api.online ? api.get('/api/runs/' + encodeURIComponent(id)) : Promise.resolve(null); };
  api.agentsStatus = function () { return prefer(function () { return api.get('/api/agents/status').then(function (r) { return r.agents || r; }); }, function () { return null; }); };
  api.control = function (body) { return api.online ? api.post('/api/controls', body) : Promise.resolve({ ok: false, offline: true }); };

  // Desktop profile fields -> server BusinessProfile (snake_case, AGENTS.md data_records).
  function toServerProfile(p) {
    if (!p) return null;
    var cc = { 'United States': 'US', USA: 'US', US: 'US' };
    return {
      id: p.id || undefined, owner_id: (MF.state && MF.state.user && MF.state.user.phone) || 'owner',
      country: cc[p.country] || p.country || 'US', region: p.region, town: p.town, neighborhood: p.neighborhood || undefined,
      business_type: ({ food: 'food_truck', retail: 'retail_shop', tailoring: 'tailor', salon: 'salon', repair: 'repair_shop' })[p.businessType] || p.businessType || 'other', years_operating: p.yearsOperating, is_registered: p.registered,
      monthly_sales_local: p.monthlySales, local_currency: p.currency || 'USD', worker_count: p.workers,
      amount_needed: p.amountNeeded, purpose: p.purpose, has_bank_account: p.hasBank, has_mobile_money: p.hasMobileMoney,
      languages: Array.isArray(p.languages) && p.languages.length ? p.languages : [MF.state && MF.state.lang || 'en'],
      memberships: (p.memberships || []).map(function (m) { return { group_type: m.groupType, name: m.name, borrows_through_it: m.borrowsThroughIt }; }),
      goals: p.goals || '', optional_traits: p.womanOwned === true ? { gender: 'woman' } : {},
      uncertain_fields: p.uncertain || []
    };
  }
  api.toServerProfile = toServerProfile;

  api.check();
  setInterval(api.check, 20000);
})();
