/* Dashboard (#/home): her agent's short report plus the one thing to do now.
   Build spec v1. Replaces the /home page registered in pages/home.js (this file
   loads later, so its MF.page('/home') wins).
   Blocks: A agent line + next step, B talk bar, C goal bars, D money that fits,
   E coming up, F papers, G sales this week, H what the agent did.
   Every number is computed here in code; nothing on this page comes from the model
   except the inline chat reply in B, which is escaped and never acts. */
(function () {
  if (!window.MF) return;
  var t = function (k, en) { return MF.t(k, en); };
  // Kiswahili for the dashboard's main labels, added only where app.js has no entry. Money words follow the
  // app glossary (Ruzuku = grant, Mkopo = loan). Needs a native speaker check before real use (AGENTS.md).
  if (MF.i18n) {
    var SW = {
      db_your_next: 'Hatua yako inayofuata', db_listen: 'Sikiliza', db_not_now: 'Si sasa', db_open: 'Fungua', db_continue: 'Endelea',
      db_save: 'Hifadhi', db_saved: 'Imehifadhiwa', db_send: 'Tuma', db_see_all: 'Ona zote', db_see_new: 'Ona mapya',
      db_start: 'Anza', db_add_photo: 'Ongeza picha', db_check_cost: 'Angalia gharama', db_look_results: 'Angalia matokeo yangu',
      db_ask_ph: 'Niulize, au niambie ulichouza', db_ask_label: 'Niulize, au niambie ulichouza',
      db_chip_sold: 'Nimeuza kitu', db_chip_scam: 'Je, ujumbe huu ni wa kweli?', db_chip_fine: 'Angalia ofa ya mkopo',
      db_rule_fee: 'Ruzuku za kweli hazikuombi ulipe ada kwanza.',
      db_rule_decide: 'Mimi ninaandaa na kuangalia. Wewe unaamua na unatuma. Sitaomba wala kukubali mkopo kwa niaba yako.',
      db_goal: 'Lengo lako', db_change_goal: 'Badilisha lengo langu', db_free_money: 'Ruzuku (hulipi)', db_loans_label: 'Mikopo (lazima ulipe)',
      db_no_free: 'Bado hakuna ruzuku inayokufaa. Ninaangalia kila usiku.', db_see_free: 'Ona ruzuku', db_compare_loans: 'Linganisha mikopo',
      db_money_fits: 'Pesa zinazokufaa', db_look_again: 'Tafuta tena sasa', db_badge_grant: 'Ruzuku: hulipi', db_badge_loan: 'Mkopo: unalipa',
      db_badge_cloan: 'Mkopo wa wengi: unalipa', db_badge_prize: 'Zawadi: si ya uhakika', db_fits_you: 'Inakufaa', db_may_fit: 'Huenda inakufaa',
      db_coming_up: 'Yanayokuja', db_any_time: 'Wakati wowote', db_papers: 'Karatasi', db_papers_for: 'Karatasi za', db_add_paper: 'Ongeza karatasi',
      db_have: 'Ninayo', db_missing: 'Haipo', db_missing_word: 'Haipo', db_photo_enough: 'Picha inatosha.',
      db_sales_week: 'Mauzo yangu wiki hii', db_sold_week: 'Umeuza wiki hii', db_normal_week: 'Wiki ya kawaida', db_spent: 'Umetumia',
      db_add_sale: 'Ongeza mauzo', db_add_expense: 'Ongeza matumizi', db_see_record: 'Ona rekodi yangu', db_amount: 'Kiasi',
      db_agent_did: 'Wakala wako alichofanya', db_check_new: 'Tafuta programu mpya sasa', db_see_agents: 'Ona mawakala kazini',
      db_source: 'Chanzo', db_checked_word: 'Iliangaliwa', db_today: 'leo', db_yesterday: 'jana',
      db_footer: 'Programu zenye alama ya Mfano ni mifano, si ofa za kweli. Hii inalinganisha chaguo. Si ushauri wa kifedha.',
      db_sort_note: 'Ruzuku kwanza, kisha mikopo kuanzia gharama ya chini. Huu ni ulinganisho, si ushauri.',
      db_debt_note: 'Mkopo ni deni. Kukopa kwa wakopeshaji zaidi ya mmoja kwa wakati mmoja ni hatari.',
      db_setup_text: 'Niambie kuhusu biashara yako. Dakika 2. Unaweza kuongea.', db_setup_sub: 'Kisha naweza kutafuta ruzuku na mikopo inayokufaa.',
      db_soon: 'Karibuni', db_of: 'kati ya', db_ready: 'tayari', db_alerts_wait: 'Ninaendelea kuangalia. Ujumbe unaokusubiri',
      db_nothing_new: 'Hakuna jipya tangu ulipokuja mara ya mwisho. Ninaendelea kuangalia.',
      db_check_daily: 'Ninaangalia tarehe za mwisho kila siku.', db_self_reported: 'Umeandika mwenyewe. Siku zilizoandikwa mwezi huu',
      db_send_yourself: 'Unatuma mwenyewe.', db_k_setup: 'Maswali machache ili nipate pesa unazostahili.',
      db_k_confirm: 'Hakikisha nilichosikia ni sahihi.', db_k_cost: 'Ona utakacholipa kweli kila wiki kabla ya kukopa.', db_k_results: 'Hakuna cha haraka sasa hivi.',
      ns_setup: 'Niambie kuhusu biashara yako', ns_confirm: 'Angalia wasifu wako', ns_matches: 'Ona programu zinazokufaa',
      ns_cost: 'Angalia gharama ya mkopo', ns_papers: 'Andaa karatasi zako', ns_apply: 'Andaa maombi', ns_results: 'Angalia matokeo yako'
    };
    MF.i18n.sw = MF.i18n.sw || {};
    Object.keys(SW).forEach(function (k) { if (MF.i18n.sw[k] == null) MF.i18n.sw[k] = SW[k]; });
  }
  var esc = MF.esc;
  var kes = function (n) { return MF.kes(n); };
  // Currency symbol of MF.kes (the owner's currency), for labels only.
  function curSym() { return MF.cur ? MF.cur() : String(MF.kes(0)).replace(/[\d.,\s]/g, '') || 'KES'; }

  /* ---------- module state that survives re-renders ---------- */
  var prevVisit = null;       // time of the visit before this app session (stable for the session)
  var skipped = [];           // hero rule ids skipped with "Not now" (not persisted)
  var lastReply = null;       // {text, actions:[{label, href}], offline:bool}
  var pendingSale = null;     // amount parsed from "I sold 3000" in the talk bar
  var prevIds = null;         // program ids shown on the previous render (for "New")
  var saleHint = '';          // inline hint under the quick add
  var busy = { refresh: false, ask: false };

  var APPLY_STEPS = 10;       // pages/results.js: 7 questions + 3 closing screens
  // Paper ids on #/papers (pages/me.js keeps only {id, status}). Names for display, and a keyword
  // pattern per id so a program's requiredDocuments line can be matched even when the wording differs.
  var PAPERS = {
    id: ['Photo ID', /\bid\b|identity|passport/i],
    photo: ['Photo of your business', /photo of (your |the )?business/i],
    mm: ['Bank or mobile money statements (3 months)', /statement/i],
    group: ['Letter from your group', /letter from (your |a )?group/i],
    permit: ['Business registration or license', /registration|licen[cs]e|permit|kra pin/i],
    sales: ['Sales record', /sales record|sales book/i],
    ref: ['Reference letter', /reference/i]
  };
  var QUESTIONS = {
    town: ['db_q_town', 'What town is your stall in?'],
    businessType: ['db_q_type', 'What do you sell?'],
    monthlySales: ['db_q_sales', 'About how much do you sell in a month?'],
    amountNeeded: ['db_q_amount', 'How much money do you need?']
  };
  var NUMERIC = { monthlySales: 1, amountNeeded: 1 };

  /* ---------- small helpers ---------- */
  function S() { return MF.state || {}; }
  function arr(x) { return Array.isArray(x) ? x : []; }
  function localDate(str) {
    if (!str) return null;
    var m = String(str).match(/^(\d{4})-(\d{2})-(\d{2})/);
    var d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(str);
    return isNaN(d) ? null : d;
  }
  function today0() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function daysLeft(str) {
    var d = localDate(str);
    if (!d) return null;
    d.setHours(0, 0, 0, 0);
    return Math.round((d - today0()) / 86400000);
  }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function ago(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return String(iso);
    var day = new Date(d); day.setHours(0, 0, 0, 0);
    var n = Math.round((today0() - day) / 86400000);
    if (n <= 0) return t('db_today', 'today');
    if (n === 1) return t('db_yesterday', 'yesterday');
    if (n < 30) return n + ' ' + t('db_days_ago', 'days ago');
    return ymd(day);
  }
  function hhmm(iso) { var d = new Date(iso); return isNaN(d) ? '' : String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
  function when(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var day = new Date(d); day.setHours(0, 0, 0, 0);
    var diff = Math.round((day - today0()) / 86400000);
    var w = diff === 0 ? t('db_today', 'today') : diff === 1 ? t('db_tomorrow', 'tomorrow') : diff === -1 ? t('db_yesterday', 'yesterday') : ymd(day);
    return w + ' ' + hhmm(iso);
  }
  function inDays(d) {
    if (d == null) return '--';
    if (d === 0) return t('db_today_cap', 'Today');
    if (d === 1) return t('db_in', 'in') + ' 1 ' + t('db_day', 'day');
    return t('db_in', 'in') + ' ' + d + ' ' + t('db_days', 'days');
  }
  function daysLeftText(d) { return d === 1 ? '1 ' + t('db_day_left', 'day left') : d + ' ' + t('db_days_left', 'days left'); }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function isLoan(pr) { return !!pr && (pr.type === 'microloan' || pr.type === 'crowdfunded_loan' || !!pr.loan); }
  function isFree(pr) { return !!pr && !isLoan(pr) && (pr.type === 'grant' || pr.type === 'competition'); }
  function progById(id) { return arr(MF.PROGRAMS).filter(function (p) { return p.id === id; })[0] || null; }
  function agentName(key) { var a = arr(MF.AGENTS).filter(function (x) { return x.key === key; })[0]; return a ? a.name : key; }
  function icon(n) { return MF.icon(n); }
  function online() { return !!(MF.api && MF.api.online); }
  function mockMode() { return !online() || (MF.api && MF.api.mode === 'mock'); }
  function jobs() { var s = MF.wire && MF.wire.schedules; return (s && s.jobs) || null; }
  function listenBtn(text, label) {
    return '<button type="button" class="btn ghost db-listen" data-speak="1" data-say="' + esc(text) + '" aria-label="' + esc(t('db_listen', 'Listen')) + '">' +
      icon('speaker') + (label ? ' ' + esc(label) : '') + '</button>';
  }
  function linkBtn(href, label, cls, ic) {
    return '<a class="btn' + (cls ? ' ' + cls : '') + '" href="' + esc(href) + '">' + (ic ? icon(ic) + ' ' : '') + esc(label) + '</a>';
  }
  function more(href, label) { return '<a class="db-more" href="' + esc(href) + '">' + esc(label) + ' ' + icon('arrow') + '</a>'; }
  function head(title, linkHtml) { return '<div class="db-head"><h2>' + esc(title) + '</h2>' + (linkHtml || '') + '</div>'; }

  function safeMatches(p) {
    var hidden = arr(S().hiddenPrograms);
    var m = [];
    try { m = MF.match ? MF.match(p) : []; } catch (e) { m = []; }
    return arr(m).filter(function (x) { return x && x.program && hidden.indexOf(x.program.id) < 0; });
  }
  function paperName(pp) { return (pp && (pp.name || (PAPERS[pp.id] && PAPERS[pp.id][0]) || pp.id)) || ''; }
  function paperMatches(docName, pp) {
    var a = String(docName || '').toLowerCase(), b = String(paperName(pp)).toLowerCase();
    if (!a || !b) return false;
    if (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) return true;
    return !!(pp && PAPERS[pp.id] && PAPERS[pp.id][1].test(a));
  }

  /* ---------- shared computation, once per render ---------- */
  function compute() {
    var s = S(), p = s.profile || null;
    var C = { s: s, p: p };
    C.M = p ? safeMatches(p) : [];
    C.weeklySales = (p && +p.monthlySales > 0) ? p.monthlySales * 12 / 52 : 0;
    C.dailySales = C.weeklySales ? p.monthlySales / 30 : 0;
    C.unsure = (p && arr(p.uncertain)) || [];
    var costCache = {};
    C.cost = function (pr) {
      if (!pr || !MF.loan) return null;
      if (costCache[pr.id]) return costCache[pr.id];
      var L = pr.loan || {};
      var principal = Math.min(+p.amountNeeded || pr.amountMax, pr.amountMax) || pr.amountMax || 0;
      var a = null;
      try {
        a = MF.loan.analyze({ principal: principal, upfrontFee: L.upfrontFee, rate: L.rate, ratePer: L.ratePer, flat: L.flat, months: L.months, freq: L.freq, weeklySales: C.weeklySales });
        a.principal = principal;
      } catch (e) { a = null; }
      costCache[pr.id] = a;
      return a;
    };
    C.saved = arr(s.saved);
    C.drafts = s.drafts || {};
    C.draftIds = Object.keys(C.drafts);
    C.loans = C.M.filter(function (m) { return isLoan(m.program); });
    C.free = C.M.filter(function (m) { return isFree(m.program); });
    C.papers = arr(s.papers);
    C.missingPapers = C.papers.filter(function (x) { return x && x.status === 'missing'; });
    // Programs she is following: saved, or with a draft. Matched or not, as long as we know them.
    var follow = {};
    C.saved.concat(C.draftIds).forEach(function (id) { follow[id] = 1; });
    C.followed = Object.keys(follow).map(function (id) {
      var m = C.M.filter(function (x) { return x.program.id === id; })[0];
      return m ? m.program : progById(id);
    }).filter(Boolean);
    // Nearest future deadline among followed programs, then matches.
    var pool = C.followed.concat(C.M.map(function (m) { return m.program; }));
    var near = null;
    pool.forEach(function (pr) { var d = daysLeft(pr.deadline); if (d != null && d >= 0 && (!near || d < near.d)) near = { pr: pr, d: d }; });
    C.nearest = near;
    return C;
  }

  /* ---------- [A] agent line ---------- */
  function agentLine(C, unread) {
    var s = C.s, since = prevVisit || 0;
    var runs = arr(s.runs).filter(function (r) { return r && r.startedAt && new Date(r.startedAt).getTime() > since; });
    var count = function (k) { return runs.filter(function (r) { return r.agent === k; }).length; };
    var newProg = count('scout') + arr(s.notifications).filter(function (n) { return /new program/i.test(n.title || '') && !n.read && new Date(n.date || 0).getTime() > since; }).length;
    var loans = count('terms'), msgs = count('trust');
    var other = arr(s.history).filter(function (h) { return h && new Date(h.t).getTime() > since; }).length;
    var J = jobs();
    if (J) Object.keys(J).forEach(function (k) { if (J[k] && J[k].last_run_at && new Date(J[k].last_run_at).getTime() > since) other++; });
    var parts = [];
    if (newProg) parts.push(t('db_found', 'found') + ' ' + plural(newProg, t('db_new_program', 'new program'), t('db_new_programs', 'new programs')));
    if (loans) parts.push(t('db_checked', 'checked') + ' ' + plural(loans, t('db_loan', 'loan'), t('db_loans', 'loans')));
    if (msgs) parts.push(t('db_checked', 'checked') + ' ' + plural(msgs, t('db_message', 'message'), t('db_messages', 'messages')));
    var lead = since ? t('db_since_last', 'Since you last came') : t('db_since_start', 'Since you started');
    if (parts.length) {
      var list = parts.length === 1 ? parts[0] : parts.slice(0, -1).join(', ') + ' ' + t('db_and', 'and') + ' ' + parts[parts.length - 1];
      return lead + ': ' + t('db_i', 'I') + ' ' + list + '.';
    }
    if (other) return lead + ': ' + t('db_kept_watch', 'I kept watch and made') + ' ' + plural(other, t('db_check', 'check'), t('db_checks', 'checks')) + '.';
    if (unread > 0) return t('db_alerts_wait', 'I keep checking. Messages waiting for you') + ': ' + unread + '.';
    return t('db_nothing_new', 'Nothing new since you were last here. I keep checking.');
  }

  /* ---------- [A] next step rules ---------- */
  function pickStep(C) {
    var s = C.s, p = C.p, M = C.M;
    function ok(id) { return skipped.indexOf(id) < 0; }
    // (a) possible scam in an unread notification
    if (ok('a')) {
      var notes = [];
      try { notes = arr(MF.notifications && MF.notifications()); } catch (e) { notes = []; }
      var scam = notes.filter(function (n) { return n && !n.read && /scam|suspicious|fake|fee first/i.test((n.title || '') + ' ' + (n.text || '')); })[0];
      if (scam) return { id: 'a', title: t('db_scam_title', 'A message may be a scam'), text: scam.text || '', btn: t('db_see_warning', 'See the warning'), href: scam.link ? (/^#/.test(scam.link) ? scam.link : '#' + scam.link) : '#/scam', icon: 'shield' };
    }
    // (b) a followed program closes within 7 days
    if (ok('b')) {
      var soon = C.followed.map(function (pr) { return { pr: pr, d: daysLeft(pr.deadline) }; })
        .filter(function (x) { return x.d != null && x.d >= 0 && x.d <= 7; }).sort(function (a, b) { return a.d - b.d; })[0];
      if (soon) {
        var hasDraft = !!C.drafts[soon.pr.id];
        return { id: 'b', title: t('db_finish_before', 'Finish before it closes') + ': ' + soon.pr.name, text: soon.pr.provider ? soon.pr.provider + '.' : '', big: daysLeftText(soon.d), soon: true,
          btn: hasDraft ? t('db_continue', 'Continue') : t('db_open', 'Open'), href: (hasDraft ? '#/apply/' : '#/program/') + soon.pr.id, icon: 'bell' };
      }
    }
    // (c) one uncertain fact, answered right here
    if (ok('c')) {
      var field = ['town', 'businessType', 'monthlySales', 'amountNeeded'].filter(function (f) { return C.unsure.indexOf(f) >= 0; })[0];
      if (field) {
        var extra = 0;
        try {
          var trial = Object.assign({}, p); trial.uncertain = C.unsure.filter(function (f) { return f !== field; });
          extra = safeMatches(trial).length - M.length;
        } catch (e) { extra = 0; }
        return { id: 'c', field: field, title: t(QUESTIONS[field][0], QUESTIONS[field][1]),
          text: extra > 0 ? t('db_if_i_know', 'If I know, ') + plural(extra, t('db_more_program', 'more program may fit'), t('db_more_programs', 'more programs may fit')) + '.' : t('db_helps_costs', 'This helps me check costs against your sales.'),
          icon: 'help' };
      }
    }
    // (d) a missing paper that the top match asks for
    if (ok('d') && M[0]) {
      var req = arr(M[0].program.requiredDocuments);
      var miss = C.missingPapers.filter(function (pp) { return req.some(function (r) { return paperMatches(r, pp); }); })[0];
      if (miss) return { id: 'd', title: t('db_take_photo', 'Take a photo of your') + ' ' + paperName(miss), text: M[0].program.name + ' ' + t('db_asks_for_it', 'asks for it.'), btn: t('db_add_photo', 'Add photo'), href: '#/papers', icon: 'camera' };
    }
    // (e) the app's own next step, with routes fixed locally
    var n = null;
    try { n = MF.nextStep ? MF.nextStep() : null; } catch (e) { n = null; }
    n = n || { title: t('db_results_title', 'Look at your results'), text: '', hash: '#/results', icon: 'results' };
    var kind = !p ? 'setup' : !(s.profileConfirmed) ? 'confirm' : !s.matchesSeen ? 'matches' :
      n.hash === '#/money' ? 'cost' : n.hash === '#/me' ? 'papers' : /^#\/program\//.test(n.hash || '') ? 'apply' : 'results';
    var href = n.hash || '#/results';
    if (kind === 'cost') href = C.loans[0] ? '#/afford?id=' + C.loans[0].program.id : '#/compare';
    if (kind === 'papers') href = '#/papers';
    var LABEL = { setup: ['db_start', 'Start'], confirm: ['db_check_profile', 'Check my profile'], matches: ['db_see_matches', 'See my matches'], cost: ['db_check_cost', 'Check the cost'],
      papers: ['db_add_photo', 'Add photo'], apply: ['db_open', 'Open'], results: ['db_look_results', 'Look at my results'] };
    var KTEXT = { setup: ['db_k_setup', 'A few questions so I can find money you qualify for.'], confirm: ['db_k_confirm', 'Make sure what I heard is right.'],
      cost: ['db_k_cost', 'See what you would really pay each week before you borrow.'], results: ['db_k_results', 'Nothing urgent right now.'] };
    var step = { id: 'e', kind: kind, title: n.title, text: KTEXT[kind] ? t(KTEXT[kind][0], KTEXT[kind][1]) : (n.text || ''), btn: t(LABEL[kind][0], LABEL[kind][1]), href: href, icon: n.icon || 'arrow' };
    if (kind === 'matches' && M.length) { step.big = plural(M.length, t('db_program_found', 'program found'), t('db_programs_found', 'programs found')); step.text = t('db_matches_text', 'Each one says why it fits you and if you must pay it back.'); }
    else if (kind === 'matches') step.text = t('db_matches_none', 'None fit yet. I look again every night. Check your town and what you sell are right.');
    if (kind === 'papers' && C.missingPapers.length) {
      step.big = plural(C.missingPapers.length, t('db_paper_missing', 'paper missing'), t('db_papers_missing', 'papers missing'));
      step.text = t('db_missing_word', 'Missing') + ': ' + C.missingPapers.slice(0, 3).map(paperName).join(', ') + '. ' + t('db_photo_enough', 'A photo is enough.');
    }
    if (kind === 'apply') { var ap = progById(href.split('/').pop()); if (ap) step.text = ap.name + (ap.provider ? ', ' + ap.provider : '') + '.'; }
    if (kind === 'apply') {
      var pid = href.split('/').pop(), pr = progById(pid), dd = pr ? daysLeft(pr.deadline) : null;
      if (dd != null && dd >= 0) { step.big = daysLeftText(dd); step.soon = dd <= 7; }
    }
    if (kind === 'results') {
      var allSaved = M.length && M.every(function (m) { return C.saved.indexOf(m.program.id) >= 0; });
      if (!M.length || allSaved) step.done = true;
    }
    return step;
  }

  function nearestSentence(C) {
    if (!C.nearest) return '';
    return C.nearest.pr.name + ' ' + t('db_closes', 'closes') + ' ' + (C.nearest.d === 0 ? t('db_today', 'today') : t('db_in', 'in') + ' ' + plural(C.nearest.d, t('db_day', 'day'), t('db_days', 'days'))) + '.';
  }

  function blockA(C) {
    var unread = 0;
    try { unread = typeof MF.unreadCount === 'function' ? MF.unreadCount() : 0; } catch (e) { unread = 0; }
    var line = agentLine(C, unread);
    var lineHtml = '<p class="db-agentline">' + icon('chat') + '<span>' + esc(line) + '</span>' +
      (unread > 0 ? '<a class="db-more" href="#/notifications">' + esc(t('db_see_new', 'See what is new')) + ' ' + icon('arrow') + '</a>' : '') + '</p>';
    var st = pickStep(C);
    var say = line + ' ' + st.title + '. ' + (st.text || '') + ' ' + nearestSentence(C);
    if (st.done) {
      var doneText = t('db_all_set', 'I have everything I need for now. I will tell you when something changes.');
      return '<section class="db-a">' + lineHtml +
        '<div class="db-hero done">' + '<span class="db-hero-ic">' + icon('check') + '</span><div class="db-hero-body">' +
        '<p class="db-eyebrow">' + esc(t('db_your_next', 'Your next step')) + '</p>' +
        '<h1 class="db-hero-title">' + esc(t('db_all_set_title', 'You are up to date')) + '</h1><p class="db-hero-text">' + esc(doneText) + '</p>' +
        '<div class="actions">' + listenBtn(line + ' ' + doneText, t('db_listen', 'Listen')) + '</div></div></div></section>';
    }
    var body;
    if (st.id === 'c') {
      var cur = C.p && C.p[st.field] != null ? String(C.p[st.field]) : '';
      body = '<div class="db-answer"><label for="db-answer-in" class="db-sr">' + esc(st.title) + '</label>' +
        '<div class="db-field"><input id="db-answer-in" ' + (NUMERIC[st.field] ? 'inputmode="numeric" ' : '') + 'value="' + esc(cur) + '" autocomplete="off">' + MF.micBtn('db-answer-in') +
        '<button type="button" class="btn" data-act="answer-save" data-field="' + esc(st.field) + '">' + icon('check') + ' ' + esc(t('db_save', 'Save')) + '</button></div>' +
        '<p class="db-why">' + esc(t('db_why_ask', 'Why I ask')) + ': ' + esc(st.text) + '</p></div>' +
        '<div class="actions">' + listenBtn(say, t('db_listen', 'Listen')) +
        '<button type="button" class="btn ghost" data-act="notnow" data-rule="c">' + esc(t('db_not_now', 'Not now')) + '</button></div>';
    } else {
      body = (st.text ? '<p class="db-hero-text">' + esc(st.text) + '</p>' : '') +
        (st.big ? '<p class="db-big' + (st.soon ? ' soon' : '') + '">' + esc(st.big) + '</p>' : '') +
        '<div class="actions">' +
        '<a class="btn" data-act="step" href="' + esc(st.href) + '">' + esc(st.btn) + ' ' + icon('arrow') + '</a>' +
        listenBtn(say, t('db_listen', 'Listen')) +
        (st.id !== 'e' ? '<button type="button" class="btn ghost" data-act="notnow" data-rule="' + st.id + '">' + esc(t('db_not_now', 'Not now')) + '</button>' : '') +
        '</div>';
    }
    return '<section class="db-a">' + lineHtml +
      '<div class="db-hero">' + '<span class="db-hero-ic">' + icon(st.icon) + '</span><div class="db-hero-body">' +
      '<p class="db-eyebrow">' + esc(t('db_your_next', 'Your next step')) + '</p>' +
      '<h1 class="db-hero-title">' + esc(st.title) + '</h1>' + body + '</div></div></section>';
  }

  function blockSetup() {
    var text = t('db_setup_text', 'Tell me about your business. 2 minutes. You can speak.');
    return '<section class="db-a"><div class="db-hero">' + '<span class="db-hero-ic">' + icon('mic') + '</span><div class="db-hero-body">' +
      '<p class="db-eyebrow">' + esc(t('db_your_next', 'Your next step')) + '</p>' +
      '<h1 class="db-hero-title">' + esc(text) + '</h1>' +
      '<p class="db-hero-text">' + esc(t('db_setup_sub', 'Then I can look for grants and loans that fit you.')) + '</p>' +
      '<div class="actions"><a class="btn" href="#/setup">' + icon('mic') + ' ' + esc(t('db_start', 'Start')) + '</a>' + listenBtn(text, t('db_listen', 'Listen')) + '</div>' +
      '</div></div></section>';
  }

  /* ---------- [B] talk bar ---------- */
  function blockB() {
    var reply = '';
    if (pendingSale != null) {
      reply = '<div class="db-reply"><p>' + esc(t('db_add_q', 'Add')) + ' ' + esc(kes(pendingSale)) + ' ' + esc(t('db_sale_q', 'sale?')) + '</p>' +
        '<div class="actions"><button type="button" class="btn" data-act="sale">' + icon('plus') + ' ' + esc(t('db_add_sale', 'Add sale')) + '</button>' +
        '<button type="button" class="btn ghost" data-act="cancel-sale">' + esc(t('db_cancel', 'Cancel')) + '</button></div></div>';
    } else if (busy.ask) {
      reply = '<div class="db-reply"><p class="meta">' + esc(t('db_thinking', 'Your agent is checking...')) + '</p></div>';
    } else if (lastReply) {
      reply = '<div class="db-reply"><p class="db-reply-text">' + esc(lastReply.text) + '</p>' +
        (lastReply.source ? '<p class="db-src">' + esc(t('db_source', 'Source')) + ': ' + esc(lastReply.source) + '</p>' : '') +
        '<div class="actions">' + arr(lastReply.actions).map(function (a) { return '<a class="btn ghost" href="' + esc(a.href) + '">' + esc(a.label) + '</a>'; }).join('') +
        listenBtn(lastReply.text, t('db_listen', 'Listen')) + more('#/chat', t('db_full_chat', 'See full chat')) + '</div></div>';
    }
    return '<section class="db-b db-panel">' +
      '<label for="home-ask" class="db-sr">' + esc(t('db_ask_label', 'Ask me, or tell me what you sold')) + '</label>' +
      '<div class="db-field"><input id="home-ask" type="text" autocomplete="off" placeholder="' + esc(t('db_ask_ph', 'Ask me, or tell me what you sold')) + '">' + MF.micBtn('home-ask') +
      '<button type="button" class="btn" data-act="ask-send"' + (busy.ask ? ' disabled' : '') + '>' + esc(t('db_send', 'Send')) + ' ' + icon('arrow') + '</button></div>' +
      '<div class="actions">' +
      '<button type="button" class="btn ghost" data-act="chip" data-chip="sold">' + icon('chart') + ' ' + esc(t('db_chip_sold', 'I sold something')) + '</button>' +
      '<button type="button" class="btn ghost" data-act="chip" data-chip="scam">' + icon('shield') + ' ' + esc(t('db_chip_scam', 'Is this message real?')) + '</button>' +
      '<button type="button" class="btn ghost" data-act="chip" data-chip="fine">' + icon('scale') + ' ' + esc(t('db_chip_fine', 'Check a loan offer')) + '</button></div>' +
      '<div class="db-rules"><p>' + icon('warn') + '<span>' + esc(t('db_rule_fee', 'Real grants never ask you to pay a fee first.')) + '</span></p>' +
      '<p>' + icon('check') + '<span>' + esc(t('db_rule_decide', 'I prepare and check. You decide and you send. I never apply or accept a loan for you.')) + '</span></p>' +
      (mockMode() ? '<p class="db-grey">' + icon('help') + '<span>' + esc(t('db_device_only', 'Working on this device only')) + '</span></p>' : '') + '</div>' +
      reply + '</section>';
  }

  /* ---------- [C] goal ---------- */
  function freeCount(list, mayFit) {
    var hasPrize = list.some(function (m) { return m.program.type === 'competition'; }), hasGrant = list.some(function (m) { return m.program.type !== 'competition'; });
    var noun = hasPrize && hasGrant ? (list.length === 1 ? t('db_grant_or_prize', 'grant or prize') : t('db_grants_prizes', 'grants and prizes'))
      : hasPrize ? (list.length === 1 ? t('db_prize', 'prize') : t('db_prizes', 'prizes')) : (list.length === 1 ? t('db_grant', 'grant') : t('db_grants', 'grants'));
    var fit = mayFit ? t('db_that_may_fit', 'that may fit you') : (list.length === 1 ? t('db_that_fits', 'that fits you') : t('db_that_fit', 'that fit you'));
    return list.length + ' ' + noun + ' ' + fit;
  }
  function blockC(C) {
    var p = C.p, need = +p.amountNeeded || 0;
    if (!need) {
      return '<section class="db-c db-panel">' + head(t('db_goal', 'Your goal')) +
        '<p class="db-empty">' + esc(t('db_goal_empty', 'How much money do you need, and for what?')) + '</p>' +
        '<div class="actions">' + linkBtn('#/profile', t('db_tell_me', 'Tell me'), '', 'mic') + '</div></section>';
    }
    var about = C.unsure.indexOf('amountNeeded') >= 0 ? t('db_about', 'about') + ' ' : '';
    var purpose = p.purpose ? String(p.purpose).charAt(0).toUpperCase() + String(p.purpose).slice(1) : t('db_money_need', 'Money I need');
    function pct(v) { return Math.max(0, Math.min(100, Math.round(v / need * 100))); }
    // Free money: the largest single grant or prize. Never summed.
    var q = C.free.filter(function (m) { return m.status === 'qualifies'; }), mayFit = false;
    if (!q.length) { q = C.free.filter(function (m) { return m.status === 'likely'; }); mayFit = q.length > 0; }
    var big = q.slice().sort(function (a, b) { return (b.program.amountMax || 0) - (a.program.amountMax || 0); })[0];
    var freeRow;
    if (big) {
      var isComp = big.program.type === 'competition';
      freeRow = '<div class="db-goal-row"><div class="db-goal-label"><b>' + esc(t('db_free_money', 'Free money (no payback)')) + '</b></div>' +
        '<div class="db-goal-bar"><div class="db-bar green"><span style="width:' + pct(big.program.amountMax) + '%"></span></div>' +
        '<p class="db-goal-note"><b>' + esc(t('db_up_to', 'up to')) + ' ' + esc(kes(big.program.amountMax)) + '</b>, ' +
        esc(isComp ? t('db_prize_not', 'Prize, not guaranteed') : t('db_if_approved', 'if approved')) +
        ' <span class="meta">' + esc(t('db_from', 'from')) + ' 1 ' + esc(t('db_of', 'of')) + ' ' + esc(freeCount(q, mayFit)) + '</span></p></div></div>';
    } else {
      freeRow = '<div class="db-goal-row"><div class="db-goal-label"><b>' + esc(t('db_free_money', 'Free money (no payback)')) + '</b></div>' +
        '<div class="db-goal-bar"><div class="db-bar green"><span style="width:0%"></span></div>' +
        '<p class="db-goal-note">' + esc(t('db_no_free', 'No free money fits yet. I check every night.')) + '</p></div></div>';
    }
    var loanRow = '';
    var bigLoan = C.loans.slice().sort(function (a, b) { return (b.program.amountMax || 0) - (a.program.amountMax || 0); })[0];
    if (bigLoan) {
      var a = C.cost(bigLoan.program);
      loanRow = '<div class="db-goal-row"><div class="db-goal-label"><b>' + esc(t('db_loans_label', 'Loans (you must pay back)')) + '</b></div>' +
        '<div class="db-goal-bar"><div class="db-bar blue"><span style="width:' + pct(bigLoan.program.amountMax) + '%"></span></div>' +
        '<p class="db-goal-note"><b>' + esc(t('db_up_to', 'up to')) + ' ' + esc(kes(bigLoan.program.amountMax)) + '</b>' +
        (a ? '. ' + esc(t('db_if_borrow', 'If you borrow')) + ' ' + esc(kes(a.principal)) + ', ' + esc(t('db_pay_back_about', 'you would pay back about')) + ' <b>' + esc(kes(a.totalRepaid)) + '</b>.' : '') + '</p></div></div>';
    }
    var acts = linkBtn('#/results', t('db_see_free', 'See free money'), 'ghost', 'leaf') + (C.loans.length >= 2 ? linkBtn('#/compare', t('db_compare_loans', 'Compare loans'), 'info', 'scale') : '');
    return '<section class="db-c db-panel">' +
      head(purpose + ': ' + about + kes(need), more('#/profile', t('db_change_goal', 'Change my goal'))) +
      freeRow + loanRow + '<div class="actions">' + acts + '</div></section>';
  }

  /* ---------- [D] money that fits you ---------- */
  var TYPE_BADGE = {
    grant: ['db_badge_grant', 'Grant: no payback', 'green', 'leaf'],
    competition: ['db_badge_prize', 'Prize: not guaranteed', 'green', 'star'],
    microloan: ['db_badge_loan', 'Loan: you pay back', 'blue', 'money'],
    crowdfunded_loan: ['db_badge_cloan', 'Crowdfunded loan: you pay back', 'blue', 'agents']
  };
  function typeBadge(pr) {
    var b = TYPE_BADGE[pr.type] || (isLoan(pr) ? TYPE_BADGE.microloan : TYPE_BADGE.grant);
    return '<span class="badge db-type ' + b[2] + '">' + icon(b[3]) + esc(t(b[0], b[1])) + '</span>';
  }
  function typeWord(pr) { var b = TYPE_BADGE[pr.type] || (isLoan(pr) ? TYPE_BADGE.microloan : TYPE_BADGE.grant); return t(b[0], b[1]); }
  function amountText(pr) { return pr.amountMin && pr.amountMax && pr.amountMin !== pr.amountMax ? kes(pr.amountMin) + ' ' + t('db_to', 'to') + ' ' + kes(pr.amountMax) : kes(pr.amountMax || pr.amountMin || 0); }
  function sourceText(m) {
    var pr = m.program;
    var who = m.source === 'agent server' ? t('db_src_server', 'Matcher on the agent server') : t('db_src_device', 'Matcher on this device');
    return who + (pr.provider ? ', ' + pr.provider : '');
  }
  var LIGHT = { green: ['check', 'db_fits_sales', 'Fits your sales'], yellow: ['warn', 'db_careful', 'Careful'], red: ['x', 'db_too_heavy', 'Too heavy'] };
  function moneyCard(m, C, serverIds) {
    var pr = m.program, s = C.s, loan = isLoan(pr), d = daysLeft(pr.deadline);
    var isSaved = C.saved.indexOf(pr.id) >= 0;
    var isNew = prevIds && serverIds[pr.id] && prevIds.indexOf(pr.id) < 0;
    var draft = C.drafts[pr.id];
    var lv = pr.lastVerified, stale = lv && daysLeft(lv) != null && daysLeft(lv) < -30;
    var tags = typeBadge(pr) + '<span class="badge sample">' + esc(t('sample', 'Sample')) + '</span>' +
      '<span class="badge ' + (m.status === 'qualifies' ? 'ok' : 'caution') + '">' + icon(m.status === 'qualifies' ? 'check' : 'help') + esc(m.status === 'qualifies' ? t('db_fits_you', 'Fits you') : t('db_may_fit', 'May fit you')) + '</span>' +
      (isNew ? '<span class="badge info">' + esc(t('db_new', 'New')) + '</span>' : '');
    var dl = d == null ? '' : d < 0 ? '<span class="db-dl closed">' + esc(t('db_closed', 'Closed')) + '</span>'
      : '<span class="db-dl' + (d <= 7 ? ' soon' : '') + '">' + (d <= 7 ? icon('warn') + esc(t('db_soon', 'Soon')) + ': ' : '') + esc(daysLeftText(d)) + '</span>';
    var h = '<article class="db-money ' + (loan ? 'loan' : 'free') + '">' +
      '<div class="badges">' + tags + '</div>' +
      '<div class="db-money-top"><div class="db-money-name"><h3><a href="#/program/' + esc(pr.id) + '">' + esc(pr.name) + '</a></h3><p class="meta">' + esc(pr.provider || '') + '</p></div>' +
      '<div class="db-money-amt"><b>' + esc(amountText(pr)) + '</b>' + dl + '</div></div>' +
      (m.reason ? '<p class="db-reason">' + esc(m.reason) + '</p>' : '');
    var sayParts = [typeWord(pr), pr.name, amountText(pr), m.reason || ''];
    if (loan) {
      var a = C.cost(pr);
      if (a) {
        var lim = s.limits || {};
        var above = (lim.maxWeekly && +lim.maxWeekly < a.weeklyEquivalent) || (lim.maxRate && +lim.maxRate < a.realYearlyPct);
        var weekly = kes(a.weeklyEquivalent) + ' ' + t('db_each_week', 'each week');
        if (a.shareOfWeeklySales == null || !C.dailySales) {
          h += '<p class="db-loan-big">' + esc(weekly) + '</p><p class="db-loan-line"><a href="#/sales">' + esc(t('db_add_sales_fit', 'Add your sales to see if this fits')) + '</a></p>';
          sayParts.push(weekly);
        } else {
          var days = Math.round(a.weeklyEquivalent / C.dailySales);
          var about = t('db_about', 'about') + ' '; // her sales are rough in any case, so the days are always 'about'
          var daysTxt = days < 1 ? t('db_less_day', 'less than 1 day') : about + plural(days, t('db_day', 'day'), t('db_days', 'days'));
          var L = LIGHT[a.level] || LIGHT.yellow;
          h += '<p class="db-loan-big">' + esc(weekly) + ' = ' + esc(daysTxt) + ' ' + esc(t('db_of_sales', 'of your sales')) + ' <span class="meta">(' + esc(String(Math.round(a.shareOfWeeklySales))) + '%)</span></p>' +
            '<p class="db-light ' + a.level + '"><span class="db-sq">' + icon(L[0]) + '</span><b>' + esc(t(L[1], L[2])) + '</b>' +
            (a.level === 'red' ? '<span>' + esc(t('db_more_than_repay', 'This could be more than you can repay.')) + '</span>' : '') + '</p>';
          sayParts.push(weekly, t(L[1], L[2]));
        }
        h += '<p class="db-loan-line">' + esc(t('db_real_cost', 'Real yearly cost')) + ' <b>' + esc(String(a.realYearlyPct)) + '%</b>' +
          (Math.abs(a.realYearlyPct - a.quotedYearlyPct) > 1 ? ' <span class="meta">(' + esc(t('db_lender_says', 'lender says')) + ' ' + esc(String(a.quotedYearlyPct)) + '%)</span>' : '') +
          ' <span class="meta">' + esc(t('db_for', 'for')) + ' ' + esc(kes(a.principal)) + '</span>' +
          (above ? ' <span class="badge danger">' + icon('x') + esc(t('db_above_limit', 'Above your limit')) + '</span>' : '') + '</p>' +
          (a.flags && a.flags[0] ? '<p class="db-flag">' + icon('warn') + '<span>' + esc(a.flags[0]) + '</span></p>' : '');
      }
    }
    if (draft) h += '<p class="db-draft">' + icon('doc') + '<span>' + esc(t('db_app_started', 'Application started: step')) + ' ' + ((+draft.step || 0) + 1) + '</span></p>';
    h += '<p class="db-src">' + esc(t('db_checked_word', 'Checked')) + ' ' + esc(ago(lv) || t('db_unknown', 'date unknown')) + (lv ? ' (' + esc(lv) + ')' : '') +
      (stale ? ' <b class="db-stale">' + esc(t('db_out_of_date', 'May be out of date')) + '</b>' : '') +
      ' - ' + esc(t('db_source', 'Source')) + ': ' + esc(sourceText(m)) + '</p>';
    h += '<div class="actions">' + linkBtn('#/program/' + pr.id, t('db_open', 'Open'), loan ? 'info' : '') +
      (loan ? linkBtn('#/afford?id=' + pr.id, t('db_check_cost', 'Check the cost'), 'ghost') : linkBtn('#/apply/' + pr.id, t('db_prepare', 'Prepare'), 'ghost', 'doc')) +
      '<button type="button" class="btn ghost" data-act="save" data-id="' + esc(pr.id) + '" aria-pressed="' + isSaved + '">' + icon('star') + ' ' + esc(isSaved ? t('db_saved', 'Saved') : t('db_save', 'Save')) + '</button>' +
      listenBtn(sayParts.filter(Boolean).join('. ')) + '</div></article>';
    return h;
  }
  function blockD(C) {
    var p = C.p, M = C.M;
    var title = t('db_money_fits', 'Money that fits you');
    if (!M.length) {
      if (!p.town || !p.businessType) {
        return '<section class="db-d db-panel">' + head(title) + '<p class="db-empty">' + esc(t('db_no_fit_details', 'No programs fit yet. Add your town and what you sell so I can look.')) + '</p>' +
          '<div class="actions">' + linkBtn('#/profile', t('db_add_details', 'Add details'), '', 'user') + '</div></section>';
      }
      var J = jobs(), last = J && J.rematch && J.rematch.last_run_at ? ago(J.rematch.last_run_at) : t('db_today', 'today');
      return '<section class="db-d db-panel">' + head(title) + '<p class="db-empty">' + esc(t('db_nothing_today', 'Nothing fits today. I look again every night')) + ' (' + esc(t('db_last_check', 'last check')) + ': ' + esc(last) + ').</p>' +
        '<div class="actions"><button type="button" class="btn" data-act="refresh"' + (busy.refresh ? ' disabled' : '') + '>' + icon('results') + ' ' + esc(busy.refresh ? t('db_looking', 'Looking...') : t('db_look_again', 'Look again now')) + '</button></div></section>';
    }
    var free = C.free.slice().sort(function (a, b) {
      var s = (a.status === 'qualifies' ? 0 : 1) - (b.status === 'qualifies' ? 0 : 1);
      if (s) return s;
      var da = daysLeft(a.program.deadline), db = daysLeft(b.program.deadline);
      return (da == null || da < 0 ? 1e9 : da) - (db == null || db < 0 ? 1e9 : db);
    });
    var loans = C.loans.slice().sort(function (a, b) { var x = C.cost(a.program), y = C.cost(b.program); return (x ? x.realYearlyPct : 1e9) - (y ? y.realYearlyPct : 1e9); });
    var top = free.concat(loans).slice(0, 3);
    var serverIds = {};
    arr(MF.wire && MF.wire.serverMatches).forEach(function (x) { if (x && x.program_id) serverIds[x.program_id] = 1; });
    var anyLoan = top.some(function (m) { return isLoan(m.program); });
    return '<section class="db-d db-panel">' + head(title, more('#/results', t('db_see_all', 'See all') + ' ' + M.length)) +
      '<div class="db-money-list">' + top.map(function (m) { return moneyCard(m, C, serverIds); }).join('') + '</div>' +
      '<p class="db-foot">' + esc(t('db_sort_note', 'Free money first, then loans from lowest cost. This is a comparison, not advice.')) + '</p>' +
      (anyLoan ? '<p class="db-foot">' + esc(t('db_debt_note', 'A loan is a debt. Borrowing from more than one lender at once is risky.')) + '</p>' : '') +
      '</section>';
  }

  /* ---------- [E] coming up ---------- */
  function blockE(C) {
    var s = C.s, rows = [];
    arr(s.reminders).forEach(function (r) {
      var d = daysLeft(r.date);
      if (d != null && d >= 0 && d <= 30) rows.push({ d: d, icon: 'bell', label: r.title || t('db_reminder', 'Reminder'), btn: t('db_open', 'Open'), href: '#/reminders' });
    });
    C.followed.forEach(function (pr) {
      var d = daysLeft(pr.deadline), draft = C.drafts[pr.id];
      var unfinished = draft && (+draft.step || 0) < APPLY_STEPS - 1;
      if (unfinished) {
        if (d != null && (d < 0 || d > 30)) return;
        rows.push({ d: d, icon: 'doc', label: t('db_app_for', 'Application for') + ' ' + pr.name + ': ' + t('db_step', 'step') + ' ' + ((+draft.step || 0) + 1) + ' ' + t('db_of', 'of') + ' ' + APPLY_STEPS, btn: t('db_continue', 'Continue'), href: '#/apply/' + pr.id });
      } else if (d != null && d >= 0 && d <= 30) {
        rows.push({ d: d, icon: 'bell', label: pr.name + ' ' + t('db_closes', 'closes'), btn: t('db_open', 'Open'), href: '#/program/' + pr.id });
      }
    });
    rows.sort(function (a, b) { return (a.d == null ? 1e9 : a.d) - (b.d == null ? 1e9 : b.d); });
    var paperRow = null;
    if (C.missingPapers.length) {
      paperRow = { d: null, icon: 'camera', label: plural(C.missingPapers.length, t('db_paper_missing', 'paper missing'), t('db_papers_missing', 'papers missing')) + ': ' + C.missingPapers.slice(0, 2).map(paperName).join(', '), btn: t('db_add_photo', 'Add photo'), href: '#/papers' };
    }
    rows = rows.slice(0, paperRow ? 3 : 4);
    if (paperRow) rows.push(paperRow);
    var J = jobs(), dj = J && J.deadline_check;
    var foot = (!mockMode() && dj && dj.last_run_at) ? t('db_deadline_ran', 'Deadline check ran') + ' ' + when(dj.last_run_at) : t('db_check_daily', 'I check deadlines every day.');
    var body;
    if (!rows.length) {
      body = '<p class="db-empty">' + esc(t('db_nothing_due', 'Nothing due. Save a program and I will remind you before it closes.')) + '</p>';
      var nextM = C.M.map(function (m) { return { pr: m.program, d: daysLeft(m.program.deadline) }; }).filter(function (x) { return x.d != null && x.d >= 0; }).sort(function (a, b) { return a.d - b.d; })[0];
      if (nextM) body += '<p class="db-next-due">' + esc(t('db_next', 'Next')) + ': ' + esc(nextM.pr.name) + ' ' + esc(t('db_closes', 'closes')) + ' ' + esc(inDays(nextM.d).toLowerCase()) + '.</p>' +
        '<div class="actions">' + linkBtn('#/program/' + nextM.pr.id, t('db_open', 'Open'), 'ghost') + linkBtn('#/reminders', t('db_add_payment', 'Add a payment date'), 'ghost', 'plus') + '</div>';
    } else {
      body = '<ul class="db-rows">' + rows.map(function (r) {
        var cls = r.d != null && r.d <= 2 ? ' red' : r.d != null && r.d <= 7 ? ' bold' : '';
        return '<li class="db-row' + cls + '"><span class="db-when">' + icon(r.icon) + '<span>' + esc(r.d == null ? t('db_any_time', 'Any time') : inDays(r.d)) + '</span>' + (r.d != null && r.d <= 2 ? '<small>' + esc(t('db_soon', 'Soon')) + '</small>' : '') + '</span>' +
          '<span class="db-row-label">' + esc(r.label) + '</span>' +
          '<a class="btn ghost" href="' + esc(r.href) + '">' + esc(r.btn) + '</a></li>';
      }).join('') + '</ul>';
    }
    return '<section class="db-e db-panel">' + head(t('db_coming_up', 'Coming up'), more('#/reminders', t('db_see_all', 'See all'))) + body +
      '<p class="db-src">' + esc(foot) + '</p></section>';
  }

  /* ---------- [F] papers ---------- */
  function blockF(C) {
    var pick = null;
    var withDraft = C.draftIds.map(progById).filter(Boolean)[0];
    var savedP = C.saved.map(function (id) { var m = C.M.filter(function (x) { return x.program.id === id; })[0]; return m ? m.program : progById(id); }).filter(Boolean)[0];
    var grant = C.M.filter(function (m) { return m.status === 'qualifies' && m.program.type === 'grant'; })[0];
    pick = withDraft || savedP || (grant && grant.program) || null;
    if (!pick) {
      return '<section class="db-f db-panel">' + head(t('db_papers', 'Papers')) + '<p class="db-empty">' + esc(t('db_choose_prog', 'Choose a program to see which papers it needs.')) + '</p>' +
        '<div class="actions">' + linkBtn('#/results', t('db_see_matches_btn', 'See matches'), 'ghost') + '</div></section>';
    }
    var title = t('db_papers_for', 'Papers for') + ' ' + pick.name;
    if (!C.papers.length) {
      return '<section class="db-f db-panel">' + head(title) + '<p class="db-empty">' + esc(t('db_most_ask_id', 'Most programs ask for an ID. Take a photo of yours.')) + '</p>' +
        '<div class="actions">' + linkBtn('#/papers', t('db_add_photo', 'Add photo'), '', 'camera') + '</div></section>';
    }
    var req = arr(pick.requiredDocuments);
    var items = req.map(function (r) {
      var have = C.papers.some(function (pp) { return pp && pp.status === 'have' && paperMatches(r, pp); });
      return { name: r, have: have };
    });
    var n = items.filter(function (x) { return x.have; }).length;
    var route = pick.applyRoute === 'field_partner' && pick.fieldPartner
      ? pick.fieldPartner + (pick.office && pick.office.address ? ', ' + pick.office.address : '')
      : (pick.provider ? pick.provider + ' (' + t('db_direct', 'directly') + ')' : t('db_direct', 'directly'));
    return '<section class="db-f db-panel">' + head(title) +
      '<p class="db-big-line"><b>' + n + ' ' + esc(t('db_of', 'of')) + ' ' + req.length + '</b> ' + esc(t('db_ready', 'ready')) + '</p>' +
      (req.length ? '<div class="db-bar green thin"><span style="width:' + Math.round(100 * n / req.length) + '%"></span></div>' : '') +
      '<ul class="db-docs">' + items.map(function (x) {
        return '<li class="' + (x.have ? 'have' : 'miss') + '"><span class="db-sq">' + (x.have ? icon('check') : '') + '</span><span class="db-doc-name">' + esc(x.name) + '</span><b>' + esc(x.have ? t('db_have', 'Have') : t('db_missing', 'Missing')) + '</b></li>';
      }).join('') + '</ul>' +
      '<p class="db-src">' + esc(t('db_apply_at', 'Apply at')) + ' ' + esc(route) + '. ' + esc(t('db_send_yourself', 'You send it yourself.')) + '</p>' +
      '<div class="actions">' + linkBtn('#/papers', t('db_add_paper', 'Add a paper'), 'ghost', 'camera') +
      (C.drafts[pick.id] ? linkBtn('#/apply/' + pick.id, t('db_continue', 'Continue'), '', 'arrow') : '') + '</div></section>';
  }

  /* ---------- [G] sales this week ---------- */
  function blockG(C) {
    var s = C.s, sales = arr(s.sales), t0 = today0();
    var days = [];
    for (var i = 6; i >= 0; i--) { var d = new Date(t0); d.setDate(d.getDate() - i); days.push({ key: ymd(d), date: d, sold: 0 }); }
    var sold = 0, spent = 0, ym = ymd(t0).slice(0, 7), monthDays = {};
    sales.forEach(function (x) {
      if (!x) return;
      var k = String(x.date || '').slice(0, 10);
      if (k.slice(0, 7) === ym) monthDays[k] = 1;
      var day = days.filter(function (dd) { return dd.key === k; })[0];
      if (!day) return;
      if (x.type === 'expense') spent += +x.amount || 0; else { sold += +x.amount || 0; day.sold += +x.amount || 0; }
    });
    var max = Math.max.apply(null, days.map(function (d) { return d.sold; }).concat([1]));
    var INI = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    var bars = '<div class="db-week" role="img" aria-label="' + esc(t('db_week_bars', 'Sales for each of the last 7 days')) + '">' + days.map(function (d) {
      var h = d.sold ? Math.max(6, Math.round(d.sold / max * 100)) : 0;
      return '<div class="db-day' + (d.key === ymd(t0) ? ' today' : '') + '" title="' + esc(d.key + ': ' + kes(d.sold)) + '"><div class="db-day-bar"><span style="height:' + h + '%"></span></div><small>' + INI[d.date.getDay()] + '</small></div>';
    }).join('') + '</div>';
    var hasAny = sales.length > 0;
    var stats = '<div class="db-sales-stats">' +
      '<div><span class="db-stat-label">' + esc(t('db_sold_week', 'Sold this week')) + '</span><b class="db-stat-big">' + esc(kes(sold)) + '</b></div>' +
      (C.weeklySales ? '<div><span class="db-stat-label">' + esc(t('db_normal_week', 'A normal week')) + '</span><b class="db-stat-mid">' + esc(t('db_about', 'about')) + ' ' + esc(kes(Math.round(C.weeklySales / 100) * 100)) + '</b></div>' : '') +
      '<div><span class="db-stat-label">' + esc(t('db_spent', 'Spent')) + '</span><b class="db-stat-mid">' + esc(kes(spent)) + '</b></div></div>';
    var add = '<div class="db-quick"><label for="home-sale-amount" class="db-sr">' + esc(t('db_amount', 'Amount') + ' (' + curSym() + ')') + '</label>' +
      '<div class="db-field"><input id="home-sale-amount" inputmode="numeric" autocomplete="off" placeholder="' + esc(t('db_amount', 'Amount') + ' (' + curSym() + ')') + '"' + (pendingSale != null ? ' value="' + esc(String(pendingSale)) + '"' : '') + '>' + MF.micBtn('home-sale-amount') +
      '<button type="button" class="btn" data-act="sale">' + icon('plus') + ' ' + esc(t('db_add_sale', 'Add sale')) + '</button>' +
      '<button type="button" class="btn ghost" data-act="expense">' + esc(t('db_add_expense', 'Add expense')) + '</button></div>' +
      (saleHint ? '<p class="db-hint">' + esc(saleHint) + '</p>' : '') + '</div>';
    return '<section class="db-g db-panel" id="db-sales">' + head(t('db_sales_week', 'My sales this week'), more('#/sales', t('db_see_record', 'See my record'))) +
      (hasAny ? '<div class="db-sales">' + stats + bars + '</div>' : '<p class="db-empty">' + esc(t('db_sales_empty', 'Tell me what you sold today. One number is enough. Lenders like to see a record.')) + '</p>') +
      add + '<p class="db-src">' + esc(t('db_self_reported', 'Self-reported. Days written down this month')) + ': ' + Object.keys(monthDays).length + '</p></section>';
  }

  /* ---------- [H] what your agent did ---------- */
  function blockH(C) {
    var s = C.s, J = jobs();
    var runs = arr(s.runs).filter(function (r) { return r && r.startedAt; }).sort(function (a, b) { return String(b.startedAt).localeCompare(String(a.startedAt)); }).slice(0, 3);
    var lines = runs.map(function (r) { return '<li><b>' + esc(agentName(r.agent)) + '</b> ' + esc(r.label || '') + ' <span class="meta">(' + esc(ago(r.startedAt)) + ')</span></li>'; });
    var JOBN = { program_refresh: 'scout', rematch: 'matching', deadline_check: 'deadline' };
    if (J) Object.keys(JOBN).forEach(function (k) {
      if (J[k] && J[k].last_summary) lines.push('<li><b>' + esc(agentName(JOBN[k])) + '</b>: ' + esc(J[k].last_summary) + (J[k].last_run_at ? ' <span class="meta">(' + esc(ago(J[k].last_run_at)) + ')</span>' : '') + '</li>');
    });
    var on = online();
    var status = '<span class="db-status ' + (on ? 'on' : 'off') + '"><span class="db-dot"></span>' + esc(on ? t('db_online', 'Online') : t('db_offline', 'Offline')) + '</span> ' +
      esc(on ? (MF.api.mode === 'live' ? t('db_live', 'Live') : t('db_practice', 'Practice mode: sample answers')) : t('db_device_only', 'Working on this device only')) + '.';
    var pr = J && J.program_refresh;
    var checks = (pr && pr.enabled !== false && (pr.last_run_at || pr.next_run_at))
      ? (pr.last_run_at ? t('db_prog_checked', 'Programs last checked') + ' ' + when(pr.last_run_at) : t('db_prog_not_yet', 'Programs not checked yet')) + (pr.next_run_at ? ', ' + t('db_next_check', 'next check') + ' ' + when(pr.next_run_at) : '') + '.'
      : t('db_auto_off', 'Automatic checks are off. I only look when you ask.');
    var notes = 0;
    try { notes = arr(MF.memoryNotes && MF.memoryNotes()).length; } catch (e) { notes = 0; }
    var body = lines.length ? '<ul class="db-did">' + lines.join('') + '</ul>'
      : '<p class="db-empty">' + esc(s.profileConfirmed ? t('db_no_runs', 'No checks to show yet. Press "Check for new programs now" to start one.') : t('db_not_run', 'Your agent has not run yet. It starts when your profile is ready.')) + '</p>';
    return '<section class="db-h">' + head(t('db_agent_did', 'What your agent did')) + body +
      '<p class="db-status-line">' + status + ' ' + esc(checks) + '</p>' +
      '<p class="db-status-line"><a href="#/memory">' + esc(t('db_remember', 'I remember')) + ' ' + plural(notes, t('db_thing', 'thing'), t('db_things', 'things')) + ' ' + esc(t('db_about_you', 'about you')) + '</a></p>' +
      '<div class="actions">' +
      '<button type="button" class="btn ghost" data-act="refresh"' + (busy.refresh ? ' disabled' : '') + '>' + icon('results') + ' ' + esc(busy.refresh ? t('db_looking', 'Looking...') : t('db_check_new', 'Check for new programs now')) + '</button>' +
      linkBtn('#/agents', t('db_see_agents', 'See agents at work'), 'ghost', 'agents') +
      (lines.length || s.profileConfirmed ? '' : linkBtn('#/profile', t('db_open_profile', 'Open my profile'), 'ghost', 'user')) + '</div>' +
      '<p class="db-foot">' + esc(t('db_footer_real', 'Real programs, checked on their official pages on 2026-12-04. Confirm details on the official site before applying. This compares options. It is not financial advice.')) + '</p></section>';
  }

  /* ---------- render ---------- */
  function render() {
    var s = S();
    if (prevVisit === null) {
      prevVisit = +s.lastVisitAt || 0;
      s.lastVisitAt = Date.now();
      if (MF.save) MF.save();
    }
    if (!s.profile) return '<div class="db">' + blockSetup() + '</div>';
    var C = compute();
    var mid = C.M.length
      ? '<div class="db-grid"><div class="db-col">' + blockD(C) + '</div><div class="db-col">' + blockE(C) + blockF(C) + '</div></div>'
      : blockD(C) + '<div class="db-grid even"><div class="db-col">' + blockE(C) + '</div><div class="db-col">' + blockF(C) + '</div></div>';
    var html = '<div class="db">' + blockA(C) + blockB() + blockC(C) + mid +
      blockG(C) + blockH(C) + '</div>';
    prevIds = C.M.map(function (m) { return m.program.id; });
    return html;
  }

  function rerender() { var y = window.scrollY; MF.render(); window.scrollTo(0, y); }

  /* ---------- actions ---------- */
  function undoToast(entry, label) {
    var old = document.querySelectorAll('.db-undo, .toast');
    for (var i = 0; i < old.length; i++) if (old[i].parentNode) old[i].parentNode.removeChild(old[i]);
    var el = document.createElement('div');
    el.className = 'db-undo'; el.setAttribute('role', 'status');
    el.innerHTML = '<span>' + esc(label) + '</span><button type="button" class="btn ghost">' + esc(t('db_undo', 'Undo')) + '</button>';
    document.body.appendChild(el);
    var timer = setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 6000);
    el.querySelector('button').onclick = function () {
      clearTimeout(timer);
      if (el.parentNode) el.parentNode.removeChild(el);
      MF.state.sales = arr(MF.state.sales).filter(function (x) { return x !== entry; });
      MF.save(); rerender();
      MF.toast(t('db_removed', 'Removed'));
    };
  }
  function addEntry(type) {
    var inp = document.getElementById('home-sale-amount');
    var amount = Math.round(+String((inp && inp.value) || (pendingSale != null ? pendingSale : '')).replace(/[^\d]/g, '') || 0);
    if (!(amount > 0)) {
      saleHint = t('db_type_amount', 'Type the amount in numbers');
      rerender();
      var ni = document.getElementById('home-sale-amount'); if (ni) ni.focus();
      return;
    }
    saleHint = ''; pendingSale = null;
    var entry = { id: 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1000), date: ymd(new Date()), type: type, amount: amount, note: 'Added on the dashboard' };
    MF.state.sales = arr(MF.state.sales).concat([entry]);
    MF.save(); rerender();
    undoToast(entry, t('db_added', 'Added') + ' ' + kes(amount) + ' ' + (type === 'sale' ? t('db_sale_word', 'sale') : t('db_expense_word', 'expense')));
  }
  function doRefresh() {
    if (busy.refresh) return;
    if (!MF.wire || !MF.wire.refreshMatches) { MF.toast(t('db_no_server', 'I could not reach the server. I will try again later.')); return; }
    busy.refresh = true; rerender();
    MF.wire.refreshMatches(true).then(function (r) {
      busy.refresh = false;
      if (onHome()) rerender();
      MF.toast(r ? t('db_checked_now', 'Checked. Your list is up to date.') : t('db_no_server', 'I could not reach the server. I will try again later.'));
    }, function () { busy.refresh = false; if (onHome()) rerender(); MF.toast(t('db_no_server', 'I could not reach the server. I will try again later.')); });
  }
  function onHome() { return /^#\/home\/?$/.test(location.hash || ''); }
  function safeAction(a) {
    if (!a) return null;
    var r = String(a.route || a.hash || a.href || '');
    if (/^\/[^\/]/.test(r)) r = '#' + r;
    if (!/^#\/[A-Za-z0-9_\-\/?=&.%]*$/.test(r)) return null;
    return { label: String(a.label || r), href: r };
  }
  function ask() {
    var inp = document.getElementById('home-ask');
    var text = ((inp && inp.value) || '').trim();
    if (!text || busy.ask) return;
    var m = text.match(/^(?:i\s+)?sold\s+(?:kes\s*)?([\d,]+)/i) || text.match(/nimeuza\s+(?:kes\s*)?([\d,]+)/i);
    if (m) {
      pendingSale = +m[1].replace(/,/g, '') || null;
      lastReply = null;
      rerender();
      return;
    }
    pendingSale = null;
    var chat = arr(MF.state.chat).filter(function (x) { return !x.pending; });
    chat.push({ from: 'me', text: text });
    MF.state.chat = chat.slice(-50);
    MF.save();
    var convo = MF.state.chat.map(function (x) {
      var plain = x.from === 'agent' ? String(x.text || '').replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'") : String(x.text || '');
      // api.agentChat reads {from, text}; {role, content} is kept for any other reader.
      return { from: x.from, text: plain, role: x.from === 'agent' ? 'assistant' : 'user', content: plain };
    });
    var fail = function () {
      lastReply = { text: t('db_cannot_reach', 'I cannot reach the server now. Your question is saved in chat.'), actions: [], offline: true };
      busy.ask = false; if (onHome()) rerender();
    };
    if (!MF.wire || !MF.wire.chat) { fail(); return; }
    busy.ask = true; lastReply = null; rerender();
    MF.wire.chat(convo).then(function (r) {
      if (!r || !r.reply) { fail(); return; }
      busy.ask = false;
      lastReply = { text: String(r.reply), actions: arr(r.actions).map(safeAction).filter(Boolean).slice(0, 3), source: r.source === 'agent server' ? t('db_src_agent', 'your agent on the agent server') : '' };
      var c2 = arr(MF.state.chat).filter(function (x) { return !x.pending; });
      c2.push({ from: 'agent', source: r.source || '', text: esc(r.reply).replace(/\n/g, '<br>') });
      MF.state.chat = c2.slice(-50);
      MF.save();
      if (onHome()) rerender();
    }, fail);
  }
  function answerSave(field) {
    var inp = document.getElementById('db-answer-in');
    var raw = ((inp && inp.value) || '').trim();
    if (!raw) { MF.toast(t('db_type_answer', 'Type or say your answer first')); return; }
    var val = NUMERIC[field] ? +raw.replace(/[^\d]/g, '') : raw;
    if (NUMERIC[field] && !(val > 0)) { MF.toast(t('db_type_amount', 'Type the amount in numbers')); return; }
    var p = Object.assign({}, MF.state.profile);
    p[field] = val;
    p.uncertain = arr(p.uncertain).filter(function (f) { return f !== field; });
    MF.state.profile = p;
    MF.save();
    try { if (MF.wire && MF.wire.refreshMatches) MF.wire.refreshMatches(true).then(function () {}, function () {}); } catch (e) {}
    rerender();
    MF.toast(t('db_saved', 'Saved'));
  }

  function mount(root) {
    root.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-act]');
      if (!el || !root.contains(el)) return;
      var act = el.getAttribute('data-act');
      if (act === 'step') return; // plain link
      if (act === 'notnow') { var r = el.getAttribute('data-rule'); if (r && skipped.indexOf(r) < 0) skipped.push(r); rerender(); return; }
      if (act === 'ask-send') { ask(); return; }
      if (act === 'cancel-sale') { pendingSale = null; rerender(); return; }
      if (act === 'chip') {
        var c = el.getAttribute('data-chip');
        if (c === 'scam') MF.go('/scam');
        else if (c === 'fine') MF.go('/fineprint');
        else {
          var g = document.getElementById('db-sales'), a = document.getElementById('home-sale-amount');
          if (g && g.scrollIntoView) g.scrollIntoView({ behavior: 'smooth', block: 'center' });
          if (a) setTimeout(function () { try { a.focus({ preventScroll: true }); } catch (x) { a.focus(); } }, 300);
        }
        return;
      }
      if (act === 'sale') { addEntry('sale'); return; }
      if (act === 'expense') { addEntry('expense'); return; }
      if (act === 'save') {
        var id = el.getAttribute('data-id'), saved = arr(MF.state.saved).slice(), j = saved.indexOf(id);
        if (j >= 0) saved.splice(j, 1); else saved.push(id);
        MF.state.saved = saved; MF.save(); rerender();
        MF.toast(j >= 0 ? t('db_removed', 'Removed') : t('db_saved', 'Saved'));
        return;
      }
      if (act === 'refresh') { doRefresh(); return; }
      if (act === 'answer-save') { answerSave(el.getAttribute('data-field')); return; }
    });
    var askIn = root.querySelector('#home-ask');
    if (askIn) askIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); ask(); } });
    var ansIn = root.querySelector('#db-answer-in');
    if (ansIn) ansIn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); var b = root.querySelector('[data-act="answer-save"]'); if (b) answerSave(b.getAttribute('data-field')); }
    });
    var sale = root.querySelector('#home-sale-amount');
    if (sale) {
      sale.addEventListener('input', function () { var v = sale.value.replace(/[^\d]/g, ''); if (v !== sale.value) sale.value = v; });
      sale.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addEntry('sale'); } });
    }
  }

  MF.page('/home', { title: 'Dashboard', nav: true, auth: true, render: render, mount: mount });
})();
