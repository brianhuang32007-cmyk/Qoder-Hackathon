/* Notification dropdown under the top-bar bell.
   Uses MF.notifications() / MF.markNotifRead() from pages/account.js.
   Click the bell to open; click an item to mark it read and open it;
   "Mark all as read" keeps the list open; Escape or a click outside closes it. */
(function () {
  if (!window.MF) return;
  var open = false;
  var MAX = 8;

  function list() {
    var items = [];
    try { items = typeof MF.notifications === 'function' ? MF.notifications() : []; } catch (e) { items = []; }
    items.sort(function (a, b) { return (a.read - b.read) || (String(b.date) < String(a.date) ? -1 : String(b.date) > String(a.date) ? 1 : 0); });
    return items;
  }

  function when(d) {
    if (!d) return '';
    var t = new Date(d);
    if (isNaN(t)) return String(d);
    var days = Math.round((t - new Date()) / 86400000);
    if (days === 0) return MF.t('today', 'Today');
    if (days === 1) return MF.t('tomorrow', 'Tomorrow');
    if (days > 1 && days < 31) return MF.t('in_days', 'In') + ' ' + days + ' ' + MF.t('days', 'days');
    return t.toLocaleDateString();
  }

  function panelHtml() {
    var items = list();
    var unread = items.filter(function (n) { return !n.read; }).length;
    var head = '<div class="notif-head"><b>' + MF.esc(MF.t('notifications', 'Notifications')) + '</b>' +
      (unread ? '<span class="notif-unread">' + unread + ' ' + MF.esc(MF.t('unread', 'unread')) + '</span>' : '') + '</div>';
    var body = items.length ? '<ul class="notif-list" role="menu">' + items.slice(0, MAX).map(function (n) {
      return '<li role="none"><button type="button" role="menuitem" class="notif-item' + (n.read ? '' : ' unread') + '" data-notif-id="' + MF.esc(n.id) + '" data-notif-link="' + MF.esc(n.link || '') + '">' +
        '<span class="notif-dot" aria-hidden="true"></span>' +
        '<span class="notif-text"><span class="notif-title">' + MF.esc(n.title || '') + '</span>' +
        (n.text ? '<span class="notif-sub">' + MF.esc(n.text) + '</span>' : '') + '</span>' +
        '<span class="notif-when">' + MF.esc(when(n.date)) + '</span></button></li>';
    }).join('') + '</ul>'
      : '<p class="notif-empty">' + MF.esc(MF.t('notif_empty', 'Nothing new. Your agent will let you know when something comes up.')) + '</p>';
    var more = items.length > MAX ? '<span class="meta">' + (items.length - MAX) + ' ' + MF.esc(MF.t('more', 'more')) + '</span>' : '';
    var foot = '<div class="notif-foot actions">' +
      (unread ? '<button type="button" class="btn ghost" data-notif-all="1">' + MF.icon('check') + ' ' + MF.esc(MF.t('mark_all_read', 'Mark all as read')) + '</button>' : '') +
      '<a class="btn ghost" href="#/notifications" data-notif-see="1">' + MF.esc(MF.t('see_all', 'See all')) + '</a>' + more + '</div>';
    return head + body + foot;
  }

  function wrap() { return document.querySelector('.bell-wrap'); }

  function show() {
    var w = wrap();
    if (!w) return;
    var p = w.querySelector('.notif-panel');
    if (!p) { p = document.createElement('div'); p.className = 'notif-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', MF.t('notifications', 'Notifications')); w.appendChild(p); }
    p.innerHTML = panelHtml();
    var b = w.querySelector('[data-bell]');
    if (b) b.setAttribute('aria-expanded', 'true');
    open = true;
  }
  function hide() {
    var w = wrap();
    if (w) {
      var p = w.querySelector('.notif-panel');
      if (p) p.remove();
      var b = w.querySelector('[data-bell]');
      if (b) b.setAttribute('aria-expanded', 'false');
    }
    open = false;
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    var bell = t.closest && t.closest('[data-bell]');
    if (bell) { e.preventDefault(); e.stopPropagation(); if (open) hide(); else show(); return; }
    var item = t.closest && t.closest('[data-notif-id]');
    if (item) {
      var id = item.getAttribute('data-notif-id'), link = item.getAttribute('data-notif-link');
      hide();
      if (typeof MF.markNotifRead === 'function') MF.markNotifRead([id]);
      if (link) { location.hash = link.charAt(0) === '#' ? link : '#' + link; }
      return;
    }
    if (t.closest && t.closest('[data-notif-all]')) {
      var ids = list().filter(function (n) { return !n.read; }).map(function (n) { return n.id; });
      if (typeof MF.markNotifRead === 'function') MF.markNotifRead(ids);
      // MF.set re-rendered the top bar; reopen the list so the owner sees it cleared.
      setTimeout(show, 0);
      return;
    }
    if (t.closest && t.closest('[data-notif-see]')) { hide(); return; }
    if (open && !(t.closest && t.closest('.notif-panel'))) hide();
  }, true);

  document.addEventListener('keydown', function (e) { if (open && e.key === 'Escape') { hide(); var b = document.querySelector('[data-bell]'); if (b) b.focus(); } });
  window.addEventListener('hashchange', function () { open = false; });

  // If a background re-render (live events) rebuilds the top bar while the list is open, keep it open.
  if (MF.render) {
    var orig = MF.render;
    MF.render = function () { var wasOpen = open; var r = orig.apply(this, arguments); if (wasOpen) setTimeout(show, 0); return r; };
  }
})();
