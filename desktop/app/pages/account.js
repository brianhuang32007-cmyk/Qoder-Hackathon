(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var esc = function (s) { return MF.esc(s == null ? '' : s); };
  var S = function () { return MF.state; };
  // Page header: back link, h1, one plain line, and the page's main action on the right.
  // The top bar already has a page-wide "Read aloud" button, so no second speak button here.
  function head(title, back, desc, actionsHtml) {
    return (back ? MF.backLink(back, t('back', 'Back')) : '') + MF.pageHead(title, desc, actionsHtml);
  }
  // Section with a title, a one-line explanation under it, then the body.
  function sec(title, desc, body, extra) {
    return MF.section(title, (desc ? '<p class="sub">' + esc(desc) + '</p>' : '') + body, '', extra);
  }
  function field(id, label, input, hint) {
    return '<div class="field"><label for="' + id + '">' + esc(label) + '</label>' + input +
      (hint ? '<p class="hint">' + esc(hint) + '</p>' : '') + '</div>';
  }
  function marker(pin) {
    var h = 5381, s = 'mf-pin:' + pin;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return 'h' + h.toString(36);
  }
  function fmtDate(d) { try { return new Date(d).toLocaleDateString(); } catch (e) { return String(d); } }

  // ---------- /account ----------
  MF.page('/account', {
    title: 'Account and security', nav: true, auth: true,
    render: function () {
      var u = S().user || {};
      if (!u.since) { u.since = new Date().toISOString(); S().user = u; MF.save(); }
      var hasPin = !!u.pinMarker;
      var pinInput = function (id) { return '<input id="' + id + '" type="password" inputmode="numeric" maxlength="8" autocomplete="off">'; };
      return head(t('account', 'Account and security'), '/me',
          t('accountDesc', 'Change your name, phone and PIN, or sign out of this device.'),
          '<a class="btn ghost" href="#/privacy">' + MF.icon('shield') + ' ' + t('privacyTerms', 'Privacy and terms') + '</a>') +
        '<div class="stack-lg"><div class="cols-2">' +
          sec(t('yourDetails', 'Your details'), t('signedInSince', 'Signed in since') + ' ' + fmtDate(u.since) + '.',
            field('ac-name', t('name', 'Name'), '<input id="ac-name" autocomplete="name" value="' + esc(u.name || '') + '">') +
            field('ac-phone', t('phone', 'Phone'), '<input id="ac-phone" type="tel" autocomplete="tel" value="' + esc(u.phone || '') + '">') +
            '<div class="form-actions"><button type="button" class="btn" id="ac-save">' + MF.icon('check') + ' ' + t('saveDetails', 'Save details') + '</button></div>') +
          sec(hasPin ? t('changePin', 'Change PIN') : t('setPin', 'Set a PIN'), t('pinLocal', 'Your PIN stays on this device. It is never shown.'),
            (hasPin ? field('ac-cur', t('currentPin', 'Current PIN'), pinInput('ac-cur')) : '') +
            field('ac-new', t('newPin', 'New PIN'), pinInput('ac-new'), t('pinRule', 'Use 4 to 8 numbers.')) +
            field('ac-conf', t('confirmPin', 'Type new PIN again'), pinInput('ac-conf')) +
            '<p class="hint" id="ac-pin-msg" role="status" style="color:var(--red);font-weight:600"></p>' +
            '<div class="form-actions"><button type="button" class="btn" id="ac-pin">' + MF.icon('shield') + ' ' + t('savePin', 'Save PIN') + '</button></div>') +
        '</div>' +
        '<div class="cols-2">' +
          sec(t('signOut', 'Sign out'), t('logoutHint', 'Your data stays on this device. Sign in again any time.'),
            '<div class="actions"><button type="button" class="btn ghost" id="ac-logout">' + MF.icon('back') + ' ' + t('logOut', 'Log out') + '</button></div>') +
          sec(t('deleteAccount', 'Delete my account'), t('deleteHint', 'This removes your profile, papers, sales, reminders and history from this device.'),
            '<div class="actions"><button type="button" class="btn danger" id="ac-delete">' + MF.icon('x') + ' ' + t('deleteAccount', 'Delete my account') + '</button></div>') +
        '</div></div>';
    },
    mount: function (root) {
      root.querySelector('#ac-save').onclick = function () {
        var name = root.querySelector('#ac-name').value.trim();
        var phone = root.querySelector('#ac-phone').value.trim();
        if (!name) { MF.toast(t('needName', 'Please enter your name.')); return; }
        var u = Object.assign({}, S().user || {}, { name: name, phone: phone });
        MF.log('Updated account details');
        MF.set({ user: u });
        MF.toast(t('saved', 'Saved'));
      };
      root.querySelector('#ac-pin').onclick = function () {
        var msg = root.querySelector('#ac-pin-msg');
        var u = S().user || {};
        var cur = root.querySelector('#ac-cur'), nw = root.querySelector('#ac-new').value, cf = root.querySelector('#ac-conf').value;
        if (u.pinMarker && (!cur || marker(cur.value) !== u.pinMarker)) { msg.textContent = t('pinWrong', 'Current PIN is not right.'); return; }
        if (!/^\d{4,8}$/.test(nw)) { msg.textContent = t('pinFormat', 'PIN must be 4 to 8 digits.'); return; }
        if (nw !== cf) { msg.textContent = t('pinMismatch', 'The two new PINs do not match.'); return; }
        MF.log('Changed PIN');
        MF.set({ user: Object.assign({}, u, { pinMarker: marker(nw), pinChanged: new Date().toISOString() }) });
        MF.toast(t('pinSaved', 'PIN saved'));
      };
      root.querySelector('#ac-logout').onclick = function () {
        MF.confirm(t('logoutQ', 'Log out of MicroFind on this device?'), function () {
          MF.set({ user: null }); MF.go('/welcome');
        });
      };
      root.querySelector('#ac-delete').onclick = function () {
        MF.confirm(t('deleteQ', 'Delete your account? Everything on this device will be erased: profile, papers, sales, reminders and history. This cannot be undone.'), function () {
          MF.reset(); MF.go('/welcome');
        });
      };
    }
  });

  // ---------- /privacy ----------
  function list(items) { return '<ul>' + items.map(function (i) { return '<li>' + esc(t(i, i)) + '</li>'; }).join('') + '</ul>'; }
  MF.page('/privacy', {
    title: 'Privacy and terms', nav: true, auth: true,
    render: function () {
      return head(t('privacyTerms', 'Privacy and terms'), '/me',
          t('privacyDesc', 'What is kept, what we never do, and the rules in plain words.'),
          '<a class="btn ghost" href="#/sharing">' + MF.icon('user') + ' ' + t('sharingShort', 'What I share') + '</a>') +
        '<div class="cols-3" style="margin-bottom:var(--s6)">' +
          sec(t('whatStored', 'What is stored'), t('deviceOnly', 'On this device only.'),
            list(['Your name, phone and PIN marker (never the PIN itself)', 'Your business profile', 'Papers, sales records and reminders you add', 'Programs you saved and what your agent did', 'Your language and settings'])) +
          sec(t('neverDone', 'What we never do'), t('neverDoneSub', 'These promises do not change.'),
            list(['We never sell your data.', 'Nothing is shared with anyone unless you say yes.', 'No lender can pay to rank higher.', 'We never submit or sign anything for you.'])) +
          sec(t('terms', 'Terms in plain words'), t('termsSub', 'What MicroFind is and is not.'),
            list(['MicroFind compares options side by side. It does not choose for you.', 'This is not financial or legal advice.', 'Programs are real and were checked on their official pages on 2026-12-04. Fictional warning examples are marked Sample.', 'You decide and apply yourself.'])) +
        '</div>' +
        sec(t('yourData', 'Your data'), t('yourDataSub', 'Keep a copy of everything, or erase it from this device.'),
          '<div class="actions">' +
            '<button type="button" class="btn" id="pv-dl">' + MF.icon('doc') + ' ' + t('downloadData', 'Download my data') + '</button>' +
            '<span class="spacer"></span>' +
            '<button type="button" class="btn danger" id="pv-del">' + MF.icon('x') + ' ' + t('deleteEverything', 'Delete everything') + '</button>' +
          '</div>', 'pv-data');
    },
    mount: function (root) {
      root.querySelector('#pv-dl').onclick = function () {
        try {
          var blob = new Blob([JSON.stringify(MF.state, null, 2)], { type: 'application/json' });
          var url = URL.createObjectURL(blob), a = document.createElement('a');
          a.href = url; a.download = 'microfind-my-data.json';
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
          MF.log('Downloaded my data'); MF.toast(t('downloaded', 'Download started'));
        } catch (e) { MF.toast(t('dlFail', 'Could not download. Please try again.')); }
      };
      root.querySelector('#pv-del').onclick = function () {
        MF.confirm(t('deleteAllQ', 'Delete everything on this device? This cannot be undone.'), function () { MF.reset(); MF.go('/welcome'); });
      };
    }
  });

  // ---------- /notifications ----------
  function buildNotifs() {
    var st = S(), out = [], now = new Date(), soon = new Date(); soon.setDate(soon.getDate() + 30);
    (st.reminders || []).forEach(function (r, i) {
      out.push({ id: 'rem:' + (r.id || r.title + r.date || i), title: r.title || t('reminder', 'Reminder'), text: r.date ? t('due', 'Due') + ' ' + r.date : '', date: r.date || '', link: r.link || '#/reminders' });
    });
    var ids = {};
    (st.saved || []).forEach(function (id) { ids[id] = 1; });
    try { if (st.profile) MF.match(st.profile).forEach(function (m) { if (m && m.program) ids[m.program.id] = 1; }); } catch (e) {}
    (MF.PROGRAMS || []).forEach(function (p) {
      if (!ids[p.id] || !p.deadline) return;
      var d = new Date(p.deadline);
      if (d >= new Date(now.toDateString()) && d <= soon) out.push({ id: 'dl:' + p.id + ':' + p.deadline, title: p.name + ' - ' + t('closesSoon', 'closes soon'), text: t('deadline', 'Deadline') + ' ' + p.deadline, date: p.deadline, link: '#/program/' + p.id });
    });
    (st.runs || []).slice(0, 20).forEach(function (r) {
      out.push({ id: 'run:' + r.id, title: (r.label || t('agentRun', 'Agent task')), text: t('status', 'Status') + ': ' + String(r.status || '').replace(/_/g, ' '), date: r.startedAt || '', link: '#/history' });
    });
    (st.notifications || []).forEach(function (n) {
      out.push({ id: 'n:' + n.id, title: n.title, text: n.text, date: n.date || '', link: n.link || '', readFlag: n.read });
    });
    var read = st.notifRead || [];
    out.forEach(function (n) { n.read = !!n.readFlag || read.indexOf(n.id) >= 0; });
    return out;
  }
  MF.unreadCount = function () {
    try { return buildNotifs().filter(function (n) { return !n.read; }).length; } catch (e) { return 0; }
  };
  function markRead(ids) {
    var read = (S().notifRead || []).slice();
    ids.forEach(function (id) { if (read.indexOf(id) < 0) read.push(id); });
    if (read.length > 500) read = read.slice(-500);
    MF.set({ notifRead: read });
  }
  MF.notifications = buildNotifs;
  MF.markNotifRead = markRead;
  MF.page('/notifications', {
    title: 'Notifications', nav: true, auth: true,
    render: function () {
      var items = buildNotifs();
      items.sort(function (a, b) { return (a.read - b.read) || (String(b.date) < String(a.date) ? -1 : 1); });
      var unread = items.filter(function (n) { return !n.read; }).length;
      var top = head(t('notifications', 'Notifications'), '/me',
        unread ? unread + ' ' + t('unreadLine', 'new. Deadlines, reminders and agent updates.') : t('allRead', 'You are up to date. Deadlines, reminders and agent updates show here.'),
        unread ? '<button type="button" class="btn ghost" id="nt-all">' + MF.icon('check') + ' ' + t('markAllRead', 'Mark all as read') + '</button>' : '');
      if (!items.length) return top +
        '<div class="empty"><h3>' + MF.icon('bell') + ' ' + t('nothingNew', 'Nothing new') + '</h3>' +
        '<p>' + t('noNotifs', 'Deadlines, reminders and agent updates will show here.') + '</p>' +
        '<div class="actions"><a class="btn" href="#/reminders">' + MF.icon('bell') + ' ' + t('reminders', 'Reminders') + '</a>' +
        '<a class="btn ghost" href="#/home">' + MF.icon('home') + ' ' + t('dashboard', 'Dashboard') + '</a></div></div>';
      var KIND = { rem: ['bell', 'Reminder'], dl: ['warn', 'Deadline'], run: ['agents', 'Agent'], n: ['chat', 'Update'] };
      function card(n) {
        var k = KIND[String(n.id).split(':')[0]] || KIND.n;
        return '<div class="card" data-id="' + esc(n.id) + '">' +
          '<div class="badges">' + (n.read ? '' : '<span class="badge info">' + t('new', 'New') + '</span>') +
            '<span class="badge">' + MF.icon(k[0]) + esc(t(k[1], k[1])) + '</span></div>' +
          '<h3>' + esc(n.title) + '</h3>' +
          (n.text ? '<p class="sub">' + esc(n.text) + '</p>' : '') +
          ((n.link || !n.read) ? '<div class="actions">' +
            (n.link ? '<button type="button" class="btn small" data-open="' + esc(n.link) + '">' + MF.icon('arrow') + ' ' + t('open', 'Open') + '</button>' : '') +
            (n.read ? '' : '<button type="button" class="btn ghost small" data-read>' + MF.icon('check') + ' ' + t('markRead', 'Mark as read') + '</button>') +
          '</div>' : '') +
          '</div>';
      }
      var fresh = items.filter(function (n) { return !n.read; }), old = items.filter(function (n) { return n.read; });
      return top +
        (fresh.length ? MF.section(t('newNotifs', 'New') + ' (' + fresh.length + ')', '<div class="grid">' + fresh.map(card).join('') + '</div>', '', 'plain') : '') +
        (old.length ? MF.section(t('earlier', 'Earlier') + ' (' + old.length + ')', '<div class="grid">' + old.map(card).join('') + '</div>', '', 'plain') : '');
    },
    mount: function (root) {
      var all = root.querySelector('#nt-all');
      if (all) all.onclick = function () { markRead(buildNotifs().map(function (n) { return n.id; })); };
      root.querySelectorAll('.card[data-id]').forEach(function (c) {
        var id = c.getAttribute('data-id');
        var r = c.querySelector('[data-read]');
        if (r) r.onclick = function () { markRead([id]); };
        var o = c.querySelector('[data-open]');
        if (o) o.onclick = function () {
          var link = o.getAttribute('data-open');
          markRead([id]);
          MF.go(link.replace(/^#/, ''));
        };
      });
    }
  });
})();
