(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var esc = function (s) { return MF.esc(s == null ? '' : s); };
  var S = function () { return MF.state; };
  var uid = function () { return 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1000); };
  // Page header: optional back link, h1 + one plain line, read-aloud and any extra buttons on the right.
  function head(title, desc, back, speakText, extra) {
    return (back ? MF.backLink(back[0], back[1]) : '') +
      MF.pageHead(title, desc, (extra || '') + MF.speakBtn(speakText || (title + '. ' + (desc || ''))));
  }
  var DASH = ['/home', 'Dashboard'], PROF = ['/profile', 'Profile'], SETT = ['/settings', 'Settings'];
  function src(s) { return '<p class="meta">' + t('source', 'Source') + ': ' + esc(s) + '</p>'; }
  function tile(href, icon, title, sub) {
    return '<a class="tile" href="#' + href + '">' + MF.icon(icon) + '<b>' + esc(t(title, title)) + '</b>' + (sub ? '<span class="sub">' + esc(t(sub, sub)) + '</span>' : '') + '</a>';
  }
  // Input with the microphone button inside its right edge.
  function micInput(id, attrs) {
    return '<div class="with-mic"><input id="' + id + '"' + (attrs || '') + '>' + MF.micBtn(id) + '</div>';
  }
  // .cols-2 has no bottom margin in theme.css; give it section spacing.
  var COLS_GAP = ' style="margin-bottom:32px"';

  // ---------- /me hub ----------
  var HUB = [
    ['Your business', [
      ['/profile', 'user', 'Profile', 'Your business details'],
      ['/papers', 'doc', 'My papers', 'Documents lenders ask for'],
      ['/sales', 'chart', 'My sales', 'Bookkeeper keeps your record'],
      ['/reminders', 'bell', 'Reminders', 'Deadlines and repayments'],
      ['/results', 'star', 'Saved', 'Programs you saved']
    ]],
    ['Your agent', [
      ['/chat', 'chat', 'Talk to your agent', 'Ask in your own words'],
      ['/history', 'leaf', 'History', 'What your agent did'],
      ['/sharing', 'shield', 'Sharing and privacy', 'Nothing shared unless you say yes']
    ]],
    ['Help and settings', [
      ['/settings', 'settings', 'Settings', 'Language, text size, reset'],
      ['/help', 'help', 'Help', 'Talk to a person, word list'],
      ['/learn', 'globe', 'Learn', 'Two-minute lessons'],
      ['/about', 'store', 'About', 'Who built this and how']
    ]]
  ];
  MF.page('/me', {
    title: 'Me', nav: true, auth: true,
    render: function () {
      var u = S().user || {};
      return head(t('me', 'Your account') + (u.name ? ' - ' + u.name : ''), t('meDesc', 'Everything about you and your business, in one place.'), null, 'Your account. Choose a tile.') +
        HUB.map(function (g) {
          return MF.section(t(g[0], g[0]), '<div class="grid3">' + g[1].map(function (h) { return tile(h[0], h[1], h[2], h[3]); }).join('') + '</div>', null, 'plain');
        }).join('') +
        '<p class="disclaimer">' + t('notAdvice_real', 'Real programs, checked 2026-12-04. Not financial advice.') + '</p>';
    }
  });

  // ---------- /profile ----------
  var FIELDS = [
    ['businessName', 'Business name', 'text', 'Lenders and grants need to know who you are.'],
    ['businessType', 'Kind of business', ['food', 'retail', 'tailoring', 'salon', 'repair', 'other'], 'Many programs are only for some trades.'],
    ['region', 'State', 'text', 'Some programs only serve one state.'],
    ['town', 'City', 'text', 'Helps find offices near you.'],
    ['neighborhood', 'Neighborhood', 'text', 'Some programs only serve one neighborhood or corridor.'],
    ['yearsOperating', 'Years in business', 'number', 'Many programs need at least 1 year.'],
    ['registered', 'Business registered', 'bool', 'Some grants need registration.'],
    ['monthlySales', 'Sales per month', 'number', 'Used to check how much borrowing you can afford.'],
    ['workers', 'Workers', 'number', 'Some programs support businesses that hire.'],
    ['amountNeeded', 'Amount needed', 'number', 'Matches you with the right size of program.'],
    ['purpose', 'What the money is for', 'text', 'Programs fund different things.'],
    ['hasMobileMoney', 'Uses payment apps like Zelle, Square or Cash App', 'bool', 'Some lenders look at payment app sales.'],
    ['hasBank', 'Has a business bank account', 'bool', 'Most programs pay into a bank account.'],
    ['womanOwned', 'Woman owned', 'bool', 'Some grants are for women owners.'],
    ['goals', 'Goals', 'text', 'Helps your agent find the right next step.']
  ];
  var FIELD_GROUPS = [
    ['Your business', ['businessName', 'businessType', 'region', 'town', 'neighborhood', 'yearsOperating', 'registered', 'workers']],
    ['Money', ['monthlySales', 'amountNeeded', 'purpose', 'hasMobileMoney', 'hasBank']],
    ['About you', ['womanOwned', 'goals']]
  ];
  function showVal(v, kind) {
    if (v === null || v === undefined || v === '') return '<span class="meta">' + t('notSet', 'Not set yet') + '</span>';
    if (kind === 'bool') return v ? t('yes', 'Yes') : t('no', 'No');
    return esc(v);
  }
  MF.page('/profile', {
    title: 'Profile', nav: true, auth: true,
    render: function () {
      var p = S().profile;
      if (!p) return head(t('profileT', 'Your business profile'), t('profileDesc0', 'Tell your agent about your business so it can find money for you.')) +
        '<div class="empty"><p>' + t('noProfile', 'No profile yet.') + '</p><div class="actions"><a class="btn" href="#/setup">' + MF.icon('arrow') + ' ' + t('setup', 'Set up') + '</a></div></div>';
      var unc = p.uncertain || [];
      var missing = FIELDS.filter(function (f) { var v = p[f[0]]; return v === null || v === undefined || v === '' || unc.indexOf(f[0]) >= 0; });
      var pct = Math.round(100 * (FIELDS.length - missing.length) / FIELDS.length);
      function card(f) {
        var v = p[f[0]], kind = Array.isArray(f[2]) ? 'select' : f[2];
        var input;
        if (kind === 'bool') input = '<div class="choices">' + [['true', t('yes', 'Yes')], ['false', t('no', 'No')], ['null', t('notSure', 'Not sure')]].map(function (o) {
          var on = o[0] === 'null' ? v == null : String(v) === o[0];
          return '<button type="button" class="choice' + (on ? ' on' : '') + '" data-v="' + o[0] + '">' + o[1] + '</button>';
        }).join('') + '</div>';
        else if (kind === 'select') input = '<div class="choices">' + f[2].map(function (o) { return '<button type="button" class="choice' + (v === o ? ' on' : '') + '" data-v="' + o + '">' + esc(t(o, o)) + '</button>'; }).join('') + '</div>';
        else input = '<div class="row">' +
          (kind === 'text' ? '<div class="with-mic" style="flex:1;min-width:200px"><input id="pf-' + f[0] + '" type="text" value="' + esc(v == null ? '' : v) + '">' + MF.micBtn('pf-' + f[0]) + '</div>'
            : '<input id="pf-' + f[0] + '" type="number" value="' + esc(v == null ? '' : v) + '">') +
          '<button type="button" class="btn" data-save>' + MF.icon('check') + ' ' + t('save', 'Save') + '</button></div>';
        return '<div class="card" data-field="' + f[0] + '" data-kind="' + kind + '">' +
          '<div class="pf-view" style="cursor:pointer;justify-content:space-between;align-items:center">' +
            '<div><div class="meta">' + esc(t(f[1], f[1])) + (unc.indexOf(f[0]) >= 0 ? ' <span class="badge caution">' + t('unsure', 'Unsure') + '</span>' : '') + '</div>' +
            '<b style="font-size:var(--t-lg)">' + (kind === 'number' && v != null && (f[0] === 'monthlySales' || f[0] === 'amountNeeded') ? MF.money(v) : showVal(v, kind)) + '</b></div>' +
            '<button type="button" class="btn ghost small">' + t('change', 'Change') + '</button>' +
          '</div>' +
          '<div class="pf-edit" hidden>' + input + '</div></div>';
      }
      var byKey = {};
      FIELDS.forEach(function (f) { byKey[f[0]] = f; });
      var groups = (p.memberships || []);
      var strength = '<div class="prog"><i style="width:' + pct + '%"></i></div>' +
        (missing.length ? '<p class="sub">' + t('missingWhy', 'Still missing or unsure') + ':</p><ul>' + missing.map(function (f) { return '<li><b>' + esc(t(f[1], f[1])) + '</b> - ' + esc(f[3]) + '</li>'; }).join('') + '</ul>' : '<p>' + t('complete', 'Your profile is complete.') + '</p>');
      var groupBody = (groups.length ? '<div class="stack">' + groups.map(function (g) {
          return '<div class="card"><div class="row"><b>' + esc(g.name) + '</b><span class="badge info">' + esc(String(g.groupType).replace('_', ' ')) + '</span>' + (g.borrowsThroughIt ? '<span class="badge ok">' + t('borrowsVia', 'Borrows through it') + '</span>' : '') + '</div></div>';
        }).join('') + '</div>' : '<p class="sub">' + t('noGroups', 'No groups yet. A lending circle or savings group, a cooperative or a merchants association can open more programs.') + '</p>') +
        '<label for="pf-group" style="margin-top:24px">' + t('groupName', 'Group name') + '</label>' +
        '<div class="row"><div class="with-mic" style="flex:1;min-width:240px"><input id="pf-group" placeholder="' + t('groupEx', 'For example: Mission Merchants Association') + '">' + MF.micBtn('pf-group') + '</div>' +
        '<button type="button" class="btn" id="pf-addgroup">' + MF.icon('plus') + ' ' + t('addGroup', 'Add group') + '</button></div>';
      return head(t('profileT', 'Your business profile'), t('profileDesc', 'What your agent knows about you. Change any line and it checks for new matches.'), null, 'Your profile. Press Change on any line to change it.') +
        MF.section(t('strength', 'Profile strength'), strength, '<span class="badge ' + (pct >= 80 ? 'ok' : 'caution') + '">' + pct + '%</span>') +
        FIELD_GROUPS.map(function (g) {
          return MF.section(t(g[0], g[0]), '<div class="grid">' + g[1].map(function (k) { return card(byKey[k]); }).join('') + '</div>', null, 'plain');
        }).join('') +
        MF.section(t('groups', 'My groups'), groupBody) +
        MF.section(t('records', 'Your records'), '<div class="grid3">' +
          tile('/history', 'leaf', 'History', 'What your agent did') +
          tile('/sharing', 'shield', 'Sharing and privacy', 'Who can see your details') +
          tile('/papers', 'doc', 'My papers', 'Documents lenders ask for') +
          tile('/sales', 'chart', 'My sales', 'Your sales record') + '</div>', null, 'plain') +
        src('What you told your agent (self-reported)');
    },
    mount: function (root) {
      function commit(field, val) {
        var p = Object.assign({}, S().profile);
        p[field] = val;
        p.uncertain = (p.uncertain || []).filter(function (x) { return x !== field; });
        if (val === null) p.uncertain.push(field);
        MF.toast(t('checkingMatches', 'Your agent is checking for new matches'));
        MF.log('Changed profile: ' + field);
        MF.set({ profile: p });
        MF.runAgents([{ agent: 'matching', label: 'Checking matches after profile change' }]);
      }
      root.querySelectorAll('[data-field]').forEach(function (c) {
        var f = c.getAttribute('data-field'), kind = c.getAttribute('data-kind');
        c.querySelector('.pf-view').onclick = function () { c.querySelector('.pf-edit').hidden = false; };
        c.querySelectorAll('.choice').forEach(function (b) {
          b.onclick = function () { var v = b.getAttribute('data-v'); commit(f, kind === 'bool' ? (v === 'null' ? null : v === 'true') : v); };
        });
        var sb = c.querySelector('[data-save]');
        if (sb) sb.onclick = function () {
          var v = c.querySelector('input').value.trim();
          commit(f, kind === 'number' ? (v === '' ? null : Number(v)) : v);
        };
      });
      var ag = root.querySelector('#pf-addgroup');
      if (ag) ag.onclick = function () {
        var n = root.querySelector('#pf-group').value.trim();
        if (!n) return MF.toast(t('typeName', 'Please type the group name'));
        var p = Object.assign({}, S().profile);
        p.memberships = (p.memberships || []).concat([{ groupType: 'savings_group', name: n, borrowsThroughIt: false }]);
        MF.toast(t('checkingMatches', 'Your agent is checking for new matches'));
        MF.set({ profile: p });
        MF.runAgents([{ agent: 'matching', label: 'Checking matches after new group' }]);
      };
    }
  });

  // ---------- /papers ----------
  var DOCS = [['id', 'Photo ID'], ['photo', 'Photo of your business'], ['mm', 'Business bank statements (3 months)'], ['group', 'Letter from your group'], ['permit', 'Business registration or license'], ['sales', 'Sales record'], ['ref', 'Reference from a customer or business group']];
  function papers() {
    var have = {};
    (S().papers || []).forEach(function (p) { have[p.id] = p.status; });
    return DOCS.map(function (d) { return { id: d[0], name: d[1], status: have[d[0]] || 'missing' }; });
  }
  MF.page('/papers', {
    title: 'My papers', nav: true, auth: true,
    render: function () {
      var list = papers(), n = list.filter(function (p) { return p.status === 'have'; }).length;
      function card(p) {
        var have = p.status === 'have';
        return '<div class="card"><div class="row" style="align-items:flex-start;flex-wrap:nowrap">' + (have ? MF.icon('check') : MF.icon('doc')) + '<b>' + esc(t(p.name, p.name)) + '</b></div>' +
          '<span class="badge ' + (have ? 'ok' : 'caution') + '">' + (have ? t('have', 'Have it') : t('missing', 'Missing')) + '</span>' +
          '<div class="actions" style="margin-top:8px"><label class="btn' + (have ? ' ghost' : '') + '">' + MF.icon('camera') + ' ' + (have ? t('retake', 'New photo') : t('takePhoto', 'Take a photo')) + '<input type="file" accept="image/*" capture="environment" data-doc="' + p.id + '" hidden></label>' +
          (have ? '<button type="button" class="btn danger" data-undo="' + p.id + '">' + MF.icon('x') + ' ' + t('remove', 'Remove') + '</button>' : '') + '</div></div>';
      }
      var miss = list.filter(function (p) { return p.status !== 'have'; }), got = list.filter(function (p) { return p.status === 'have'; });
      return head(t('papers', 'My papers'), t('papersDesc', 'Documents lenders ask for. Take a photo of each one you have. Photos stay on this device.'), DASH, 'Your papers. Take a photo of each one you have.') +
        MF.section(t('papersReady', 'How ready you are'), '<p><b>' + n + ' / ' + list.length + '</b> ' + t('ready', 'papers ready') + '</p><div class="prog"><i style="width:' + Math.round(100 * n / list.length) + '%"></i></div>') +
        (miss.length ? MF.section(t('stillMissing', 'Still missing') + ' (' + miss.length + ')', '<div class="grid">' + miss.map(card).join('') + '</div>', null, 'plain') : '') +
        (got.length ? MF.section(t('youHave', 'You have these') + ' (' + got.length + ')', '<div class="grid">' + got.map(card).join('') + '</div>', null, 'plain') : '') +
        src('Paper helper checklist from program requirements (sample)');
    },
    mount: function (root) {
      function setStatus(id, status) {
        var list = papers().map(function (p) { return p.id === id ? Object.assign({}, p, { status: status }) : p; });
        MF.set({ papers: list });
      }
      root.querySelectorAll('[data-doc]').forEach(function (inp) {
        inp.onchange = function () {
          if (!inp.files || !inp.files.length) return;
          var id = inp.getAttribute('data-doc');
          MF.confirm(t('keepPhoto', 'Keep this photo on this device only? It is not sent anywhere.'), function () {
            setStatus(id, 'have'); MF.log('Added paper: ' + id); MF.toast(t('saved', 'Saved on this device'));
          });
        };
      });
      root.querySelectorAll('[data-undo]').forEach(function (b) { b.onclick = function () { setStatus(b.getAttribute('data-undo'), 'missing'); }; });
    }
  });

  // ---------- /sales ----------
  function parseEntry(text) {
    var m = String(text).replace(/,/g, '').match(/(\d+(\.\d+)?)/);
    if (!m) return null;
    var exp = /(bought|buy|spent|paid|expense|stock|rent|nunua|lipa)/i.test(text);
    return { type: exp ? 'expense' : 'sale', amount: Number(m[1]), note: text.trim() };
  }
  MF.parseSale = parseEntry;
  function addEntry(e) {
    var s = (S().sales || []).concat([{ id: uid(), date: new Date().toISOString().slice(0, 10), type: e.type, amount: e.amount, note: e.note || '' }]);
    MF.log('Recorded ' + e.type + ' ' + MF.money(e.amount));
    MF.set({ sales: s });
  }
  MF.page('/sales', {
    title: 'My sales', nav: true, auth: true,
    render: function () {
      var all = S().sales || [], ym = new Date().toISOString().slice(0, 7);
      var month = all.filter(function (x) { return String(x.date).slice(0, 7) === ym; });
      var sold = 0, spent = 0;
      month.forEach(function (x) { if (x.type === 'sale') sold += x.amount; else spent += x.amount; });
      var name = (S().profile && S().profile.businessName) || (S().user && S().user.name) || '';
      function stat(label, v) { return '<div class="card"><div class="eyebrow">' + label + '</div><div class="amt" style="font-size:var(--t-2xl)">' + MF.money(v) + '</div></div>'; }
      var add = '<div class="cols-2">' +
        '<div><label for="sl-text">' + t('quickAdd', 'Say or type what happened') + '</label>' +
          '<div class="row"><div class="with-mic" style="flex:1;min-width:200px"><input id="sl-text" placeholder="sold 900">' + MF.micBtn('sl-text') + '</div>' +
          '<button type="button" class="btn" id="sl-add">' + MF.icon('plus') + ' ' + t('add', 'Add') + '</button></div>' +
          '<p class="hint">' + t('quickHint', 'For example "sold 900" or "bought supplies 250".') + '</p></div>' +
        '<div><label for="sl-amt">' + t('orAmount', 'Or type an amount') + '</label>' +
          '<input id="sl-amt" type="number" min="0" placeholder="' + t('amount', 'Amount') + '">' +
          '<div class="actions" style="margin-top:12px"><button type="button" class="btn ghost" data-t="sale">' + MF.icon('plus') + ' ' + t('addSale', 'Add as sale') + '</button>' +
          '<button type="button" class="btn ghost" data-t="expense">' + MF.icon('plus') + ' ' + t('addExpense', 'Add as expense') + '</button></div></div>' +
        '</div>';
      var entries = all.length ? '<div class="table-wrap"><table class="table"><thead><tr><th>' + t('date', 'Date') + '</th><th>' + t('kind', 'Kind') + '</th><th class="num">' + t('amount', 'Amount') + '</th><th>' + t('note', 'Note') + '</th><th></th></tr></thead><tbody>' +
        all.slice().reverse().map(function (x) {
          return '<tr><td>' + esc(x.date) + '</td><td><span class="badge ' + (x.type === 'sale' ? 'ok' : 'info') + '">' + (x.type === 'sale' ? t('sale', 'Sale') : t('expense', 'Expense')) + '</span></td><td class="num">' + MF.money(x.amount) + '</td><td>' + esc(x.note) + '</td>' +
            '<td style="text-align:end"><button type="button" class="btn danger small" data-del="' + x.id + '">' + MF.icon('x') + ' ' + t('remove', 'Remove') + '</button></td></tr>';
        }).join('') + '</tbody></table></div>' : '<div class="empty">' + t('noSales', 'No entries yet. Add your first sale above.') + '</div>';
      return head(t('sales', 'My sales'), t('salesDesc', 'Write down what you sell and spend. Your agent adds it up for you.'), DASH, 'Bookkeeper. Say what you sold or bought.') +
        MF.section(t('thisMonth', 'This month'), '<div class="grid3">' + stat(t('soldMonth', 'Sold'), sold) + stat(t('spentMonth', 'Spent'), spent) + stat(t('left', 'Left over'), sold - spent) + '</div>', null, 'plain') +
        MF.section(t('addEntry', 'Add an entry'), add) +
        MF.section(t('entries', 'All entries'), entries) +
        '<section class="section" id="lender-summary"><div class="section-head"><h2>' + t('lenderSummary', 'Monthly summary for a lender') + '</h2>' +
          '<div class="actions"><span class="badge caution">' + t('selfReported', 'Self-reported') + '</span><button type="button" class="btn ghost" id="sl-print">' + MF.icon('doc') + ' ' + t('print', 'Print') + '</button></div></div>' +
          '<table class="fp"><tr><th>' + t('business', 'Business') + '</th><td>' + esc(name) + '</td></tr><tr><th>' + t('month', 'Month') + '</th><td>' + ym + '</td></tr>' +
          '<tr><th>' + t('sales', 'Sales') + '</th><td>' + MF.money(sold) + '</td></tr><tr><th>' + t('expenses', 'Expenses') + '</th><td>' + MF.money(spent) + '</td></tr>' +
          '<tr><th>' + t('net', 'Net') + '</th><td>' + MF.money(sold - spent) + '</td></tr><tr><th>' + t('entries', 'Entries') + '</th><td>' + month.length + '</td></tr></table>' +
          '<p class="meta" style="margin-top:16px">' + t('selfNote', 'Recorded by the owner in MicroFind. Not verified by a bank.') + '</p></section>' +
        src('Your own entries, totals computed on this device');
    },
    mount: function (root) {
      root.querySelector('#sl-add').onclick = function () {
        var e = parseEntry(root.querySelector('#sl-text').value);
        if (!e) return MF.toast(t('noNumber', 'Please include an amount, like "sold 900"'));
        addEntry(e);
      };
      root.querySelectorAll('[data-t]').forEach(function (b) {
        b.onclick = function () {
          var a = Number(root.querySelector('#sl-amt').value);
          if (!a || a <= 0) return MF.toast(t('enterAmount', 'Please enter an amount'));
          addEntry({ type: b.getAttribute('data-t'), amount: a, note: '' });
        };
      });
      root.querySelectorAll('[data-del]').forEach(function (b) {
        b.onclick = function () { var id = b.getAttribute('data-del'); MF.set({ sales: (S().sales || []).filter(function (x) { return x.id !== id; }) }); };
      });
      root.querySelector('#sl-print').onclick = function () { window.print(); };
    }
  });

  // ---------- /reminders ----------
  function daysLeft(d) { return Math.ceil((new Date(d) - new Date()) / 86400000); }
  MF.page('/reminders', {
    title: 'Reminders', nav: true, auth: true,
    render: function () {
      var ids = {}, items = [];
      (S().saved || []).forEach(function (id) { ids[id] = 1; });
      var matches = [];
      try { matches = S().profile ? MF.match(S().profile) : []; } catch (e) {}
      matches.forEach(function (m) { ids[m.program.id] = 1; });
      (MF.PROGRAMS || []).forEach(function (p) { if (ids[p.id] && p.deadline) items.push({ title: p.name + ' - ' + t('deadline', 'deadline'), date: p.deadline, kind: 'deadline', link: '#/program/' + p.id }); });
      var nx = new Date(); nx.setDate(nx.getDate() + ((8 - nx.getDay()) % 7 || 7));
      items.push({ title: t('repaySim', 'Sample repayment due (simulated)'), date: nx.toISOString().slice(0, 10), kind: 'repayment' });
      (S().reminders || []).forEach(function (r) { items.push(r); });
      items.sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
      var ch = S().reminderChannel || 'app';
      var list = '<div class="grid">' + items.map(function (r) {
        var d = daysLeft(r.date), cls = d < 0 ? '' : d < 7 ? 'danger' : d < 30 ? 'caution' : 'ok';
        var when = d >= 0 ? d + ' ' + t('daysLeft', 'days left') : t('passed', 'passed');
        return '<div class="card"><div class="row" style="flex-wrap:nowrap;align-items:flex-start">' + MF.icon('bell') + '<b>' + esc(r.title) + '</b></div>' +
          '<div class="badges"><span class="badge ' + cls + '">' + (d >= 0 && d < 7 ? MF.icon('warn') + ' ' : '') + when + '</span><span class="meta">' + esc(r.date) + '</span></div>' +
          (r.link ? '<div class="actions" style="margin-top:8px"><a class="btn ghost small" href="' + r.link + '">' + MF.icon('arrow') + ' ' + t('open', 'Open') + '</a></div>' : '') + '</div>';
      }).join('') + '</div>';
      var add = '<label for="rm-title">' + t('what', 'What') + '</label>' + micInput('rm-title', ' placeholder="' + t('whatEx', 'For example: pay the supplier') + '"') +
        '<label for="rm-date">' + t('when', 'When') + '</label><input id="rm-date" type="date">' +
        '<div class="form-actions"><button type="button" class="btn" id="rm-add">' + MF.icon('plus') + ' ' + t('add', 'Add reminder') + '</button></div>';
      var how = '<div class="choices list">' + ['app', 'SMS', 'WhatsApp'].map(function (c) { return '<button type="button" class="choice' + (ch === c ? ' on' : '') + '" data-ch="' + c + '">' + MF.icon(c === 'app' ? 'bell' : 'chat') + ' ' + c + '</button>'; }).join('') + '</div>' +
        '<p class="meta">' + t('noSend', 'Messages are not sent yet.') + '</p>';
      return head(t('reminders', 'Reminders'), t('remDesc', 'Deadlines and payments, nearest first.'), DASH, 'Your reminders, nearest first.') +
        MF.section(t('comingUp', 'Coming up'), list, null, 'plain') +
        '<div class="cols-2"' + COLS_GAP + '>' +
          MF.section(t('addReminder', 'Add a reminder'), add) +
          MF.section(t('howRemind', 'How should I remind you?'), how, '<span class="badge sample">' + t('simulated', 'Simulated') + '</span>') +
        '</div>' +
        src('Deadlines from sample program records; Reminder agent');
    },
    mount: function (root) {
      root.querySelector('#rm-add').onclick = function () {
        var ti = root.querySelector('#rm-title').value.trim(), d = root.querySelector('#rm-date').value;
        if (!ti || !d) return MF.toast(t('needBoth', 'Please add what and when'));
        MF.set({ reminders: (S().reminders || []).concat([{ id: uid(), title: ti, date: d, kind: 'custom' }]) });
        MF.toast(t('added', 'Reminder added'));
      };
      root.querySelectorAll('[data-ch]').forEach(function (b) { b.onclick = function () { MF.set({ reminderChannel: b.getAttribute('data-ch') }); MF.toast(b.getAttribute('data-ch') + ' - ' + t('simulated', 'simulated')); }; });
    }
  });

  // ---------- /history ----------
  MF.page('/history', {
    title: 'History', nav: true, auth: true,
    render: function () {
      var h = (S().history || []).slice().reverse();
      var body = h.length ? '<div class="timeline">' + h.map(function (x) { return '<div class="tl"><div class="meta">' + esc(new Date(x.t).toLocaleString()) + '</div><div>' + esc(x.text) + '</div></div>'; }).join('') + '</div>'
        : '<div class="empty"><p>' + t('noHistory', 'Nothing yet. When your agent does something for you, it shows here.') + '</p><div class="actions"><a class="btn" href="#/results">' + MF.icon('results') + ' ' + t('findMoney', 'Find money') + '</a></div></div>';
      return head(t('history', 'History'), t('historyDesc', 'Everything your agent did for you, newest first.'), PROF, 'Everything your agent did.') +
        MF.section(t('activity', 'Activity') + (h.length ? ' (' + h.length + ')' : ''), body) +
        src('Activity log on this device');
    }
  });

  // ---------- /sharing ----------
  var DEFAULT_CONSENTS = [
    { id: 'c1', who: 'Local partner (when you apply)', what: 'Name, phone, business profile', granted: false },
    { id: 'c2', who: 'Lender you choose', what: 'Monthly sales summary', granted: false },
    { id: 'c3', who: 'Your lending circle or savings group', what: 'Which programs you saved', granted: false },
    { id: 'c4', who: 'MicroFind team', what: 'Anonymous usage counts', granted: false }
  ];
  MF.page('/sharing', {
    title: 'Sharing and privacy', nav: true, auth: true,
    render: function () {
      var cs = (S().consents && S().consents.length) ? S().consents : DEFAULT_CONSENTS;
      return head(t('sharing', 'Sharing and privacy'), t('sharingDesc', 'Nothing is shared unless you say yes. You can stop any time.'), PROF, 'Nothing is shared unless you say yes.') +
        MF.section(t('nothingShared', 'Your agent works for you'), '<p>' + t('nothingShared2', 'Nothing is shared unless you say yes.') + ' ' + t('noPay', 'No lender can pay to be ranked higher. Results are ordered by your fit and the real cost only.') + '</p>', null, 'tint') +
        MF.section(t('whoSees', 'Who can see what'), '<div class="grid">' + cs.map(function (c) {
          return '<div class="card"><b>' + esc(c.who) + '</b><div class="sub" style="margin:0">' + esc(c.what) + '</div>' +
            '<span class="badge ' + (c.granted ? 'ok' : '') + '">' + (c.granted ? MF.icon('check') + ' ' + t('shared', 'Shared') : t('notShared', 'Not shared')) + '</span>' +
            '<div class="actions" style="margin-top:8px"><button type="button" class="btn ' + (c.granted ? 'danger' : '') + '" data-c="' + c.id + '">' + (c.granted ? MF.icon('x') + ' ' + t('revoke', 'Stop sharing') : MF.icon('check') + ' ' + t('grant', 'Allow')) + '</button></div></div>';
        }).join('') + '</div>', null, 'plain') +
        src('Your choices, stored on this device');
    },
    mount: function (root) {
      root.querySelectorAll('[data-c]').forEach(function (b) {
        b.onclick = function () {
          var id = b.getAttribute('data-c'), cs = (S().consents && S().consents.length) ? S().consents : DEFAULT_CONSENTS;
          var next = cs.map(function (c) { return c.id === id ? Object.assign({}, c, { granted: !c.granted }) : c; });
          var c = next.filter(function (x) { return x.id === id; })[0];
          MF.log((c.granted ? 'Allowed sharing: ' : 'Stopped sharing: ') + c.who);
          MF.set({ consents: next });
        };
      });
    }
  });

  // ---------- /settings ----------
  MF.page('/settings', {
    title: 'Settings', nav: true, auth: true,
    render: function () {
      var s = S();
      var DEF = { readAloud: false, textSize: 'normal', lowData: false };
      function ch(key, val, label) {
        var cur = s[key] == null ? DEF[key] : s[key];
        return '<button type="button" class="chip' + (String(cur) === val ? ' on' : '') + '" data-k="' + key + '" data-v="' + val + '">' + esc(label) + '</button>';
      }
      function block(icon, title, body) { return MF.section('', '<h3>' + MF.icon(icon) + ' ' + title + '</h3>' + body); }
      return head(t('settings', 'Settings'), t('settingsDesc', 'Language, reading help, and your account.'), null, 'Settings. Choose your language, read aloud and text size.') +
        '<div class="cols-2"' + COLS_GAP + '>' +
          block('globe', t('language', 'Language'), '<label for="st-lang" style="margin-top:0">' + t('chooseLang', 'Choose your language') + '</label><select id="st-lang" aria-label="Language">' + MF.LANGUAGES.map(function (l) { return '<option value="' + l[0] + '"' + (s.lang === l[0] ? ' selected' : '') + '>' + esc(l[1]) + ' (' + esc(l[2]) + ')</option>'; }).join('') + '</select>' +
            '<p class="hint" style="margin-top:8px">' + t('langNote', 'English and Kiswahili are fully translated. Other languages show English where a translation is not ready yet.') + '</p>') +
          block('speaker', t('readAloud', 'Read aloud'), '<p class="sub">' + t('readAloudNote', 'Read every answer out loud.') + '</p><div class="chips" style="margin:0">' + ch('readAloud', 'true', t('on', 'On')) + ch('readAloud', 'false', t('off', 'Off')) + '</div>') +
          block('doc', t('textSize', 'Text size'), '<p class="sub">' + t('textSizeNote', 'Make all words bigger.') + '</p><div class="chips" style="margin:0">' + ch('textSize', 'normal', t('normal', 'Normal')) + ch('textSize', 'large', t('large', 'Large')) + ch('textSize', 'xlarge', t('xlarge', 'Extra large')) + '</div>') +
          block('chart', t('lowData', 'Low-data mode'), '<p class="sub">' + t('lowDataNote', 'Fewer pictures, for a slow connection.') + '</p><div class="chips" style="margin:0">' + ch('lowData', 'true', t('on', 'On')) + ch('lowData', 'false', t('off', 'Off')) + '</div>') +
        '</div>' +
        MF.section(t('helpLearn', 'Help and learning'), '<div class="grid3">' +
          tile('/help', 'help', 'Help', 'Talk to a person, word list') +
          tile('/learn', 'globe', 'Learn', 'Two-minute lessons') +
          tile('/about', 'store', 'About', 'Who built this and how') + '</div>', null, 'plain') +
        MF.section(t('accountMore', 'Account and app'), '<div class="grid3">' +
          [['/account', 'user', 'Account and security'], ['/privacy', 'shield', 'Privacy and terms'], ['/notifications', 'bell', 'Notifications'], ['/status', 'check', 'System status'], ['/feedback', 'chat', 'Send feedback'], ['/admin', 'chart', 'Builder console']].map(function (x) {
            return '<a class="tile" href="#' + x[0] + '">' + MF.icon(x[1]) + '<b>' + esc(t('lnk_' + x[0].slice(1), x[2])) + '</b></a>';
          }).join('') + '</div>', null, 'plain') +
        MF.section(t('sampleTools', 'Sample owners'), '<p class="sub">' + t('sampleNote', 'Load a ready-made sample owner to see how MicroFind works for them.') + '</p>' +
          '<div class="actions">' + (MF.SAMPLE_OWNERS || []).map(function (o) { return '<button type="button" class="btn ghost" data-owner="' + o.id + '">' + MF.icon('user') + ' ' + t('load', 'Load') + ' ' + esc(o.name) + '</button>'; }).join('') + '</div>') +
        MF.section(t('signOutReset', 'Sign out or reset'), '<p class="sub">' + t('resetNote', 'Reset erases everything stored in this app on this device.') + '</p>' +
          '<div class="actions"><button type="button" class="btn ghost" id="st-out">' + MF.icon('back') + ' ' + t('signOut', 'Sign out') + '</button>' +
          '<button type="button" class="btn danger" id="st-reset">' + MF.icon('warn') + ' ' + t('reset', 'Reset this app') + '</button></div>');
    },
    mount: function (root) {
      root.querySelectorAll('[data-k]').forEach(function (b) {
        b.onclick = function () {
          var k = b.getAttribute('data-k'), v = b.getAttribute('data-v'), p = {};
          p[k] = v === 'true' ? true : v === 'false' ? false : v;
          MF.set(p);
        };
      });
      var ls = root.querySelector('#st-lang');
      if (ls) ls.onchange = function () { MF.set({ lang: ls.value }); MF.applyDir(); var l = MF.LANGUAGES.filter(function (x) { return x[0] === ls.value; })[0]; MF.toast((l ? l[1] : ls.value) + ' ' + t('selected', 'selected')); };
      root.querySelectorAll('[data-owner]').forEach(function (b) {
        b.onclick = function () {
          var o = (MF.SAMPLE_OWNERS || []).filter(function (x) { return x.id === b.getAttribute('data-owner'); })[0];
          if (!o) return;
          MF.set({ user: { name: o.name, phone: o.phone }, profile: JSON.parse(JSON.stringify(o.profile)), profileConfirmed: true });
          MF.log('Loaded sample owner ' + o.name); MF.toast(t('loaded', 'Loaded') + ' ' + o.name); MF.go('/home');
        };
      });
      root.querySelector('#st-reset').onclick = function () { MF.confirm(t('resetQ', 'Erase all your data on this device?'), function () { MF.reset(); MF.go('/welcome'); }); };
      root.querySelector('#st-out').onclick = function () { MF.set({ user: null }); MF.go('/welcome'); };
    }
  });

  // ---------- /help ----------
  var WORDS = [['Loan', 'Money you borrow and must pay back, usually with extra cost.'], ['Grant', 'Money given to you that you do not pay back.'], ['Interest', 'The extra money you pay for borrowing.'], ['Fee', 'A charge added on top, sometimes taken before you get the money.'], ['Repay', 'To pay back what you borrowed.'], ['Deadline', 'The last day you can apply or pay.']];
  var FAQ = [['Does MicroFind lend money?', 'No. Your agent finds and compares programs. It never lends and never submits for you.'], ['Are these programs real?', 'Yes. Your agent found them on official pages and checked them on 2026-12-04. Always confirm details on the official site before applying. Two fictional warning examples, marked Sample, are kept only to show how scam checks work and are never shown as offers.'], ['Should I pay a fee to get a grant?', 'No. A real grant never asks you to pay to receive it. That is a scam sign.'], ['Which loan should I take?', 'Your agent compares the cost but does not choose for you.']];
  MF.page('/help', {
    title: 'Help', nav: true, auth: true,
    render: function () {
      var steps = ['Tell your agent about your business', 'See grants and loans you qualify for', 'Check the real cost and fine print', 'Check for scams', 'Get your papers ready and apply yourself'];
      return head(t('help', 'Help'), t('helpDesc', 'Talk to a person, learn the money words, and see how MicroFind works.'), SETT, 'Help. You can talk to a person, or read the word list.') +
        MF.section(t('talkPerson', 'Talk to a person'), '<p>' + t('talkNote', 'A helper calls you back within one day, in your language.') + '</p>' +
          '<div class="actions"><button type="button" class="btn" id="hp-person">' + MF.icon('chat') + ' ' + t('talkPerson', 'Talk to a person') + '</button><span class="badge sample">' + t('simulated', 'Simulated') + '</span></div>', null, 'tint') +
        MF.section(t('how5', 'How MicroFind works in 5 steps'), '<div class="path" style="margin:0;border:0;box-shadow:none;padding:8px 0 0">' + steps.map(function (s, i) { return '<div class="step"><b>' + (i + 1) + '</b><span>' + esc(t(s, s)) + '</span></div>'; }).join('') + '</div>') +
        MF.section(t('words', 'Word list'), '<div class="grid">' + WORDS.map(function (w) {
          return '<div class="card"><b style="font-size:var(--t-lg);color:var(--green-dark)">' + esc(t(w[0], w[0])) + '</b><p>' + esc(t(w[1], w[1])) + '</p><div class="actions" style="margin-top:8px">' + MF.speakBtn(w[0] + '. ' + w[1]) + '</div></div>';
        }).join('') + '</div>', null, 'plain') +
        MF.section(t('faq', 'Common questions'), FAQ.map(function (f) { return '<details class="card"><summary><b>' + esc(t(f[0], f[0])) + '</b></summary><p>' + esc(t(f[1], f[1])) + '</p></details>'; }).join(''), null, 'plain') +
        '<p class="disclaimer">' + t('notAdvice', 'This tool compares options. It is not financial advice.') + '</p>';
    },
    mount: function (root) { root.querySelector('#hp-person').onclick = function () { MF.toast(t('personSim', 'Simulated: a helper would call you back within one day.')); MF.log('Asked to talk to a person (simulated)'); }; }
  });

  // ---------- /learn ----------
  var LESSONS = [
    ['Grant or loan?', 'A grant is money you keep and do not pay back. A loan must be paid back, with extra cost. If someone calls a loan a grant, be careful. A real grant never asks you to pay a fee first.'],
    ['What interest means', 'Interest is the price of borrowing. 10 percent per month flat is much more than 10 percent per year. Always ask for the cost per year and the total you will pay back.'],
    ['How to spot a scam', 'Warning signs: you must pay a fee to release a grant, you "won" something you never entered, they rush you, or they ask for your PIN or password. Never share your PIN.'],
    ['Keeping a sales record', 'Write down every sale and every expense each day. After one month you can show a lender how your business is doing. MicroFind can add up the totals for you.'],
    ['How much borrowing is too much', 'If the weekly payment is more than about one fifth of your weekly sales, it can become hard. Above one third is a red warning.']
  ];
  MF.page('/learn', {
    title: 'Learn', nav: true, auth: true,
    render: function () {
      return head(t('learn', 'Learn'), t('learnDesc', 'Five short lessons about money. About two minutes each.'), SETT, 'Five short lessons.') +
        MF.section(t('lessons', 'Lessons'), LESSONS.map(function (l, i) {
          return '<details class="card"><summary><b>' + (i + 1) + '. ' + esc(t(l[0], l[0])) + '</b><span class="meta" style="margin-inline-start:auto">' + t('twoMin', '2 minutes') + '</span></summary><p>' + esc(t(l[1], l[1])) + '</p><div class="actions">' + MF.speakBtn(l[0] + '. ' + l[1]) + '</div></details>';
        }).join(''), null, 'plain') +
        src('MicroFind plain-language lessons');
    }
  });

  // ---------- /about ----------
  MF.page('/about', {
    title: 'About', nav: true, auth: false,
    render: function () {
      var items = [
        [t('ab1h', 'What MicroFind is'), t('ab1', 'MicroFind is a personal AI agent for one small business owner, built at a hackathon.')],
        [t('ab2h', 'Data'), t('ab2_real', 'Programs are real San Francisco, California and U.S. programs, checked on their official pages on 2026-12-04. Each one links to its official page. Two fictional warning examples are marked "Sample".')],
        [t('ab3h', 'How programs are checked'), t('ab3', 'The Checker agent looks at each program, marks suspicious ones and keeps them out of your results until reviewed. Each program shows when it was last verified.')],
        [t('ab4h', 'Privacy'), t('ab4', 'Your data stays in this app on this device. Nothing is shared unless you say yes.')],
        [t('ab5h', 'Not financial advice'), t('ab5', 'Your agent compares loans but never picks one for you and never submits applications.')]
      ];
      return head(t('about', 'About MicroFind'), t('aboutDesc', 'Who built this, where the information comes from, and what happens to your data.'), SETT) +
        MF.section('', '<div class="grid">' + items.map(function (x) { return '<div class="card"><h3>' + x[0] + '</h3><p>' + x[1] + '</p></div>'; }).join('') + '</div>', null, 'plain');
    }
  });

  // ---------- /chat ----------
  function reply(text) {
    var s = String(text).toLowerCase(), m;
    if ((m = s.match(/sold\s+([\d,]+)/))) { var a = Number(m[1].replace(/,/g, '')); addEntry({ type: 'sale', amount: a, note: text }); return 'I recorded a sale of ' + MF.money(a) + '. See <a href="#/sales">My sales</a>.'; }
    if (/grant|loan|money|pesa|mkopo/.test(s)) {
      var ms = [];
      try { ms = S().profile ? MF.match(S().profile) : []; } catch (e) {}
      if (!ms.length) return 'I have no matches yet. Let us <a href="#/setup">set up your profile</a>.';
      return 'I found ' + ms.length + ' programs:<br>' + ms.slice(0, 4).map(function (x) { return '<a href="#/program/' + x.program.id + '">' + esc(x.program.name) + '</a> (' + esc(x.program.type.replace('_', ' ')) + ')'; }).join('<br>') + '<br><a href="#/results">See all</a>. Loans must be repaid; I compare them but do not choose for you.';
    }
    if (/cost|afford/.test(s)) return 'Let us check what you can afford: <a href="#/afford">Check the cost</a>.';
    if (/scam|real|fake/.test(s)) return 'Paste the message and I will check it: <a href="#/scam">Check for scams</a>.';
    if (/deadline|remind/.test(s)) return 'Here are your <a href="#/reminders">reminders and deadlines</a>.';
    return 'I can find grants and loans, check loan cost, spot scams, record sales ("sold 900") and remind you of deadlines. What would you like?';
  }
  MF.page('/chat', {
    title: 'Talk to your agent', nav: true, auth: true,
    render: function () {
      var c = S().chat || [];
      if (!c.length) c = [{ from: 'agent', text: 'Hello ' + esc((S().user && S().user.name) || '') + '. I am your agent. Ask me about grants, loans, costs, scams or deadlines.' }];
      return head(t('chat', 'Talk to your agent'), t('chatDesc', 'Ask in your own words. Type, or press the microphone and speak.'), null, 'Talk to your agent. Type or speak your question.') +
        '<section class="section"><div class="chat" id="ch-list" style="max-height:52vh;overflow-y:auto;padding:4px 4px 8px;margin:0">' + c.map(function (x) { return '<div class="msg ' + (x.from === 'me' ? 'me' : 'agent') + '">' + (x.from === 'me' ? esc(x.text) : x.text) + '</div>'; }).join('') + '</div>' +
        '<div class="row" style="margin-top:16px;padding-top:16px;border-top:1px solid var(--line)"><div class="with-mic" style="flex:1;min-width:240px"><input id="ch-in" aria-label="' + t('askHere', 'Type or speak') + '" placeholder="' + t('askHere', 'Type or speak') + '">' + MF.micBtn('ch-in') + '</div>' +
        '<button type="button" class="btn" id="ch-send">' + MF.icon('arrow') + ' ' + t('send', 'Send') + '</button></div>' +
        '<p class="hint" style="margin-top:12px">' + t('chatHint', 'Try: "find a loan", "is this real?", "sold 900", "my deadlines".') + '</p></section>' +
        src('Your agent, using programs checked on their official pages');
    },
    mount: function (root) {
      var inp = root.querySelector('#ch-in');
      function send() {
        var v = inp.value.trim(); if (!v) return;
        var c = (S().chat && S().chat.length) ? S().chat.slice() : [{ from: 'agent', text: 'Hello ' + esc((S().user && S().user.name) || '') + '. I am your agent.' }];
        c.push({ from: 'me', text: v });
        var r = reply(v);
        c = c.concat([{ from: 'agent', text: r }]);
        MF.set({ chat: c.concat([]).slice(-50) });
        if (S().readAloud) MF.speak(r.replace(/<[^>]+>/g, ''));
      }
      root.querySelector('#ch-send').onclick = send;
      inp.onkeydown = function (e) { if (e.key === 'Enter') send(); };
      var l = root.querySelector('#ch-list'); if (l) l.scrollTop = l.scrollHeight;
    }
  });
})();

/* Integrator: alias routes linked from other pages */
(function () {
  function alias(path, target, title) {
    MF.page(path, {
      title: title, nav: true, auth: true,
      render: function () { return '<div class="panel empty">' + MF.t('loading', 'Loading') + '...</div>'; },
      mount: function () { setTimeout(function () { location.replace('#' + target); }, 0); }
    });
  }
  alias('/money', '/afford', 'Can I afford it?');
  alias('/real', '/scam', 'Is this real?');
})();
