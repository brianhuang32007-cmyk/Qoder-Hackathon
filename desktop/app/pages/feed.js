/* Find = a feed laid out like BearRok's "Feed" tab: category rail on the left,
   a toolbar (search, Filters dropdown, sort), removable filter chips, and a list
   of horizontal cards with a real photo on the left.
   Photos come from Wikimedia Commons (freely licensed), found by generic
   keywords for each program (never the owner's data), cached on this device,
   and credited on the card. Offline, the card falls back to a drawn cover.
   Replaces the '/results' and '/matches' routes. */
(function () {
  if (!window.MF) return;
  var t = function (k, en) { return MF.t(k, en); };
  var esc = MF.esc;

  /* ---------- Photos from Wikimedia Commons ---------- */
  var CACHE_KEY = 'mf_img_cache_v1';
  var cache = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch (e) { cache = {}; }
  var pending = {};
  function saveCache() { try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch (e) {} }

  // Generic search words chosen from the program text, so photos fit the program.
  function keywordsFor(p) {
    var s = ((p.name || '') + ' ' + (p.story || '') + ' ' + (p.provider || '')).toLowerCase();
    if (/vandal|graffiti|broken window/.test(s)) return 'graffiti storefront San Francisco';
    if (/accessib|ada\b|barrier|disab/.test(s)) return 'wheelchair accessible entrance ramp building';
    if (/disaster|fire|accident/.test(s)) return 'storefront fire damage repair';
    if (/energy|green|solar|efficien|electric/.test(s)) return 'rooftop solar panels San Francisco';
    if (/family leave|paid family|parental/.test(s)) return 'family owned shop owner';
    if (/hero|veteran|first responder|military/.test(s)) return 'veteran small business owner';
    if (/downtown|vibran/.test(s)) return 'Downtown San Francisco Market Street shops';
    if (/food truck|truck|taqueria|mobile food/.test(s)) return 'San Francisco food truck';
    if (/kitchen|restaurant|cafe|bakery|food/.test(s)) return 'San Francisco restaurant kitchen';
    if (/tailor|sew|alteration|garment/.test(s)) return 'tailor sewing machine shop';
    if (/bike|bicycle/.test(s)) return 'bicycle repair shop';
    if (/women|woman|amber|female/.test(s)) return 'woman shop owner storefront';
    if (/latino|adelante|mission|hispanic/.test(s)) return 'Mission District San Francisco storefront';
    if (/chinatown|legacy|heritage/.test(s)) return 'San Francisco Chinatown shop';
    if (/crowd|kiva/.test(s) || p.type === 'crowdfunded_loan') return 'San Francisco small business owner shop';
    if (/fellowship|growth|nase/.test(s)) return 'small business owner shop counter';
    if (p.type === 'competition') return 'entrepreneurs pitch competition';
    if (p.type === 'microloan' || /loan|guarantee|capital|calcap/.test(s)) return 'San Francisco neighborhood storefronts';
    return 'San Francisco small business street';
  }

  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function stripTags(html) { var d = document.createElement('div'); d.innerHTML = html || ''; return (d.textContent || '').trim().slice(0, 60); }

  function fetchPhotos(q) {
    if (cache['q:' + q]) return Promise.resolve(cache['q:' + q]);
    if (pending[q]) return pending[q];
    var url = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=' +
      encodeURIComponent('filetype:bitmap ' + q) + '&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|extmetadata' +
      '&iiextmetadatafilter=LicenseShortName|Artist&iiurlwidth=640&format=json&origin=*';
    pending[q] = fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      var list = Object.values((d.query && d.query.pages) || {}).map(function (pg) {
        var ii = (pg.imageinfo || [])[0] || {}, m = ii.extmetadata || {};
        return { url: ii.thumburl, page: ii.descriptionurl, license: (m.LicenseShortName && m.LicenseShortName.value) || '', artist: stripTags(m.Artist && m.Artist.value) };
      }).filter(function (x) { return x.url && /\.(jpe?g|png|webp)/i.test(x.url); });
      cache['q:' + q] = list; saveCache(); delete pending[q];
      return list;
    }).catch(function () { delete pending[q]; return []; });
    return pending[q];
  }
  // Fill every card photo on screen; each program gets a stable pick for its keyword.
  function loadPhotos(root) {
    root.querySelectorAll('[data-photo-for]').forEach(function (box) {
      var id = box.getAttribute('data-photo-for');
      var prog = (MF.PROGRAMS || []).filter(function (p) { return p.id === id; })[0];
      if (!prog) return;
      var q = keywordsFor(prog);
      fetchPhotos(q).then(function (list) {
        if (!list.length || !box.isConnected) return;
        var pick = list[hash(id) % list.length];
        var img = new Image();
        img.alt = '';
        img.loading = 'lazy';
        img.referrerPolicy = 'no-referrer';
        img.onload = function () { box.classList.add('has-photo'); };
        img.onerror = function () { img.remove(); };
        img.src = pick.url;
        box.appendChild(img);
        var credit = box.parentElement && box.parentElement.querySelector('.feed-credit');
        if (credit) credit.innerHTML = 'Photo: ' + esc(pick.artist || 'Wikimedia Commons') + (pick.license ? ', ' + esc(pick.license) : '') + ' <a href="' + esc(pick.page || 'https://commons.wikimedia.org') + '" target="_blank" rel="noopener">source</a>';
      });
    });
  }
  MF.programPhotoKeywords = keywordsFor;

  /* ---------- Feed state ---------- */
  var CATS = [
    ['all', 'All', 'results'], ['grant', 'Grants', 'leaf'], ['microloan', 'Small loans', 'money'],
    ['crowdfunded_loan', 'Crowdfunded loans', 'agents'], ['competition', 'Competitions', 'star'],
    ['saved', 'Saved', 'star'], ['hidden', 'Not for me', 'x']
  ];
  var SORTS = [['best', 'Best match'], ['deadline', 'Deadline soonest'], ['amount', 'Largest amount'], ['checked', 'Recently checked']];
  var ui = { cat: 'all', q: '', sort: 'best', filtersOpen: false, f: { status: [], deadline: '', route: [], noInterest: false } };
  var lastHidden = null;

  function S() { return MF.state || {}; }
  function daysLeft(d) { if (!d) return null; var n = Math.ceil((new Date(d) - new Date()) / 86400000); return isNaN(n) ? null : n; }
  var COUNTRY_NAMES = { US: 'United States', USA: 'United States' };
  function placeText(p) {
    var regions = (p.regions || []).filter(Boolean), countries = (p.countries || []).filter(Boolean).map(function (c) { return COUNTRY_NAMES[c] || c; });
    var parts = regions.concat(countries);
    return parts.length ? parts.join(', ') : 'San Francisco';
  }
  function amountText(p) { return MF.amountText ? MF.amountText(p) : MF.money(p.amountMax || p.amountMin || 0); }
  var TYPE = {
    grant: ['Grant', 'not repaid', 'feed-t-grant'], microloan: ['Small loan', 'must be repaid', 'feed-t-loan'],
    crowdfunded_loan: ['Crowdfunded loan', 'must be repaid', 'feed-t-loan'], competition: ['Competition', 'prize', 'feed-t-comp']
  };

  function allMatches() {
    var p = S().profile;
    var m = [];
    try { m = p ? MF.match(p) : []; } catch (e) { m = []; }
    return m.filter(function (x) { return x && x.program; });
  }
  function searched(list) {
    var words = ui.q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return list;
    return list.filter(function (m) {
      var p = m.program;
      var hay = [p.name, p.provider, p.story, p.type, p.fieldPartner || '', (p.rules || []).map(function (r) { return r.text; }).join(' ')].join(' ').toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  function filtered(list) {
    var f = ui.f;
    return list.filter(function (m) {
      var p = m.program;
      if (f.status.length && f.status.indexOf(m.status) < 0) return false;
      if (f.deadline) { var d = daysLeft(p.deadline); if (d == null || d > Number(f.deadline)) return false; }
      if (f.route.length && f.route.indexOf(p.applyRoute) < 0) return false;
      // "No interest": grants and prizes, and loans that state 0%. A loan with no stated rate is not shown as interest-free.
      if (f.noInterest && p.loan && p.loan.rate !== 0) return false;
      return true;
    });
  }
  function inCat(list, cat) {
    var saved = S().saved || [], hidden = S().hiddenPrograms || [];
    if (cat === 'hidden') return list.filter(function (m) { return hidden.indexOf(m.program.id) >= 0; });
    var visible = list.filter(function (m) { return hidden.indexOf(m.program.id) < 0; });
    if (cat === 'saved') return visible.filter(function (m) { return saved.indexOf(m.program.id) >= 0; });
    if (cat === 'all') return visible;
    return visible.filter(function (m) { return m.program.type === cat; });
  }
  function sorted(list) {
    var l = list.slice();
    if (ui.sort === 'deadline') l.sort(function (a, b) { return (daysLeft(a.program.deadline) || 1e9) - (daysLeft(b.program.deadline) || 1e9); });
    else if (ui.sort === 'amount') l.sort(function (a, b) { return (b.program.amountMax || 0) - (a.program.amountMax || 0); });
    else if (ui.sort === 'checked') l.sort(function (a, b) { return String(b.program.lastVerified || '').localeCompare(String(a.program.lastVerified || '')); });
    return l; // 'best' keeps the agent's ranking (grants first, then lowest-cost loans)
  }
  function activeCount() { var f = ui.f; return f.status.length + (f.deadline ? 1 : 0) + f.route.length + (f.noInterest ? 1 : 0); }

  /* ---------- Card ---------- */
  function card(m) {
    var p = m.program, ty = TYPE[p.type] || ['Program', '', ''], d = daysLeft(p.deadline);
    var saved = (S().saved || []).indexOf(p.id) >= 0, hidden = (S().hiddenPrograms || []).indexOf(p.id) >= 0;
    var due = d == null ? '' : d < 0 ? t('closed', 'Closed') : d === 0 ? t('closes_today', 'Closes today') : t('closes_in', 'Closes in') + ' ' + d + ' ' + t('days', 'days');
    var place = placeText(p);
    var status = m.status === 'likely' ? '<span class="feed-status likely">? ' + esc(t('likely', 'You may qualify')) + '</span>' : '<span class="feed-status yes">&#10003; ' + esc(t('qualify', 'You qualify')) + '</span>';
    var actions = hidden
      ? '<button type="button" class="btn ghost" data-feed-unhide="' + esc(p.id) + '">' + MF.icon('arrow') + ' ' + esc(t('bring_back', 'Bring back')) + '</button>'
      : '<button type="button" class="btn ghost" data-feed-save="' + esc(p.id) + '" aria-pressed="' + saved + '">' + MF.icon('star') + ' ' + esc(saved ? t('saved', 'Saved') : t('save', 'Save')) + '</button>' +
        '<button type="button" class="btn ghost" data-feed-hide="' + esc(p.id) + '">' + MF.icon('x') + ' ' + esc(t('not_for_me', 'Not for me')) + '</button>' +
        '<a class="btn ghost" href="#/review/' + esc(p.id) + '">' + MF.icon('scale') + ' ' + esc(t('review_terms', 'Review terms')) + '</a>' +
        '';
    return '<li class="feed-row">' +
      '<div class="feed-media"><a class="feed-photo feed-art ' + ty[2] + '" href="#/program/' + esc(p.id) + '" data-photo-for="' + esc(p.id) + '" aria-label="' + esc(p.name) + '">' + (MF.programArt ? MF.programArt(p) : MF.icon('leaf')) + '</a><p class="feed-credit"></p></div>' +
      '<div class="feed-body">' +
        '<div class="feed-meta"><span class="feed-type ' + ty[2] + '">' + esc(ty[0]) + ' <span>(' + esc(ty[1]) + ')</span></span>' +
          (due ? '<span>' + MF.icon('bell') + ' ' + esc(due) + '</span>' : '') + '<span>' + esc(place) + '</span>' + (MF.sourceBadge ? MF.sourceBadge(p) : (p.sample ? '<span class="badge sample">' + esc(t('sample', 'Sample')) + '</span>' : '')) + '</div>' +
        '<h3 class="feed-title"><a href="#/program/' + esc(p.id) + '">' + esc(p.name) + '</a></h3>' +
        '<p class="feed-org">' + esc(p.provider || '') + (p.applyRoute === 'field_partner' && p.fieldPartner ? ' <span>' + esc(t('via', 'via')) + ' ' + esc(p.fieldPartner) + '</span>' : '') + '</p>' +
        '<p class="feed-story">' + esc(p.story || '') + '</p>' +
        '<div class="feed-why">' + status + ' <span class="feed-amount">' + esc(amountText(p)) + '</span>' + (m.reason ? '<span class="feed-reason">' + esc(m.reason) + '</span>' : '') + '</div>' +
        '<div class="actions feed-actions">' + actions + '</div>' +
        '<p class="feed-source meta">' + esc(t('source', 'Source')) + ': ' + esc(m.source === 'agent server' ? t('src_server', 'Matcher agent on the agent server') : t('src_device', 'Matcher on this device')) + ' &middot; ' + esc(t('last_checked', 'Last checked')) + ' ' + esc(p.lastVerified || '') + '</p>' +
      '</div></li>';
  }

  function pill(group, value, label, on, count) {
    return '<button type="button" class="feed-pill" data-feed-f="' + group + '" data-v="' + esc(value) + '" aria-pressed="' + on + '">' + esc(label) + (count != null ? '<span>' + count + '</span>' : '') + '</button>';
  }

  function render() {
    var base = searched(allMatches());
    var visible = filtered(inCat(base, ui.cat));
    var results = sorted(visible);
    var rail = CATS.map(function (c) {
      var n = inCat(base, c[0]).length;
      if ((c[0] === 'hidden' || c[0] === 'saved') && n === 0 && ui.cat !== c[0]) return '';
      return '<button type="button" class="feed-cat" data-feed-cat="' + c[0] + '" aria-pressed="' + (ui.cat === c[0]) + '">' + MF.icon(c[2]) + '<span>' + esc(t('cat_' + c[0], c[1])) + '</span><b>' + n + '</b></button>';
    }).join('');
    var f = ui.f, cnt = activeCount();
    var panel = ui.filtersOpen ? '<div class="feed-filter-panel" role="group" aria-label="Filters">' +
      '<div class="feed-fp-head"><b>' + esc(t('filters', 'Filters')) + '</b><span>' + results.length + ' ' + esc(t('of', 'of')) + ' ' + inCat(base, ui.cat).length + ' ' + esc(t('match', 'match')) + '</span></div>' +
      '<fieldset><legend>' + esc(t('f_status', 'Do I qualify?')) + '</legend><div class="feed-pills">' +
        pill('status', 'qualifies', t('qualify', 'You qualify'), f.status.indexOf('qualifies') >= 0) + pill('status', 'likely', t('likely', 'You may qualify'), f.status.indexOf('likely') >= 0) + '</div></fieldset>' +
      '<fieldset><legend>' + esc(t('f_deadline', 'Deadline')) + '</legend><div class="feed-pills">' +
        pill('deadline', '', t('any', 'Any'), !f.deadline) + pill('deadline', '30', t('within_30', 'Within 30 days'), f.deadline === '30') + pill('deadline', '90', t('within_90', 'Within 90 days'), f.deadline === '90') + '</div></fieldset>' +
      '<fieldset><legend>' + esc(t('f_route', 'How to apply')) + '</legend><div class="feed-pills">' +
        pill('route', 'direct', t('apply_direct', 'Apply directly'), f.route.indexOf('direct') >= 0) + pill('route', 'field_partner', t('via_partner', 'Through a local partner'), f.route.indexOf('field_partner') >= 0) + '</div></fieldset>' +
      '<fieldset><legend>' + esc(t('f_only', 'Only show')) + '</legend><div class="feed-pills">' + pill('noInterest', '1', t('no_interest', 'No interest'), f.noInterest) + '</div></fieldset>' +
      '<div class="actions feed-fp-foot"><button type="button" class="btn ghost" data-feed-clear="1"' + (cnt ? '' : ' disabled') + '>' + esc(t('clear_all', 'Clear all')) + '</button><button type="button" class="btn" data-feed-close="1">' + esc(t('show', 'Show')) + ' ' + results.length + ' ' + esc(results.length === 1 ? t('result', 'result') : t('results_word', 'results')) + '</button></div></div>' : '';
    var chips = [];
    f.status.forEach(function (s) { chips.push(['status', s, s === 'likely' ? t('likely', 'You may qualify') : t('qualify', 'You qualify')]); });
    if (f.deadline) chips.push(['deadline', f.deadline, t('within', 'Within') + ' ' + f.deadline + ' ' + t('days', 'days')]);
    f.route.forEach(function (r) { chips.push(['route', r, r === 'direct' ? t('apply_direct', 'Apply directly') : t('via_partner', 'Through a local partner')]); });
    if (f.noInterest) chips.push(['noInterest', '1', t('no_interest', 'No interest')]);
    var chipHtml = chips.length ? '<div class="feed-active">' + chips.map(function (c) { return '<button type="button" class="feed-chip" data-feed-f="' + c[0] + '" data-v="' + esc(c[1]) + '">' + esc(c[2]) + ' ' + MF.icon('x') + '</button>'; }).join('') + '</div>' : '';
    var empty = !S().profile ? '<div class="empty"><h3>' + esc(t('feed_noprofile', 'Tell your agent about your business first')) + '</h3><a class="btn" href="#/profile">' + esc(t('go_profile', 'Open your profile')) + '</a></div>'
      : '<div class="empty"><h3>' + esc(cnt || ui.q ? t('feed_nofilter', 'Nothing matches those filters') : ui.cat === 'saved' ? t('feed_nosaved', 'Nothing saved yet') : t('feed_none', 'Nothing here right now')) + '</h3><p class="sub">' +
        esc(cnt || ui.q ? t('feed_nofilter_sub', 'Try fewer words, another category, or clear the filters.') : t('feed_none_sub', 'Your agent keeps looking. New programs appear here once they are checked.')) + '</p>' +
        (cnt ? '<button type="button" class="btn ghost" data-feed-clear="1">' + esc(t('clear_filters', 'Clear filters')) + '</button>' : '') + '</div>';
    return '<section class="feed">' +
      '<div class="page-head"><div><h1>' + esc(t('nav_find', 'Find')) + '</h1><p class="sub">' + esc(t('feed_sub', 'Money your agent found for your business. Grants are not repaid; loans must be paid back.')) + '</p></div>' + MF.speakBtn(t('feed_speak', 'Find. Money your agent found for your business.')) + '</div>' +
      '<div class="feed-layout"><nav class="feed-rail" aria-label="' + esc(t('categories', 'Categories')) + '">' + rail + '</nav>' +
      '<div class="feed-column"><div class="feed-toolbar">' +
        '<label class="feed-search">' + MF.icon('results') + '<input type="search" id="feed-q" value="' + esc(ui.q) + '" placeholder="' + esc(t('feed_search', 'Search by name, provider, place or rule')) + '" aria-label="Search the feed"></label>' +
        '<div class="feed-filter-wrap"><button type="button" class="btn ghost feed-filter-btn" data-feed-toggle="1" aria-expanded="' + ui.filtersOpen + '">' + MF.icon('settings') + ' ' + esc(t('filters', 'Filters')) + (cnt ? '<span class="feed-fcount">' + cnt + '</span>' : '') + '</button>' + panel + '</div>' +
        '<select id="feed-sort" aria-label="Sort by">' + SORTS.map(function (s) { return '<option value="' + s[0] + '"' + (ui.sort === s[0] ? ' selected' : '') + '>' + esc(t('sort_' + s[0], s[1])) + '</option>'; }).join('') + '</select>' +
      '</div>' + chipHtml +
      (results.length ? '<ul class="feed-list">' + results.map(card).join('') + '</ul>' : empty) +
      '<p class="disclaimer">' + esc(t('feed_disclaimer_real', 'Real programs found and checked by your agent on 2026-12-04. Photos: Wikimedia Commons. Always confirm details on the official site before applying. MicroFind compares options; it is not financial advice.')) + ' ' + esc(t('feed_photos', 'Photos are from Wikimedia Commons.')) + '</p>' +
      '</div></div>' +
      (lastHidden ? '<div class="toast feed-toast" role="status">' + esc(t('removed', 'Removed. You will see it under Not for me.')) + ' <button type="button" class="btn ghost" data-feed-undo="1">' + esc(t('undo', 'Undo')) + '</button></div>' : '') +
      '</section>';
  }

  function rerender() { var y = window.scrollY; if (MF.render) MF.render(); window.scrollTo(0, y); }

  function mount(root) {
    loadPhotos(root);
    S().matchesSeen || (MF.state.matchesSeen = true, MF.save && MF.save());
    var q = root.querySelector('#feed-q'), timer = null;
    if (q) q.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { ui.q = q.value; var pos = q.selectionStart; rerender(); var nq = document.getElementById('feed-q'); if (nq) { nq.focus(); try { nq.setSelectionRange(pos, pos); } catch (e) {} } }, 250);
    });
    var sort = root.querySelector('#feed-sort');
    if (sort) sort.addEventListener('change', function () { ui.sort = sort.value; rerender(); });
    root.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('button');
      if (!el) return;
      var v;
      if ((v = el.getAttribute('data-feed-cat'))) { ui.cat = v; rerender(); }
      else if (el.hasAttribute('data-feed-toggle')) { ui.filtersOpen = !ui.filtersOpen; rerender(); }
      else if (el.hasAttribute('data-feed-close')) { ui.filtersOpen = false; rerender(); }
      else if (el.hasAttribute('data-feed-clear')) { ui.f = { status: [], deadline: '', route: [], noInterest: false }; rerender(); }
      else if ((v = el.getAttribute('data-feed-f'))) {
        var val = el.getAttribute('data-v');
        if (v === 'deadline') ui.f.deadline = ui.f.deadline === val ? '' : val;
        else if (v === 'noInterest') ui.f.noInterest = !ui.f.noInterest;
        else { var arr = ui.f[v]; var i = arr.indexOf(val); if (i >= 0) arr.splice(i, 1); else arr.push(val); }
        rerender();
      }
      else if ((v = el.getAttribute('data-feed-save'))) {
        var saved = (S().saved || []).slice(), j = saved.indexOf(v);
        if (j >= 0) saved.splice(j, 1); else saved.push(v);
        MF.set({ saved: saved }); MF.toast(j >= 0 ? t('unsaved', 'Removed from saved') : t('saved_toast', 'Saved'));
      }
      else if ((v = el.getAttribute('data-feed-hide'))) {
        var hid = (S().hiddenPrograms || []).slice(); if (hid.indexOf(v) < 0) hid.push(v);
        lastHidden = v; MF.set({ hiddenPrograms: hid });
        setTimeout(function () { if (lastHidden === v) { lastHidden = null; rerender(); } }, 6000);
      }
      else if ((v = el.getAttribute('data-feed-unhide')) || el.hasAttribute('data-feed-undo')) {
        var id = v || lastHidden; lastHidden = null;
        MF.set({ hiddenPrograms: (S().hiddenPrograms || []).filter(function (x) { return x !== id; }) });
      }
    });
    // Close the filter panel on a click outside it.
    if (ui.filtersOpen) setTimeout(function () {
      document.addEventListener('click', function off(e) {
        if (!e.target.closest || e.target.closest('.feed-filter-wrap')) return;
        document.removeEventListener('click', off, true);
        if (ui.filtersOpen) { ui.filtersOpen = false; rerender(); }
      }, true);
    }, 0);
  }

  ['/results', '/matches'].forEach(function (path) {
    MF.page(path, { title: 'Find', nav: true, auth: true, render: render, mount: mount });
  });
})();
