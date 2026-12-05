(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var esc = function (s) { return MF.esc(s == null ? '' : s); };
  var S = function () { return MF.state; };
  var uid = function () { return 'x' + Date.now().toString(36) + Math.floor(Math.random() * 1000); };
  function head(title, back, speakText) {
    return (back ? MF.backLink(back, t('back', 'Back')) : '') +
      '<div class="hero"><h1>' + esc(title) + '</h1>' + MF.speakBtn(speakText || title) + '</div>';
  }
  function src(s) { return '<p class="meta">' + t('source', 'Source') + ': ' + esc(s) + '</p>'; }

  // ---------- /me hub ----------
  var HUB = [
    ['/profile', 'user', 'Profile', 'Your business details'],
    ['/papers', 'doc', 'My papers', 'Documents lenders ask for'],
    ['/sales', 'chart', 'My sales', 'Bookkeeper keeps your record'],
    ['/reminders', 'bell', 'Reminders', 'Deadlines and repayments'],
    ['/results', 'star', 'Saved', 'Programs you saved'],
    ['/history', 'leaf', 'History', 'What your agent did'],
    ['/sharing', 'shield', 'Sharing and privacy', 'Nothing shared unless you say yes'],
    ['/settings', 'settings', 'Settings', 'Language, text size, reset'],
    ['/help', 'help', 'Help', 'Talk to a person, word list'],
    ['/learn', 'globe', 'Learn', 'Two-minute lessons'],
    ['/about', 'store', 'About', 'Who built this and how'],
    ['/chat', 'chat', 'Talk to your agent', 'Ask in your own words']
  ];
  MF.page('/me', {
    title: 'Me', nav: true, auth: true,
    render: function () {
      var u = S().user || {};
      return head(t('me', 'Me') + (u.name ? ' - ' + u.name : ''), null, 'Your account. Choose a tile.') +
        '<div class="grid3">' + HUB.map(function (h) {
          return '<a class="tile" href="#' + h[0] + '">' + MF.icon(h[1]) + '<b>' + esc(t(h[2], h[2])) + '</b><span class="sub">' + esc(t(h[3], h[3])) + '</span></a>';
        }).join('') + '</div>' +
        '<p class="disclaimer">' + t('notAdvice', 'Sample programs. Not financial advice.') + '</p>';
    }
  });

  // ---------- /profile ----------
  var FIELDS = [
    ['businessName', 'Business name', 'text', 'Lenders and grants need to know who you are.'],
    ['businessType', 'Kind of business', ['food', 'retail', 'tailoring', 'farming', 'repair', 'other'], 'Many programs are only for some trades.'],
    ['region', 'Region', 'text', 'Some programs only serve certain regions.'],
    ['town', 'Town', 'text', 'Helps find offices near you.'],
    ['yearsOperating', 'Years in business', 'number', 'Many programs need at least 1 year.'],
    ['registered', 'Business registered', 'bool', 'Some grants need registration.'],
    ['monthlySales', 'Sales per month (KES)', 'number', 'Used to check how much borrowing you can afford.'],
    ['workers', 'Workers', 'number', 'Some programs support businesses that hire.'],
    ['amountNeeded', 'Amount needed (KES)', 'number', 'Matches you with the right size of program.'],
    ['purpose', 'What the money is for', 'text', 'Programs fund different things.'],
    ['hasMobileMoney', 'Uses mobile money', 'bool', 'Most loans pay out by mobile money.'],
    ['hasBank', 'Has a bank account', 'bool', 'Some programs pay only into a bank.'],
    ['womanOwned', 'Woman owned', 'bool', 'Some grants are for women owners.'],
    ['goals', 'Goals', 'text', 'Helps your agent find the right next step.']
  ];
  function showVal(v, kind) {
    if (v === null || v === undefined || v === '') return '<span class="meta">' + t('notSet', 'Not set yet') + '</span>';
    if (kind === 'bool') return v ? t('yes', 'Yes') : t('no', 'No');
    if (kind === 'number' && /KES/.test('')) return v;
    return esc(v);
  }
  MF.page('/profile', {
    title: 'Profile', nav: true, auth: true,
    render: function () {
      var p = S().profile;
      if (!p) return head(t('profile', 'Profile'), '/me') + '<div class="empty">' + t('noProfile', 'No profile yet.') + ' <a class="btn" href="#/setup">' + MF.icon('arrow') + t('setup', 'Set up') + '</a></div>';
      var unc = p.uncertain || [];
      var missing = FIELDS.filter(function (f) { var v = p[f[0]]; return v === null || v === undefined || v === '' || unc.indexOf(f[0]) >= 0; });
      var pct = Math.round(100 * (FIELDS.length - missing.length) / FIELDS.length);
      var rows = FIELDS.map(function (f) {
        var v = p[f[0]], kind = Array.isArray(f[2]) ? 'select' : f[2];
        var input;
        if (kind === 'bool') input = '<div class="choices"><button class="choice" data-v="true">' + t('yes', 'Yes') + '</button><button class="choice" data-v="false">' + t('no', 'No') + '</button><button class="choice" data-v="null">' + t('notSure', 'Not sure') + '</button></div>';
        else if (kind === 'select') input = '<div class="choices">' + f[2].map(function (o) { return '<button class="choice" data-v="' + o + '">' + esc(t(o, o)) + '</button>'; }).join('') + '</div>';
        else input = '<input id="pf-' + f[0] + '" type="' + (kind === 'number' ? 'number' : 'text') + '" value="' + esc(v == null ? '' : v) + '"> ' + (kind === 'text' ? MF.micBtn('pf-' + f[0]) : '') + ' <button class="btn" data-save>' + MF.icon('check') + t('save', 'Save') + '</button>';
        return '<div class="card" data-field="' + f[0] + '" data-kind="' + kind + '"><div class="meta">' + esc(t(f[1], f[1])) + (unc.indexOf(f[0]) >= 0 ? ' <span class="badge">' + t('unsure', 'Unsure') + '</span>' : '') + '</div>' +
          '<div class="pf-view" style="cursor:pointer"><b>' + (kind === 'number' && v != null && /KES/.test(f[1]) ? MF.kes(v) : showVal(v, kind)) + '</b> <span class="meta">' + t('tapEdit', 'Tap to edit') + '</span></div>' +
          '<div class="pf-edit" hidden>' + input + '</div></div>';
      }).join('');
      var groups = (p.memberships || []);
      return head(t('profile', 'Profile'), '/me', 'Your profile. Tap any line to change it.') +
        '<div class="panel"><b>' + t('strength', 'Profile strength') + ': ' + pct + '%</b><div class="prog"><i style="width:' + pct + '%"></i></div>' +
        (missing.length ? '<p class="sub">' + t('missingWhy', 'Missing or unsure') + ':</p><ul>' + missing.map(function (f) { return '<li><b>' + esc(f[1]) + '</b> - ' + esc(f[3]) + '</li>'; }).join('') + '</ul>' : '<p>' + t('complete', 'Your profile is complete.') + '</p>') + '</div>' +
        '<div class="grid">' + rows + '</div>' +
        '<div class="panel"><h3>' + t('groups', 'My groups') + '</h3>' +
        (groups.length ? groups.map(function (g) { return '<div class="card"><b>' + esc(g.name) + '</b> <span class="chip">' + esc(String(g.groupType).replace('_', ' ')) + '</span>' + (g.borrowsThroughIt ? ' <span class="badge">' + t('borrowsVia', 'Borrows through it') + '</span>' : '') + '</div>'; }).join('') : '<div class="empty">' + t('noGroups', 'No groups yet. A savings group or cooperative can open more programs.') + '</div>') +
        '<input id="pf-group" placeholder="' + t('groupName', 'Group name') + '"> ' + MF.micBtn('pf-group') + ' <button class="btn ghost" id="pf-addgroup">' + MF.icon('plus') + t('addGroup', 'Add savings group') + '</button></div>' +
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
  var DOCS = [['id', 'National ID card'], ['photo', 'Photo of your business'], ['mm', 'Mobile money statement (3 months)'], ['group', 'Letter from your group'], ['permit', 'Business permit or registration'], ['sales', 'Sales record'], ['ref', 'Reference from a local leader']];
  function papers() {
    var have = {};
    (S().papers || []).forEach(function (p) { have[p.id] = p.status; });
    return DOCS.map(function (d) { return { id: d[0], name: d[1], status: have[d[0]] || 'missing' }; });
  }
  MF.page('/papers', {
    title: 'My papers', nav: true, auth: true,
    render: function () {
      var list = papers(), n = list.filter(function (p) { return p.status === 'have'; }).length;
      return head(t('papers', 'My papers'), '/me', 'Your papers. Take a photo of each one you have.') +
        '<div class="panel"><b>' + n + ' / ' + list.length + ' ' + t('ready', 'ready') + '</b><div class="prog"><i style="width:' + Math.round(100 * n / list.length) + '%"></i></div></div>' +
        '<div class="grid">' + list.map(function (p) {
          return '<div class="card"><b>' + (p.status === 'have' ? MF.icon('check') : MF.icon('doc')) + ' ' + esc(t(p.name, p.name)) + '</b> <span class="badge">' + (p.status === 'have' ? t('have', 'Have it') : t('missing', 'Missing')) + '</span>' +
            '<label class="btn ' + (p.status === 'have' ? 'ghost' : '') + '">' + MF.icon('camera') + t('takePhoto', 'Take a photo') + '<input type="file" accept="image/*" capture="environment" data-doc="' + p.id + '" hidden></label>' +
            (p.status === 'have' ? ' <button class="btn ghost" data-undo="' + p.id + '">' + MF.icon('x') + t('remove', 'Remove') + '</button>' : '') + '</div>';
        }).join('') + '</div>' + src('Paper helper checklist from program requirements (sample)');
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
    MF.log('Recorded ' + e.type + ' ' + MF.kes(e.amount));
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
      return head(t('sales', 'My sales'), '/me', 'Bookkeeper. Say what you sold or bought.') +
        '<div class="panel"><label>' + t('quickAdd', 'Say or type: "sold 3000" or "bought stock 1200"') + '</label>' +
        '<input id="sl-text" placeholder="sold 3000"> ' + MF.micBtn('sl-text') + ' <button class="btn" id="sl-add">' + MF.icon('plus') + t('add', 'Add') + '</button>' +
        '<div class="choices"><input id="sl-amt" type="number" placeholder="' + t('amount', 'Amount') + '"><button class="choice" data-t="sale">' + t('sale', 'Sale') + '</button><button class="choice" data-t="expense">' + t('expense', 'Expense') + '</button></div></div>' +
        '<div class="grid3"><div class="card"><div class="meta">' + t('soldMonth', 'Sold this month') + '</div><b>' + MF.kes(sold) + '</b></div><div class="card"><div class="meta">' + t('spentMonth', 'Spent this month') + '</div><b>' + MF.kes(spent) + '</b></div><div class="card"><div class="meta">' + t('left', 'Left over') + '</div><b>' + MF.kes(sold - spent) + '</b></div></div>' +
        '<div class="panel"><h3>' + t('entries', 'Entries') + '</h3>' + (all.length ? all.slice().reverse().map(function (x) {
          return '<div class="card"><b>' + (x.type === 'sale' ? t('sale', 'Sale') : t('expense', 'Expense')) + ' ' + MF.kes(x.amount) + '</b> <span class="meta">' + esc(x.date) + ' ' + esc(x.note) + '</span> <button class="btn ghost" data-del="' + x.id + '">' + MF.icon('x') + '</button></div>';
        }).join('') : '<div class="empty">' + t('noSales', 'No entries yet. Add your first sale above.') + '</div>') + '</div>' +
        '<div class="panel" id="lender-summary"><h3>' + MF.icon('doc') + ' ' + t('lenderSummary', 'Monthly summary for a lender') + ' <span class="badge">' + t('selfReported', 'Self-reported') + '</span></h3>' +
        '<p>' + esc(name) + ' - ' + ym + '</p><p>' + t('sales', 'Sales') + ': ' + MF.kes(sold) + '<br>' + t('expenses', 'Expenses') + ': ' + MF.kes(spent) + '<br>' + t('net', 'Net') + ': ' + MF.kes(sold - spent) + '<br>' + month.length + ' ' + t('entries', 'entries') + '</p>' +
        '<p class="meta">' + t('selfNote', 'Recorded by the owner in MicroFind. Not verified by a bank.') + '</p>' +
        '<button class="btn" id="sl-print">' + MF.icon('doc') + t('print', 'Print') + '</button></div>' + src('Your own entries, totals computed on this device');
    },
    mount: function (root) {
      root.querySelector('#sl-add').onclick = function () {
        var e = parseEntry(root.querySelector('#sl-text').value);
        if (!e) return MF.toast(t('noNumber', 'Please include an amount, like "sold 3000"'));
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
      return head(t('reminders', 'Reminders'), '/me', 'Your reminders, nearest first.') +
        '<div class="grid">' + items.map(function (r) {
          var d = daysLeft(r.date), cls = d < 7 ? 'r-red' : d < 30 ? 'r-yellow' : 'r-green';
          return '<div class="result ' + cls + '">' + MF.icon('bell') + ' <b>' + esc(r.title) + '</b><div>' + esc(r.date) + ' - ' + (d >= 0 ? d + ' ' + t('daysLeft', 'days left') : t('passed', 'passed')) + '</div>' + (r.link ? '<a href="' + r.link + '">' + t('open', 'Open') + '</a>' : '') + '</div>';
        }).join('') + '</div>' +
        '<div class="panel"><h3>' + t('addReminder', 'Add a reminder') + '</h3><input id="rm-title" placeholder="' + t('what', 'What') + '"> ' + MF.micBtn('rm-title') + ' <input id="rm-date" type="date"> <button class="btn" id="rm-add">' + MF.icon('plus') + t('add', 'Add') + '</button></div>' +
        '<div class="panel"><h3>' + t('howRemind', 'How should I remind you?') + ' <span class="badge">' + t('simulated', 'Simulated') + '</span></h3><div class="choices">' +
        ['app', 'SMS', 'WhatsApp'].map(function (c) { return '<button class="choice' + (ch === c ? ' on' : '') + '" data-ch="' + c + '">' + c + '</button>'; }).join('') + '</div><p class="meta">' + t('noSend', 'Messages are not sent yet.') + '</p></div>' +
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
      return head(t('history', 'History'), '/me', 'Everything your agent did.') +
        (h.length ? '<div class="panel">' + h.map(function (x) { return '<div class="card"><span class="meta">' + esc(new Date(x.t).toLocaleString()) + '</span><div>' + esc(x.text) + '</div></div>'; }).join('') + '</div>' : '<div class="empty">' + t('noHistory', 'Nothing yet.') + '</div>') +
        src('Activity log on this device');
    }
  });

  // ---------- /sharing ----------
  var DEFAULT_CONSENTS = [
    { id: 'c1', who: 'Field partner (when you apply)', what: 'Name, phone, business profile', granted: false },
    { id: 'c2', who: 'Lender you choose', what: 'Monthly sales summary', granted: false },
    { id: 'c3', who: 'Your savings group', what: 'Which programs you saved', granted: false },
    { id: 'c4', who: 'MicroFind team', what: 'Anonymous usage counts', granted: false }
  ];
  MF.page('/sharing', {
    title: 'Sharing and privacy', nav: true, auth: true,
    render: function () {
      var cs = (S().consents && S().consents.length) ? S().consents : DEFAULT_CONSENTS;
      return head(t('sharing', 'Sharing and privacy'), '/me', 'Nothing is shared unless you say yes.') +
        '<div class="panel">' + MF.icon('shield') + ' <b>' + t('nothingShared', 'Your agent works for you. Nothing is shared unless you say yes.') + '</b><p>' + t('noPay', 'No lender can pay to be ranked higher. Results are ordered by your fit and the real cost only.') + '</p></div>' +
        '<div class="grid">' + cs.map(function (c) {
          return '<div class="card"><b>' + esc(c.who) + '</b><div class="sub">' + esc(c.what) + '</div><span class="badge">' + (c.granted ? t('shared', 'Shared') : t('notShared', 'Not shared')) + '</span> <button class="btn ' + (c.granted ? 'ghost' : '') + '" data-c="' + c.id + '">' + (c.granted ? MF.icon('x') + t('revoke', 'Stop sharing') : MF.icon('check') + t('grant', 'Allow')) + '</button></div>';
        }).join('') + '</div>' + src('Your choices, stored on this device');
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
      function ch(key, val, label) { return '<button class="choice' + (s[key] === val ? ' on' : '') + '" data-k="' + key + '" data-v="' + val + '">' + esc(label) + '</button>'; }
      return head(t('settings', 'Settings'), '/me') +
        '<div class="panel"><h3>' + MF.icon('globe') + ' ' + t('language', 'Language') + '</h3><p class="sub">' + t('langNote', 'English and Kiswahili are fully translated. Other languages show English where a translation is not ready yet.') + '</p><select id="st-lang" aria-label="Language">' + MF.LANGUAGES.map(function (l) { return '<option value="' + l[0] + '"' + (s.lang === l[0] ? ' selected' : '') + '>' + esc(l[1]) + ' (' + esc(l[2]) + ')</option>'; }).join('') + '</select></div>' +
        '<div class="panel"><h3>' + MF.icon('speaker') + ' ' + t('readAloud', 'Read aloud') + '</h3><div class="choices">' + ch('readAloud', 'true', t('on', 'On')).replace('choice"', s.readAloud ? 'choice on"' : 'choice"') + ch('readAloud', 'false', t('off', 'Off')) + '</div></div>' +
        '<div class="panel"><h3>' + t('textSize', 'Text size') + '</h3><div class="choices">' + ch('textSize', 'normal', t('normal', 'Normal')) + ch('textSize', 'large', t('large', 'Large')) + ch('textSize', 'xlarge', t('xlarge', 'Extra large')) + '</div></div>' +
        '<div class="panel"><h3>' + t('lowData', 'Low-data mode') + '</h3><div class="choices">' + ch('lowData', 'true', t('on', 'On')).replace('choice"', s.lowData ? 'choice on"' : 'choice"') + ch('lowData', 'false', t('off', 'Off')) + '</div></div>' +
        '<div class="panel"><h3>' + t('accountMore', 'Account and app') + '</h3><div class="grid3">' +
          [['/account', 'user', 'Account and security'], ['/privacy', 'shield', 'Privacy and terms'], ['/notifications', 'bell', 'Notifications'], ['/status', 'check', 'System status'], ['/feedback', 'chat', 'Send feedback'], ['/admin', 'chart', 'Builder console']].map(function (x) {
            return '<a class="tile" href="#' + x[0] + '">' + MF.icon(x[1]) + '<span>' + esc(t('lnk_' + x[0].slice(1), x[2])) + '</span></a>';
          }).join('') + '</div></div>' +
        '<div class="panel"><h3>' + t('sampleTools', 'Sample owners and reset') + '</h3><div class="samples">' + (MF.SAMPLE_OWNERS || []).map(function (o) { return '<button class="btn ghost" data-owner="' + o.id + '">' + MF.icon('user') + t('load', 'Load') + ' ' + esc(o.name) + '</button>'; }).join('') + '</div>' +
        '<button class="btn" id="st-reset">' + MF.icon('warn') + t('reset', 'Reset this app') + '</button> <button class="btn ghost" id="st-out">' + MF.icon('back') + t('signOut', 'Sign out') + '</button></div>';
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
  var FAQ = [['Does MicroFind lend money?', 'No. Your agent finds and compares programs. It never lends and never submits for you.'], ['Are these programs real?', 'Not yet. MicroFind currently shows fictional sample programs only.'], ['Should I pay a fee to get a grant?', 'No. A real grant never asks you to pay to receive it. That is a scam sign.'], ['Which loan should I take?', 'Your agent compares the cost but does not choose for you.']];
  MF.page('/help', {
    title: 'Help', nav: true, auth: true,
    render: function () {
      return head(t('help', 'Help'), '/me') +
        '<div class="panel"><button class="btn" id="hp-person">' + MF.icon('chat') + t('talkPerson', 'Talk to a person') + '</button> <span class="badge">' + t('simulated', 'Simulated') + '</span></div>' +
        '<div class="panel"><h3>' + t('how5', 'How this works in 5 steps') + '</h3><div class="path">' + ['Tell your agent about your business', 'See grants and loans you qualify for', 'Check the real cost and fine print', 'Check for scams', 'Get your papers ready and apply yourself'].map(function (s, i) { return '<div class="step"><b>' + (i + 1) + '</b> ' + esc(t(s, s)) + '</div>'; }).join('') + '</div></div>' +
        '<div class="panel"><h3>' + t('words', 'Word list') + '</h3>' + WORDS.map(function (w) { return '<p><b>' + esc(t(w[0], w[0])) + '</b>: ' + esc(w[1]) + ' ' + MF.speakBtn(w[0] + '. ' + w[1]) + '</p>'; }).join('') + '</div>' +
        '<div class="panel"><h3>' + t('faq', 'Questions') + '</h3>' + FAQ.map(function (f) { return '<details class="card"><summary><b>' + esc(f[0]) + '</b></summary><p>' + esc(f[1]) + '</p></details>'; }).join('') + '</div>' +
        '<p class="disclaimer">' + t('notAdvice', 'This is not financial advice.') + '</p>';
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
      return head(t('learn', 'Learn'), '/me', 'Five short lessons.') + LESSONS.map(function (l, i) {
        return '<details class="card"><summary><b>' + (i + 1) + '. ' + esc(t(l[0], l[0])) + '</b> <span class="meta">' + t('twoMin', '2 minutes') + '</span></summary><p>' + esc(l[1]) + '</p>' + MF.speakBtn(l[0] + '. ' + l[1]) + '</details>';
      }).join('') + src('MicroFind plain-language lessons');
    }
  });

  // ---------- /about ----------
  MF.page('/about', {
    title: 'About', nav: true, auth: false,
    render: function () {
      return head(t('about', 'About MicroFind'), '/me') +
        '<div class="panel"><p>' + t('ab1', 'MicroFind is a personal AI agent for one small business owner, built at a hackathon.') + '</p>' +
        '<p><b>' + t('ab2h', 'Data') + '</b>: ' + t('ab2', 'All programs are fictional samples marked "Sample". Links go to example.org.') + '</p>' +
        '<p><b>' + t('ab3h', 'How programs are checked') + '</b>: ' + t('ab3', 'The Checker agent looks at each program, marks suspicious ones and keeps them out of your results until reviewed. Each program shows when it was last verified.') + '</p>' +
        '<p><b>' + t('ab4h', 'Privacy') + '</b>: ' + t('ab4', 'Your data stays in this app on this device. Nothing is shared unless you say yes.') + '</p>' +
        '<p><b>' + t('ab5h', 'Not financial advice') + '</b>: ' + t('ab5', 'Your agent compares loans but never picks one for you and never submits applications.') + '</p></div>';
    }
  });

  // ---------- /chat ----------
  function reply(text) {
    var s = String(text).toLowerCase(), m;
    if ((m = s.match(/sold\s+([\d,]+)/))) { var a = Number(m[1].replace(/,/g, '')); addEntry({ type: 'sale', amount: a, note: text }); return 'I recorded a sale of ' + MF.kes(a) + '. See <a href="#/sales">My sales</a>.'; }
    if (/grant|loan|money|pesa|mkopo/.test(s)) {
      var ms = [];
      try { ms = S().profile ? MF.match(S().profile) : []; } catch (e) {}
      if (!ms.length) return 'I have no matches yet. Let us <a href="#/setup">set up your profile</a>.';
      return 'I found ' + ms.length + ' sample programs:<br>' + ms.slice(0, 4).map(function (x) { return '<a href="#/program/' + x.program.id + '">' + esc(x.program.name) + '</a> (' + esc(x.program.type.replace('_', ' ')) + ')'; }).join('<br>') + '<br><a href="#/results">See all</a>. Loans must be repaid; I compare them but do not choose for you.';
    }
    if (/cost|afford/.test(s)) return 'Let us check what you can afford: <a href="#/afford">Check the cost</a>.';
    if (/scam|real|fake/.test(s)) return 'Paste the message and I will check it: <a href="#/scam">Check for scams</a>.';
    if (/deadline|remind/.test(s)) return 'Here are your <a href="#/reminders">reminders and deadlines</a>.';
    return 'I can find grants and loans, check loan cost, spot scams, record sales ("sold 3000") and remind you of deadlines. What would you like?';
  }
  MF.page('/chat', {
    title: 'Talk to your agent', nav: true, auth: true,
    render: function () {
      var c = S().chat || [];
      if (!c.length) c = [{ from: 'agent', text: 'Hello ' + esc((S().user && S().user.name) || '') + '. I am your agent. Ask me about grants, loans, costs, scams or deadlines.' }];
      return head(t('chat', 'Talk to your agent'), '/me') +
        '<div class="chat" id="ch-list">' + c.map(function (x) { return '<div class="msg ' + (x.from === 'me' ? 'me' : 'agent') + '">' + (x.from === 'me' ? esc(x.text) : x.text) + '</div>'; }).join('') + '</div>' +
        '<div class="panel"><input id="ch-in" placeholder="' + t('askHere', 'Type or speak') + '"> ' + MF.micBtn('ch-in') + ' <button class="btn" id="ch-send">' + MF.icon('arrow') + t('send', 'Send') + '</button></div>' +
        src('Your agent, using sample programs on this device');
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
