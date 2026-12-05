/* MicroFind memory: an Obsidian-style notes vault, note editor, graph view,
   and the agent context API (MF.memoryContext, MF.memoryNotes, MF.memorySearch).
   Plain JS, no modules. Data lives in MF.state.memory = { notes: [...] }. */
(function () {
  var MF = window.MF;
  var t = function (k, e) { return MF.t ? MF.t(k, e) : e; };
  var esc = function (s) { return MF.esc(s == null ? '' : s); };

  var TYPE_LABEL = { food: 'Food truck or restaurant', retail: 'Retail shop', tailoring: 'Tailoring or alterations', salon: 'Salon', repair: 'Repairs', other: 'Something else' };
  var GROUP_LABEL = { savings_group: 'Lending circle or savings group', cooperative: 'Cooperative', association: 'Merchants association', other: 'Group' };
  var COLORS = { note: '#1e7a4f', tag: '#e3a33b', profile: '#0f3d2a', fact: '#1a7fc1' };

  /* ------------------------------------------------------------ helpers */
  function has(v) { return v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length); }
  function nowIso() { return new Date().toISOString(); }
  function newId() { return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function reEsc(s) { return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function low(s) { return String(s || '').trim().toLowerCase(); }
  function uniq(arr) { var o = [], seen = {}; arr.forEach(function (x) { var k = low(x); if (k && !seen[k]) { seen[k] = 1; o.push(x); } }); return o; }
  function qp(name) {
    var h = location.hash || '', i = h.indexOf('?');
    if (i < 0) return '';
    var parts = h.slice(i + 1).split('&');
    for (var j = 0; j < parts.length; j++) {
      var kv = parts[j].split('=');
      if (decodeURIComponent(kv[0]) === name) { try { return decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); } catch (e) { return kv[1] || ''; } }
    }
    return '';
  }
  function fmtWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso); if (isNaN(d)) return '';
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var day = new Date(d); day.setHours(0, 0, 0, 0);
    var diff = Math.round((today - day) / 86400000);
    var time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    if (diff === 0) return t('mem_today', 'Today') + ' ' + time;
    if (diff === 1) return t('mem_yesterday', 'Yesterday') + ' ' + time;
    return d.toLocaleDateString();
  }
  function money(n) { return MF.money ? MF.money(n) : String(n); }
  function yesNo(v) { return v ? t('yes', 'Yes') : t('no', 'No'); }

  /* ------------------------------------------------------------ parsing */
  function stripCode(s) { return String(s || '').replace(/```[\s\S]*?(```|$)/g, ' ').replace(/`[^`\n]*`/g, ' '); }
  var WIKI = /\[\[([^\[\]|\n]+)(?:\|([^\[\]\n]*))?\]\]/g;
  var TAG = /(^|\s)#([\p{L}][\p{L}\p{N}_-]*)/gu;
  function linksOf(body) {
    var out = [], m, s = stripCode(body);
    WIKI.lastIndex = 0;
    while ((m = WIKI.exec(s))) out.push(m[1].trim());
    return uniq(out);
  }
  function tagsIn(body) {
    var out = [], m, s = stripCode(body);
    TAG.lastIndex = 0;
    while ((m = TAG.exec(s))) out.push(m[2].toLowerCase());
    return uniq(out);
  }
  function parseManual(v) {
    return uniq(String(v || '').split(/[,\s]+/).map(function (x) { return x.replace(/^#+/, '').trim().toLowerCase(); }).filter(Boolean));
  }
  function tagsOf(n) { return uniq((n.manualTags || []).concat(tagsIn(n.body))); }
  function plain(body) {
    return String(body || '').replace(/```/g, '').replace(/\[\[([^\]|]+)(\|([^\]]*))?\]\]/g, function (_, a, b, c) { return c || a; })
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^#{1,3}\s+/gm, '').replace(/^\s*[-*+]\s+\[[ xX]\]\s+/gm, '').replace(/^\s*[-*+]\s+/gm, '')
      .replace(/[*_`]/g, '').replace(/\n{2,}/g, '\n').trim();
  }

  /* ------------------------------------------------------------ store */
  function profileFacts(p, opts) {
    opts = opts || {};
    var f = [];
    if (!p) return f;
    if (has(p.businessName)) f.push(['Business name', p.businessName]);
    if (has(p.businessType)) f.push(['Business type', TYPE_LABEL[p.businessType] || p.businessType]);
    var place = [p.neighborhood, p.town, p.region, p.country].filter(has).join(', ');
    if (place) f.push(['Place', place]);
    if (has(p.yearsOperating)) f.push(['Years running', p.yearsOperating + ' ' + (Number(p.yearsOperating) === 1 ? 'year' : 'years')]);
    if (typeof p.registered === 'boolean') f.push(['Registered', yesNo(p.registered)]);
    if (has(p.monthlySales)) f.push(['Sales each month', 'about ' + money(p.monthlySales)]);
    if (has(p.workers)) f.push(['Workers', p.workers]);
    if (has(p.amountNeeded)) f.push(['Money needed', money(p.amountNeeded)]);
    if (has(p.purpose)) f.push(['Money is for', p.purpose]);
    if (typeof p.hasBank === 'boolean') f.push(['Business bank account', yesNo(p.hasBank)]);
    if (typeof p.hasMobileMoney === 'boolean') f.push(['Payment apps (Zelle, Square, Cash App)', yesNo(p.hasMobileMoney)]);
    if (typeof p.womanOwned === 'boolean') f.push(['Woman owned', yesNo(p.womanOwned)]);
    if (!opts.noGroups) (p.memberships || []).forEach(function (g) {
      if (!g || !has(g.name)) return;
      f.push(['Group', g.name + ' (' + (GROUP_LABEL[g.groupType] || g.groupType || 'group').toLowerCase() + (g.borrowsThroughIt ? ', borrows through it' : '') + ')']);
    });
    if (!opts.noGoals && goalList(p).length) f.push(['Goals', goalList(p).join('; ')]);
    if (Array.isArray(p.uncertain) && p.uncertain.length) f.push(['Not sure about', p.uncertain.join(', ')]);
    return f;
  }
  function goalList(p) {
    if (!p || !has(p.goals)) return [];
    if (Array.isArray(p.goals)) return p.goals.filter(has).map(String);
    return [String(p.goals)];
  }
  function mkNote(title, body, extra) {
    var n = { id: newId(), title: title, body: body, tags: [], manualTags: [], pinned: false, createdAt: nowIso(), updatedAt: nowIso(), useForAgent: true };
    for (var k in (extra || {})) n[k] = extra[k];
    n.tags = tagsOf(n);
    return n;
  }
  function seedNotes() {
    var p = MF.state.profile || null;
    var facts = profileFacts(p, { noGroups: true, noGoals: true }).filter(function (f) { return f[0] !== 'Not sure about'; });
    var biz = '# My business\n\n' +
      (facts.length ? facts.map(function (f) { return '- ' + f[0] + ': ' + f[1]; }).join('\n') :
        'Nothing written here yet. Fill in your **Basic info** and your agent can use it.') +
      '\n\nSee also [[My goals]] and [[My groups]].\n\n#business';
    var goals = goalList(p);
    var gl = '# My goals\n\n' +
      (goals.length ? goals.map(function (g) { return '- ' + g; }).join('\n') : 'No goals written down yet. Write what you want your business to do next.') +
      (p && has(p.amountNeeded) ? '\n- Money needed: ' + money(p.amountNeeded) + (has(p.purpose) ? ' for ' + p.purpose : '') : '') +
      '\n\nBack to [[My business]].\n\n#goals';
    var groups = ((p && p.memberships) || []).filter(function (g) { return g && has(g.name); });
    var gr = '# My groups\n\n' +
      (groups.length ? groups.map(function (g) {
        return '- **' + g.name + '** (' + (GROUP_LABEL[g.groupType] || g.groupType || 'group').toLowerCase() + ')' + (g.borrowsThroughIt ? '. I borrow through this group.' : '');
      }).join('\n') : 'No groups written down yet. A lending circle or savings group, a cooperative or a merchants association can open more programs.') +
      '\n\nSome money only reaches people through a group. Your agent uses this note to find those programs.\n\nBack to [[My business]].\n\n#groups';
    var how = '# How to use memory\n\n' +
      'Your agent reads these notes, so you never have to say the same thing twice.\n\n' +
      '- Press **New note** to write something down. You can also speak with the microphone.\n' +
      '- Put a note name inside two square brackets to link notes, like [[My business]].\n' +
      '- Add a word with a `#` in front to group notes, like `#stock` or `#family`.\n' +
      '- Pin a note to keep it at the top.\n' +
      '- Turn off **Let my agent use this note** for anything private.\n' +
      '- Open **Graph** to see how your notes connect.\n\n' +
      '## Try it\n\n- [ ] Write one note about your customers\n- [ ] Link it to [[My business]]\n\n#help';
    return [
      mkNote('My business', biz, { seed: 'business', pinned: true }),
      mkNote('My goals', gl, { seed: 'goals' }),
      mkNote('My groups', gr, { seed: 'groups' }),
      mkNote('How to use memory', how, { seed: 'howto', useForAgent: false })
    ];
  }
  function store() {
    var s = MF.state;
    if (!s.memory || typeof s.memory !== 'object') s.memory = { notes: [] };
    if (!Array.isArray(s.memory.notes)) s.memory.notes = [];
    if (!s.memory.notes.length && !s.memory.seeded) {
      s.memory.notes = seedNotes();
      s.memory.seeded = true;
      MF.save();
    }
    return s.memory;
  }
  function notes() { return store().notes; }
  function byId(id) { var a = notes(); for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i]; return null; }
  function byTitle(title) { var k = low(title), a = notes(); for (var i = 0; i < a.length; i++) if (low(a[i].title) === k) return a[i]; return null; }
  function sorted(list) {
    return list.slice().sort(function (a, b) {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1;
      return String(b.updatedAt || '') < String(a.updatedAt || '') ? -1 : 1;
    });
  }
  function uniqueTitle(base) {
    var title = base, i = 2;
    while (byTitle(title)) title = base + ' ' + (i++);
    return title;
  }
  function createNote(title, body) {
    var n = mkNote(uniqueTitle(title || t('mem_untitled', 'New note')), body || '');
    notes().unshift(n);
    MF.save();
    MF.log('Made a memory note: ' + n.title);
    return n;
  }
  function backlinksOf(n) {
    var k = low(n.title);
    return notes().filter(function (o) { return o.id !== n.id && linksOf(o.body).some(function (l) { return low(l) === k; }); });
  }
  function allTags() {
    var count = {};
    notes().forEach(function (n) { tagsOf(n).forEach(function (tg) { count[tg] = (count[tg] || 0) + 1; }); });
    return Object.keys(count).sort().map(function (k) { return [k, count[k]]; });
  }
  function renameLinks(oldTitle, newTitle, selfId) {
    if (!oldTitle || low(oldTitle) === low(newTitle)) return 0;
    var re = new RegExp('\\[\\[\\s*' + reEsc(oldTitle.trim()) + '\\s*(\\|[^\\]]*)?\\]\\]', 'gi'), changed = 0;
    notes().forEach(function (o) {
      if (o.id === selfId) return;
      var nb = o.body.replace(re, function (_, alias) { return '[[' + newTitle + (alias || '') + ']]'; });
      if (nb !== o.body) { o.body = nb; o.tags = tagsOf(o); changed++; }
    });
    return changed;
  }

  /* ------------------------------------------------------------ markdown */
  function inline(raw) {
    var toks = [];
    function hold(html) { toks.push(html); return '\u0000' + (toks.length - 1) + '\u0000'; }
    var s = String(raw).replace(/\u0000/g, '');
    s = s.replace(/`([^`]+)`/g, function (_, c) { return hold('<code>' + esc(c) + '</code>'); });
    s = s.replace(WIKI, function (_, title, alias) {
      var tt = title.trim(), found = byTitle(tt);
      return hold('<a href="#" class="mem-wl' + (found ? '' : ' missing') + '" data-wl="' + esc(tt) + '" title="' +
        esc(found ? t('mem_open', 'Open note') + ': ' + tt : t('mem_make', 'Make this note') + ': ' + tt) + '">' + esc((alias || '').trim() || tt) + '</a>');
    });
    s = s.replace(/\[([^\]\n]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)/g, function (_, label, url) {
      return hold('<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a>');
    });
    s = esc(s);
    s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/__([^_\n]+)__/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/(^|[^_\w])_([^_\n]+)_(?![_\w])/g, '$1<em>$2</em>');
    s = s.replace(TAG, function (_, pre, tg) { return pre + '<a class="chip mem-tag" href="#/memory?tag=' + encodeURIComponent(tg.toLowerCase()) + '">#' + tg + '</a>'; });
    return s.replace(/\u0000(\d+)\u0000/g, function (_, i) { return toks[+i]; });
  }
  // skipTitle: hide a first-line "# Title" that repeats the note name (the reader shows it already).
  function md(src, skipTitle) {
    var lines = String(src || '').replace(/\r\n?/g, '\n').split('\n');
    if (skipTitle) { var first = -1; for (var f0 = 0; f0 < lines.length; f0++) if (lines[f0].trim()) { first = f0; break; } if (first >= 0 && low(lines[first].replace(/^#\s+/, '')) === low(skipTitle) && /^#\s/.test(lines[first])) lines[first] = ''; }
    var out = [], para = [], list = null, m;
    function flushPara() { if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; } }
    function flushList() { if (list) { out.push('<' + list.type + (list.task ? ' class="mem-tasks"' : '') + '>' + list.items.join('') + '</' + list.type + '>'); list = null; } }
    function addItem(type, html, task) {
      flushPara();
      if (!list || list.type !== type) { flushList(); list = { type: type, items: [], task: false }; }
      if (task) list.task = true;
      list.items.push(html);
    }
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (/^\s*```/.test(line)) {
        flushPara(); flushList();
        var code = [];
        for (i++; i < lines.length && !/^\s*```/.test(lines[i]); i++) code.push(lines[i]);
        out.push('<pre><code>' + esc(code.join('\n')) + '</code></pre>');
        continue;
      }
      if ((m = /^(#{1,3})\s+(.*)$/.exec(line))) { flushPara(); flushList(); var lv = m[1].length; out.push('<h' + lv + '>' + inline(m[2]) + '</h' + lv + '>'); continue; }
      if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { flushPara(); flushList(); out.push('<hr>'); continue; }
      if ((m = /^\s*[-*+]\s+\[( |x|X)\]\s*(.*)$/.exec(line))) {
        var on = m[1] !== ' ';
        addItem('ul', '<li class="mem-task' + (on ? ' done' : '') + '"><input type="checkbox" data-line="' + i + '"' + (on ? ' checked' : '') + ' aria-label="' + esc(plain(m[2]) || 'Task') + '"><span>' + inline(m[2]) + '</span></li>', true);
        continue;
      }
      if ((m = /^\s*[-*+]\s+(.*)$/.exec(line))) { addItem('ul', '<li>' + inline(m[1]) + '</li>'); continue; }
      if ((m = /^\s*\d+[.)]\s+(.*)$/.exec(line))) { addItem('ol', '<li>' + inline(m[1]) + '</li>'); continue; }
      if (!line.trim()) { flushPara(); flushList(); continue; }
      flushList(); para.push(line);
    }
    flushPara(); flushList();
    return out.join('') || '<p class="meta">' + t('mem_emptyNote', 'This note is empty.') + '</p>';
  }
  function toggleTask(n, lineNo) {
    var lines = String(n.body || '').replace(/\r\n?/g, '\n').split('\n');
    var l = lines[lineNo];
    if (l == null) return false;
    if (/\[ \]/.test(l)) lines[lineNo] = l.replace('[ ]', '[x]');
    else lines[lineNo] = l.replace(/\[[xX]\]/, '[ ]');
    n.body = lines.join('\n'); n.updatedAt = nowIso(); n.tags = tagsOf(n);
    MF.save();
    return true;
  }
  // Click handler for [[links]] inside a preview. mode: 'vault' or 'editor'.
  function openLink(title, mode) {
    var n = byTitle(title);
    if (!n) { n = createNote(title, ''); MF.toast(t('mem_made', 'New note made') + ': ' + n.title); MF.go('/memory/' + n.id); return; }
    MF.go(mode === 'vault' ? '/memory?id=' + n.id : '/memory/' + n.id);
  }

  /* ------------------------------------------------------------ shared UI */
  function tabs(active) {
    if (typeof MF.profileTop === 'function') return MF.profileTop(active === 'info' ? 'basic' : active);
    function tab(path, icon, key, label, on) {
      return '<a class="btn' + (on ? '' : ' ghost') + '" href="#' + path + '"' + (on ? ' aria-current="page"' : '') + '>' + MF.icon(icon) + '<span>' + esc(t(key, label)) + '</span></a>';
    }
    return '<nav class="actions mem-tabs" aria-label="' + esc(t('mem_sections', 'Memory sections')) + '">' +
      tab('/profile', 'user', 'mem_basic', 'Basic info', active === 'info') +
      tab('/memory', 'doc', 'mem_notes', 'Notes', active === 'notes') +
      tab('/memory-graph', 'chart', 'mem_graph', 'Graph', active === 'graph') + '</nav>';
  }
  function head(desc) {
    if (typeof MF.profileTop === 'function') return '';
    return MF.pageHead(t('mem_title', 'My memory'), desc, MF.speakBtn(desc));
  }
  function tagChips(list) {
    if (!list.length) return '<span class="meta">' + esc(t('mem_noTags', 'No tags yet')) + '</span>';
    return list.map(function (tg) { return '<a class="chip mem-tag" href="#/memory?tag=' + encodeURIComponent(tg) + '">#' + esc(tg) + '</a>'; }).join('');
  }
  function snippet(n) {
    var s = plain(n.body).split('\n').filter(function (l) { return l.trim() && low(l) !== low(n.title); })[0] || '';
    return s.length > 90 ? s.slice(0, 88) + '...' : s;
  }
  function backlinkItems(n) {
    var back = backlinksOf(n);
    if (!back.length) return '<p class="meta">' + esc(t('mem_noBack', 'No other note links here yet.')) + '</p>';
    var k = low(n.title);
    return '<ul class="mem-links">' + back.map(function (o) {
      var line = String(o.body).split('\n').filter(function (l) { return linksOf(l).some(function (x) { return low(x) === k; }); })[0] || '';
      return '<li><a href="#/memory/' + esc(o.id) + '"><b>' + esc(o.title) + '</b></a>' + (line ? '<span class="meta">' + esc(plain(line).slice(0, 110)) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  function outlinkItems(n) {
    var outs = linksOf(n.body);
    if (!outs.length) return '<p class="meta">' + esc(t('mem_noOut', 'This note does not link to any note yet. Type [[ and a note name.')) + '</p>';
    return '<ul class="mem-links">' + outs.map(function (title) {
      var f = byTitle(title);
      return '<li>' + (f ? '<a href="#/memory/' + esc(f.id) + '"><b>' + esc(f.title) + '</b></a>'
        : '<a href="#" class="mem-wl missing" data-wl="' + esc(title) + '"><b>' + esc(title) + '</b></a><span class="meta">' + esc(t('mem_notMade', 'Not made yet. Press to make it.')) + '</span>') + '</li>';
    }).join('') + '</ul>';
  }
  function bindPreview(el, getNote, mode, after) {
    el.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('[data-wl]') : null;
      if (a) { e.preventDefault(); openLink(a.getAttribute('data-wl'), mode); return; }
    });
    el.addEventListener('change', function (e) {
      var cb = e.target;
      if (!cb || !cb.hasAttribute || !cb.hasAttribute('data-line')) return;
      var n = getNote(); if (!n) return;
      if (toggleTask(n, +cb.getAttribute('data-line')) && after) after(n);
    });
  }

  /* ------------------------------------------------------------ /memory (vault) */
  var vaultQ = '', vaultTag = '';
  function matchesQuery(n, q) {
    if (!q) return true;
    var k = low(q);
    return low(n.title).indexOf(k) >= 0 || low(n.body).indexOf(k) >= 0 || tagsOf(n).some(function (tg) { return tg.indexOf(k.replace(/^#/, '')) >= 0; });
  }
  function listHtml(selId) {
    var list = sorted(notes().filter(function (n) {
      return matchesQuery(n, vaultQ) && (!vaultTag || tagsOf(n).indexOf(vaultTag) >= 0);
    }));
    if (!list.length) return '<div class="empty mem-empty-list">' + esc(vaultQ || vaultTag ? t('mem_noMatch', 'No notes match. Try another word.') : t('mem_none', 'No notes yet. Press New note to write one.')) + '</div>';
    var pinned = list.filter(function (n) { return n.pinned; }), rest = list.filter(function (n) { return !n.pinned; });
    function item(n) {
      var links = linksOf(n.body).length;
      return '<a class="mem-item' + (n.id === selId ? ' active' : '') + '" href="#/memory?id=' + esc(n.id) + '"' + (n.id === selId ? ' aria-current="true"' : '') + '>' +
        '<span class="mem-item-title">' + (n.pinned ? MF.icon('star') : MF.icon('doc')) + '<b>' + esc(n.title) + '</b></span>' +
        (snippet(n) ? '<span class="mem-snip">' + esc(snippet(n)) + '</span>' : '') +
        '<span class="meta">' + esc(fmtWhen(n.updatedAt)) + (links ? ' - ' + links + ' ' + esc(links === 1 ? t('mem_link', 'link') : t('mem_links', 'links')) : '') +
        (n.useForAgent === false ? ' - ' + esc(t('mem_private', 'private')) : '') + '</span></a>';
    }
    return (pinned.length ? '<div class="mem-group-label">' + esc(t('mem_pinned', 'Pinned')) + '</div>' + pinned.map(item).join('') : '') +
      (rest.length ? '<div class="mem-group-label">' + esc(t('mem_all', 'All notes')) + '</div>' + rest.map(item).join('') : '');
  }
  function tagFilterHtml() {
    var tags = allTags();
    if (!tags.length) return '';
    return '<div class="mem-tagfilter" role="group" aria-label="' + esc(t('mem_filterTag', 'Show notes with this tag')) + '">' +
      '<button type="button" class="chip' + (vaultTag ? '' : ' on') + '" data-tag="" aria-pressed="' + (!vaultTag) + '">' + esc(t('mem_allTags', 'All')) + '</button>' +
      tags.map(function (x) {
        var on = vaultTag === x[0];
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-tag="' + esc(x[0]) + '" aria-pressed="' + on + '">#' + esc(x[0]) + ' <span class="mem-count">' + x[1] + '</span></button>';
      }).join('') + '</div>';
  }
  function viewNote(n) {
    var tags = tagsOf(n);
    return '<div class="mem-view-head"><h2>' + esc(n.title) + '</h2>' +
      '<div class="actions"><a class="btn" href="#/memory/' + esc(n.id) + '">' + MF.icon('doc') + '<span>' + esc(t('mem_edit', 'Edit note')) + '</span></a>' +
      MF.speakBtn(n.title + '. ' + plain(n.body)) + '</div></div>' +
      '<div class="badges mem-badges">' +
      (n.pinned ? '<span class="badge info">' + MF.icon('star') + esc(t('mem_isPinned', 'Pinned')) + '</span>' : '') +
      (n.useForAgent === false ? '<span class="badge caution">' + MF.icon('shield') + esc(t('mem_agentOff', 'Private: your agent does not read this')) + '</span>'
        : '<span class="badge ok">' + MF.icon('check') + esc(t('mem_agentOn', 'Your agent can read this')) + '</span>') +
      '<span class="meta">' + esc(t('mem_updated', 'Changed')) + ' ' + esc(fmtWhen(n.updatedAt)) + '</span></div>' +
      (tags.length ? '<div class="mem-chiprow">' + tagChips(tags) + '</div>' : '') +
      '<div class="mem-md" id="mem-preview">' + md(n.body, n.title) + '</div>' +
      '<div class="mem-backlinks"><h3>' + MF.icon('arrow') + esc(t('mem_backlinks', 'Notes that link here')) + '</h3>' + backlinkItems(n) + '</div>';
  }

  MF.page('/memory', {
    title: 'My memory', nav: true, auth: true,
    render: function () {
      store();
      var sel = qp('id'), tg = qp('tag');
      if (tg) vaultTag = low(tg);
      var n = sel ? byId(sel) : null;
      var right = n ? viewNote(n) :
        '<div class="empty mem-empty">' + MF.icon('doc') + '<h2>' + esc(sel ? t('mem_gone', 'That note is not here any more.') : t('mem_pick', 'Pick a note')) + '</h2>' +
        '<p class="sub">' + esc(t('mem_pickHelp', 'Choose a note on the left to read it, or make a new one. Your agent reads your notes so you never have to repeat yourself.')) + '</p>' +
        '<div class="actions"><button type="button" class="btn" data-new="1">' + MF.icon('plus') + '<span>' + esc(t('mem_new', 'New note')) + '</span></button>' +
        '<a class="btn ghost" href="#/memory-graph">' + MF.icon('chart') + '<span>' + esc(t('mem_seeGraph', 'See the graph')) + '</span></a></div></div>';
      return head(t('mem_desc', 'Notes your agent remembers about you and your business.')) + tabs('notes') +
        '<div class="mem-wrap"><div class="mem-vault">' +
        '<aside class="panel mem-side" aria-label="' + esc(t('mem_list', 'Your notes')) + '">' +
        '<div class="mem-search"><input id="mem-q" type="search" placeholder="' + esc(t('mem_search', 'Search notes')) + '" aria-label="' + esc(t('mem_search', 'Search notes')) + '" value="' + esc(vaultQ) + '">' + MF.micBtn('mem-q') + '</div>' +
        '<button type="button" class="btn block" data-new="1">' + MF.icon('plus') + '<span>' + esc(t('mem_new', 'New note')) + '</span></button>' +
        '<div id="mem-tagfilter">' + tagFilterHtml() + '</div>' +
        '<nav id="mem-list" class="mem-list" aria-label="' + esc(t('mem_list', 'Your notes')) + '">' + listHtml(sel) + '</nav></aside>' +
        '<section class="panel mem-main">' + right + '</section>' +
        '</div></div>';
    },
    mount: function (root) {
      var sel = qp('id');
      var q = root.querySelector('#mem-q'), list = root.querySelector('#mem-list'), tf = root.querySelector('#mem-tagfilter');
      function refresh() { list.innerHTML = listHtml(sel); tf.innerHTML = tagFilterHtml(); }
      q.addEventListener('input', function () { vaultQ = q.value; list.innerHTML = listHtml(sel); });
      tf.addEventListener('click', function (e) {
        var c = e.target.closest ? e.target.closest('[data-tag]') : null;
        if (!c) return;
        vaultTag = c.getAttribute('data-tag') || '';
        if (qp('tag')) { MF.go('/memory' + (sel ? '?id=' + sel : '')); return; }
        refresh();
      });
      root.querySelectorAll('[data-new]').forEach(function (b) {
        b.onclick = function () { var n = createNote(); MF.go('/memory/' + n.id); };
      });
      var pv = root.querySelector('#mem-preview');
      if (pv) bindPreview(pv, function () { return byId(sel); }, 'vault', function (n) { pv.innerHTML = md(n.body, n.title); refresh(); });
    }
  });

  /* ------------------------------------------------------------ /memory/:id (editor) */
  var editor = null; // { id, bodyEl, pending(), saveNow() }
  function toggleBtn(key, on, title, help) {
    return '<button type="button" class="choice mem-toggle' + (on ? ' on' : '') + '" data-toggle="' + key + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
      '<span class="mem-box" aria-hidden="true">' + (on ? MF.icon('check') : '') + '</span>' +
      '<span>' + esc(title) + '<small>' + esc(help) + '</small></span></button>';
  }
  var isMac = /Mac/i.test(navigator.platform || navigator.userAgent || '');

  MF.page('/memory/:id', {
    title: 'Edit note', nav: true, auth: true,
    render: function (params) {
      store();
      var n = byId(params.id);
      if (!n) return MF.backLink('/memory', t('mem_allNotes', 'All notes')) + head(t('mem_desc', 'Notes your agent remembers about you and your business.')) + tabs('notes') +
        '<div class="empty">' + MF.icon('warn') + '<h2>' + esc(t('mem_gone', 'That note is not here any more.')) + '</h2>' +
        '<div class="actions"><a class="btn" href="#/memory">' + MF.icon('back') + '<span>' + esc(t('mem_allNotes', 'All notes')) + '</span></a></div></div>';
      return MF.backLink('/memory?id=' + n.id, t('mem_allNotes', 'All notes')) +
        MF.pageHead(t('mem_editTitle', 'Edit note'), t('mem_editDesc', 'Write or speak. Your note is saved by itself as you go.'), MF.speakBtn(t('mem_editDesc', 'Write or speak. Your note is saved by itself as you go.'))) +
        tabs('notes') +
        '<div class="mem-wrap"><div class="mem-editor">' +
        '<section class="panel mem-edit-main">' +
        '<label for="mem-title">' + esc(t('mem_name', 'Note name')) + '</label>' +
        '<div class="mem-title-row"><input id="mem-title" value="' + esc(n.title) + '" autocomplete="off">' + MF.micBtn('mem-title') + '</div>' +
        '<div class="actions mem-mode" role="group" aria-label="' + esc(t('mem_view', 'How to show the note')) + '">' +
        '<button type="button" class="btn" data-mode="edit" aria-pressed="true">' + MF.icon('doc') + '<span>' + esc(t('mem_editMode', 'Edit')) + '</span></button>' +
        '<button type="button" class="btn ghost" data-mode="preview" aria-pressed="false">' + MF.icon('results') + '<span>' + esc(t('mem_preview', 'Preview')) + '</span></button>' +
        '<span class="spacer"></span>' + MF.micBtn('mem-body') + MF.speakBtn(n.title + '. ' + plain(n.body)) + '</div>' +
        '<label for="mem-body" class="mem-sr">' + esc(t('mem_text', 'Note text')) + '</label>' +
        '<textarea id="mem-body" class="mem-textarea" spellcheck="true">' + esc(n.body) + '</textarea>' +
        '<div id="mem-preview" class="mem-md mem-preview" hidden></div>' +
        '<p class="meta mem-hint">' + esc(t('mem_hint', 'Tips: [[Note name]] links to another note. #word adds a tag. **word** makes it bold. - [ ] makes a checkbox.')) + ' ' +
        esc((isMac ? 'Cmd' : 'Ctrl') + ' + S ' + t('mem_saves', 'saves now.')) + '</p>' +
        '<p class="meta mem-status" id="mem-status" role="status" aria-live="polite">' + esc(t('mem_saved', 'Saved')) + ' - ' + esc(fmtWhen(n.updatedAt)) + '</p>' +
        '</section>' +
        '<aside class="mem-edit-side">' +
        '<section class="panel"><h3>' + esc(t('mem_settings', 'This note')) + '</h3><div class="mem-toggles">' +
        toggleBtn('pinned', !!n.pinned, t('mem_pin', 'Pin'), t('mem_pinHelp', 'Keep this note at the top')) +
        toggleBtn('useForAgent', n.useForAgent !== false, t('mem_agentUse', 'Let my agent use this note'), t('mem_agentHelp', 'Turn off for private notes')) +
        '</div></section>' +
        '<section class="panel"><h3>' + esc(t('mem_tags', 'Tags')) + '</h3>' +
        '<label for="mem-tags">' + esc(t('mem_moreTags', 'More tags, with commas between')) + '</label>' +
        '<input id="mem-tags" value="' + esc((n.manualTags || []).join(', ')) + '" placeholder="' + esc(t('mem_tagsPh', 'for example: stock, family')) + '" autocomplete="off">' +
        '<div class="mem-chiprow" id="mem-tagchips">' + tagChips(tagsOf(n)) + '</div>' +
        '<p class="meta">' + esc(t('mem_tagsHelp', 'Words with # in the note are added here by themselves.')) + '</p></section>' +
        '<section class="panel mem-backlinks"><h3>' + esc(t('mem_backlinks', 'Notes that link here')) + '</h3><div id="mem-back">' + backlinkItems(n) + '</div></section>' +
        '<section class="panel"><h3>' + esc(t('mem_outlinks', 'Links from this note')) + '</h3><div id="mem-out">' + outlinkItems(n) + '</div></section>' +
        '<section class="panel"><h3>' + esc(t('mem_remove', 'Remove')) + '</h3>' +
        '<div class="actions"><button type="button" class="btn warn" id="mem-delete">' + MF.icon('x') + '<span>' + esc(t('mem_delete', 'Delete this note')) + '</span></button></div></section>' +
        '</aside></div></div>';
    },
    mount: function (root, params) {
      var id = params.id;
      if (!byId(id)) return;
      var titleEl = root.querySelector('#mem-title'), bodyEl = root.querySelector('#mem-body'), tagsEl = root.querySelector('#mem-tags');
      var pv = root.querySelector('#mem-preview'), status = root.querySelector('#mem-status');
      var speak = root.querySelector('.mem-mode [data-speak]');
      var timer = null, lastTitle = byId(id).title;

      function refreshSide(n) {
        root.querySelector('#mem-back').innerHTML = backlinkItems(n);
        root.querySelector('#mem-out').innerHTML = outlinkItems(n);
        root.querySelector('#mem-tagchips').innerHTML = tagChips(tagsOf(n));
        if (speak) speak.setAttribute('data-say', n.title + '. ' + plain(n.body));
        if (!pv.hidden) pv.innerHTML = md(n.body);
      }
      function saveNow() {
        if (timer) { clearTimeout(timer); timer = null; }
        var n = byId(id); if (!n) return;
        n.title = titleEl.value.trim() || t('mem_untitledNote', 'Untitled note');
        n.body = bodyEl.value;
        n.manualTags = parseManual(tagsEl.value);
        n.tags = tagsOf(n);
        n.updatedAt = nowIso();
        MF.save();
        status.textContent = t('mem_saved', 'Saved') + ' - ' + fmtWhen(n.updatedAt);
        refreshSide(n);
      }
      function later() {
        status.textContent = t('mem_saving', 'Saving...');
        if (timer) clearTimeout(timer);
        timer = setTimeout(saveNow, 600);
      }
      function renameDone() {
        var n = byId(id); if (!n) return;
        saveNow();
        if (low(lastTitle) !== low(n.title)) {
          var c = renameLinks(lastTitle, n.title, id);
          if (c) { MF.save(); MF.toast(t('mem_renamed', 'Links updated in') + ' ' + c + ' ' + (c === 1 ? t('mem_noteW', 'note') : t('mem_notesW', 'notes'))); refreshSide(n); }
          MF.log('Renamed a memory note to ' + n.title);
        }
        lastTitle = n.title;
      }
      editor = { id: id, bodyEl: bodyEl, pending: function () { return !!timer; }, saveNow: saveNow };

      titleEl.addEventListener('input', later);
      titleEl.addEventListener('change', renameDone);
      bodyEl.addEventListener('input', later);
      tagsEl.addEventListener('input', later);

      root.querySelectorAll('[data-mode]').forEach(function (b) {
        b.onclick = function () {
          var prev = b.getAttribute('data-mode') === 'preview';
          if (prev) { saveNow(); pv.innerHTML = md(bodyEl.value); }
          pv.hidden = !prev; bodyEl.hidden = prev;
          root.querySelectorAll('[data-mode]').forEach(function (x) {
            var on = x === b;
            x.classList.toggle('ghost', !on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
          });
          if (!prev) bodyEl.focus();
        };
      });
      bindPreview(pv, function () { return byId(id); }, 'editor', function (n) { bodyEl.value = n.body; pv.innerHTML = md(n.body); status.textContent = t('mem_saved', 'Saved') + ' - ' + fmtWhen(n.updatedAt); });
      root.querySelector('.mem-edit-side').addEventListener('click', function (e) {
        var a = e.target.closest ? e.target.closest('[data-wl]') : null;
        if (a) { e.preventDefault(); saveNow(); openLink(a.getAttribute('data-wl'), 'editor'); }
      });
      root.querySelectorAll('[data-toggle]').forEach(function (b) {
        b.onclick = function () {
          var n = byId(id); if (!n) return;
          var key = b.getAttribute('data-toggle');
          var on = key === 'useForAgent' ? n.useForAgent === false : !n[key];
          n[key] = on; n.updatedAt = nowIso();
          MF.save();
          b.classList.toggle('on', on); b.setAttribute('aria-pressed', on ? 'true' : 'false');
          b.querySelector('.mem-box').innerHTML = on ? MF.icon('check') : '';
          status.textContent = t('mem_saved', 'Saved') + ' - ' + fmtWhen(n.updatedAt);
          MF.toast(key === 'pinned' ? (on ? t('mem_pinnedT', 'Note pinned') : t('mem_unpinnedT', 'Note unpinned')) :
            (on ? t('mem_agentOnT', 'Your agent can use this note') : t('mem_agentOffT', 'Your agent will not use this note')));
        };
      });
      root.querySelector('#mem-delete').onclick = function () {
        var n = byId(id); if (!n) return;
        MF.confirm(t('mem_deleteQ', 'Delete the note') + ' "' + n.title + '"? ' + t('mem_cannotUndo', 'This cannot be undone.'), function () {
          if (timer) { clearTimeout(timer); timer = null; }
          var m = store();
          m.notes = m.notes.filter(function (x) { return x.id !== id; });
          editor = null;
          MF.save(); MF.log('Deleted a memory note: ' + n.title);
          MF.toast(t('mem_deleted', 'Note deleted'));
          MF.go('/memory');
        });
      };
      if (/^(New note|Untitled note)( \d+)?$/.test(titleEl.value) && !bodyEl.value) { titleEl.focus(); titleEl.select(); }
    }
  });

  // Ctrl or Cmd + S saves the open note. Leaving the page saves any pending typing.
  document.addEventListener('keydown', function (e) {
    if (!(e.metaKey || e.ctrlKey) || String(e.key).toLowerCase() !== 's') return;
    if (!editor || !document.body.contains(editor.bodyEl)) return;
    e.preventDefault();
    editor.saveNow();
    MF.toast(t('mem_saved', 'Saved'));
  });
  window.addEventListener('hashchange', function () { if (editor && editor.pending()) editor.saveNow(); });
  window.addEventListener('beforeunload', function () { if (editor && editor.pending()) editor.saveNow(); });

  /* ------------------------------------------------------------ /memory-graph */
  var graphFilter = 'all', graphSeed = 1;
  function isBizNote(n) { return n.seed === 'business' || low(n.title) === 'my business'; }
  function isGroupNote(n) { return n.seed === 'groups' || low(n.title) === 'my groups'; }
  function graphData(filter) {
    var nodes = [], edges = [], idx = {}, ekeys = {};
    function add(n) { if (idx[n.key] != null) return; idx[n.key] = nodes.length; nodes.push(n); }
    function link(a, b, kind) {
      if (idx[a] == null || idx[b] == null || a === b) return;
      var k = a < b ? a + '|' + b : b + '|' + a;
      if (ekeys[k]) return; ekeys[k] = 1;
      edges.push({ a: idx[a], b: idx[b], kind: kind });
    }
    var all = notes();
    all.forEach(function (n) { add({ key: 'n:' + n.id, type: 'note', label: n.title, id: n.id }); });
    all.forEach(function (n) {
      linksOf(n.body).forEach(function (title) { var o = byTitle(title); if (o) link('n:' + n.id, 'n:' + o.id, 'note'); });
    });
    if (filter !== 'notes') {
      var p = MF.state.profile || {};
      add({ key: 'profile', type: 'profile', label: t('mem_profile', 'Profile'), full: p.businessName || '' });
      var facts = [];
      if (has(p.businessType)) facts.push(['fact:type', 'Business: ' + (TYPE_LABEL[p.businessType] || p.businessType)]);
      if (has(p.neighborhood)) facts.push(['fact:town', 'Neighborhood: ' + p.neighborhood]);
      else if (has(p.town)) facts.push(['fact:town', 'City: ' + p.town]);
      (p.memberships || []).forEach(function (g, i) { if (g && has(g.name)) facts.push(['fact:group' + i, 'Group: ' + g.name]); });
      var goals = goalList(p);
      if (goals.length) facts.push(['fact:goal', 'Goal: ' + goals[0]]);
      facts.forEach(function (f) { add({ key: f[0], type: 'fact', label: f[1] }); link('profile', f[0], 'fact'); });
      all.forEach(function (n) { if (isBizNote(n) || isGroupNote(n)) link('n:' + n.id, 'profile', 'profile'); });
    }
    if (filter === 'all') {
      all.forEach(function (n) {
        tagsOf(n).forEach(function (tg) { add({ key: 't:' + tg, type: 'tag', label: '#' + tg, tag: tg }); link('n:' + n.id, 't:' + tg, 'tag'); });
      });
    }
    var deg = nodes.map(function () { return 0; });
    edges.forEach(function (e) { deg[e.a]++; deg[e.b]++; });
    nodes.forEach(function (n, i) {
      n.deg = deg[i];
      n.r = n.type === 'note' ? 9 + Math.min(12, deg[i] * 2.5) : n.type === 'profile' ? 18 : n.type === 'fact' ? 8 : 7;
    });
    return { nodes: nodes, edges: edges };
  }
  function rng(seed) {
    return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
  }
  function sw(inner) { return '<svg class="mem-sw" viewBox="0 0 22 22" width="22" height="22" aria-hidden="true">' + inner + '</svg>'; }
  function shortLabel(s) { s = String(s); return s.length > 24 ? s.slice(0, 22) + '...' : s; }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent) {
    var e = document.createElementNS(SVGNS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  MF.page('/memory-graph', {
    title: 'Memory graph', nav: true, auth: true,
    render: function () {
      store();
      function fbtn(key, label) {
        var on = graphFilter === key;
        return '<button type="button" class="chip' + (on ? ' on' : '') + '" data-filter="' + key + '" aria-pressed="' + on + '">' + esc(t('mem_f_' + key, label)) + '</button>';
      }
      var n = notes().length;
      return head(t('mem_graphDesc', 'A map of your notes, your tags and your basic info, and how they connect.')) + tabs('graph') +
        '<section class="panel mem-graph-panel">' +
        '<div class="mem-graph-tools">' +
        '<div class="actions" role="group" aria-label="' + esc(t('mem_show', 'What to show')) + '"><span class="meta">' + esc(t('mem_show', 'Show')) + ':</span>' +
        fbtn('all', 'All') + fbtn('notes', 'Notes only') + fbtn('notags', 'Hide tags') + '</div>' +
        '<div class="actions">' +
        '<button type="button" class="btn ghost" id="mem-zin">' + MF.icon('plus') + '<span>' + esc(t('mem_zin', 'Zoom in')) + '</span></button>' +
        '<button type="button" class="btn ghost" id="mem-zout"><span class="mem-minus" aria-hidden="true"></span><span>' + esc(t('mem_zout', 'Zoom out')) + '</span></button>' +
        '<button type="button" class="btn ghost" id="mem-reset">' + MF.icon('arrow') + '<span>' + esc(t('mem_reset', 'Reset layout')) + '</span></button>' +
        '</div></div>' +
        '<div class="mem-graph-box" id="mem-graph-box"></div>' +
        '<p class="meta">' + esc(n + ' ' + (n === 1 ? t('mem_noteW', 'note') : t('mem_notesW', 'notes')) + '. ' + t('mem_graphHelp', 'Press a note to open it. Point at a dot to see what it connects to. Drag the empty space to move the map.')) + '</p>' +
        '</section>' +
        '<section class="panel mem-legend"><h3>' + esc(t('mem_legend', 'What the shapes mean')) + '</h3><ul>' +
        '<li>' + sw('<circle cx="11" cy="11" r="9" fill="' + COLORS.note + '"/>') + esc(t('mem_lg_note', 'Green circle: one of your notes. A bigger circle has more links.')) + '</li>' +
        '<li>' + sw('<path d="M11,3 L19,11 L11,19 L3,11 Z" fill="' + COLORS.tag + '"/>') + esc(t('mem_lg_tag', 'Yellow diamond: a tag, a word with # in front.')) + '</li>' +
        '<li>' + sw('<circle cx="11" cy="11" r="10" fill="' + COLORS.profile + '"/>') + esc(t('mem_lg_profile', 'Dark green circle: your profile.')) + '</li>' +
        '<li>' + sw('<circle cx="11" cy="11" r="6" fill="' + COLORS.fact + '"/>') + esc(t('mem_lg_fact', 'Blue circle: a fact from your basic info, like your neighborhood or your group.')) + '</li>' +
        '<li>' + sw('<line x1="1" y1="11" x2="21" y2="11" stroke="#9fb3a8" stroke-width="2"/>') + esc(t('mem_lg_line', 'Line: these two things are linked.')) + '</li>' +
        '</ul></section>';
    },
    mount: function (root) {
      var box = root.querySelector('#mem-graph-box');
      var W = Math.max(320, box.clientWidth || 800), H = 560;
      var svg = el('svg', { class: 'mem-graph', width: '100%', height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': t('mem_graphAria', 'Map of your notes') });
      box.appendChild(svg);
      var vp = el('g', {}, svg), gE = el('g', { class: 'mem-edges' }, vp), gN = el('g', { class: 'mem-nodes' }, vp);
      var view = { x: 0, y: 0, s: 1 }, raf = null, data = null, nodeEls = [], edgeEls = [];
      function applyView() { vp.setAttribute('transform', 'translate(' + view.x + ',' + view.y + ') scale(' + view.s + ')'); }

      function build() {
        if (raf) cancelAnimationFrame(raf);
        gE.innerHTML = ''; gN.innerHTML = ''; svg.classList.remove('mem-hovering');
        data = graphData(graphFilter);
        var rand = rng(graphSeed);
        var nn = data.nodes.length;
        data.nodes.forEach(function (n, i) {
          if (n.type === 'profile') { n.x = W / 2; n.y = H / 2; }
          else { var a = (i / Math.max(1, nn)) * Math.PI * 2 + rand() * 0.6, rr = 80 + rand() * Math.min(W, H) * 0.32; n.x = W / 2 + Math.cos(a) * rr; n.y = H / 2 + Math.sin(a) * rr; }
          n.vx = 0; n.vy = 0;
        });
        edgeEls = data.edges.map(function (e) { return el('line', { class: 'mem-edge e-' + e.kind }, gE); });
        nodeEls = data.nodes.map(function (n, i) {
          var g = el('g', { class: 'mem-node t-' + n.type, 'data-i': i }, gN);
          if (n.type === 'note' || n.type === 'tag') { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'link'); }
          var tip = el('title', {}, g); tip.textContent = n.label + (n.full ? ' - ' + n.full : '') + (n.type === 'note' ? ' (' + n.deg + ' ' + (n.deg === 1 ? 'link' : 'links') + ')' : '');
          if (n.type === 'tag') el('path', { d: 'M0,-' + (n.r + 2) + ' L' + (n.r + 2) + ',0 L0,' + (n.r + 2) + ' L-' + (n.r + 2) + ',0 Z', fill: COLORS.tag, class: 'mem-shape' }, g);
          else el('circle', { r: n.r, fill: COLORS[n.type], class: 'mem-shape' }, g);
          var tx = el('text', { y: n.r + 15, 'text-anchor': 'middle', class: 'mem-label' }, g);
          tx.textContent = shortLabel(n.label);
          return g;
        });
        bindNodes();
        simulate();
      }
      function draw() {
        data.edges.forEach(function (e, i) {
          var a = data.nodes[e.a], b = data.nodes[e.b];
          edgeEls[i].setAttribute('x1', a.x.toFixed(1)); edgeEls[i].setAttribute('y1', a.y.toFixed(1));
          edgeEls[i].setAttribute('x2', b.x.toFixed(1)); edgeEls[i].setAttribute('y2', b.y.toFixed(1));
        });
        data.nodes.forEach(function (n, i) { nodeEls[i].setAttribute('transform', 'translate(' + n.x.toFixed(1) + ',' + n.y.toFixed(1) + ')'); });
      }
      function tick(alpha) {
        var ns = data.nodes, i, j;
        for (i = 0; i < ns.length; i++) {
          for (j = i + 1; j < ns.length; j++) {
            var a = ns[i], b = ns[j], dx = a.x - b.x, dy = a.y - b.y, d2 = dx * dx + dy * dy;
            if (d2 < 1) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d2 = 1; }
            var d = Math.sqrt(d2), f = 9000 * alpha / Math.max(d2, 900);
            var fx = dx / d * f, fy = dy / d * f;
            a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
          }
        }
        data.edges.forEach(function (e) {
          var a = ns[e.a], b = ns[e.b], dx = b.x - a.x, dy = b.y - a.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
          var rest = e.kind === 'tag' ? 90 : e.kind === 'fact' ? 110 : 160;
          var f = (d - rest) * 0.04 * alpha, fx = dx / d * f, fy = dy / d * f;
          a.vx += fx; a.vy += fy; b.vx -= fx; b.vy -= fy;
        });
        ns.forEach(function (n) {
          var g = n.type === 'profile' ? 0.05 : 0.006;
          n.vx += (W / 2 - n.x) * g * alpha; n.vy += (H / 2 - n.y) * g * alpha;
          n.vx *= 0.62; n.vy *= 0.62;
          n.x = Math.max(40, Math.min(W - 40, n.x + n.vx));
          n.y = Math.max(30, Math.min(H - 40, n.y + n.vy));
        });
      }
      function simulate() {
        var TOTAL = 240, done = 0, start = performance.now();
        function frame() {
          for (var k = 0; k < 6 && done < TOTAL; k++, done++) tick(Math.max(0.03, 1 - done / TOTAL));
          draw();
          if (done < TOTAL && performance.now() - start < 3000 && document.body.contains(svg)) raf = requestAnimationFrame(frame);
          else { raf = null; fit(); }
        }
        frame();
      }
      // Scale and centre the finished layout so it fills the box (labels included).
      function fit() {
        if (!data || !data.nodes.length) return;
        var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        data.nodes.forEach(function (n) {
          var half = n.type === 'note' || n.type === 'fact' ? 70 : 45;
          x0 = Math.min(x0, n.x - half); x1 = Math.max(x1, n.x + half);
          y0 = Math.min(y0, n.y - n.r - 6); y1 = Math.max(y1, n.y + n.r + 22);
        });
        var s = Math.min(1.6, (W - 40) / Math.max(1, x1 - x0), (H - 40) / Math.max(1, y1 - y0));
        view.s = s; view.x = W / 2 - s * (x0 + x1) / 2; view.y = H / 2 - s * (y0 + y1) / 2;
        applyView();
      }
      function neighbors(i) {
        var set = {}; set[i] = 1;
        data.edges.forEach(function (e) { if (e.a === i) set[e.b] = 1; if (e.b === i) set[e.a] = 1; });
        return set;
      }
      function hover(i) {
        if (i == null) { svg.classList.remove('mem-hovering'); nodeEls.forEach(function (g) { g.classList.remove('hl'); }); edgeEls.forEach(function (l) { l.classList.remove('hl'); }); return; }
        var set = neighbors(i);
        svg.classList.add('mem-hovering');
        nodeEls.forEach(function (g, k) { g.classList.toggle('hl', !!set[k]); });
        data.edges.forEach(function (e, k) { edgeEls[k].classList.toggle('hl', e.a === i || e.b === i); });
      }
      function open(i) {
        var n = data.nodes[i];
        if (n.type === 'note') MF.go('/memory/' + n.id);
        else if (n.type === 'tag') MF.go('/memory?tag=' + encodeURIComponent(n.tag));
        else MF.go('/profile');
      }
      var moved = false;
      function bindNodes() {
        nodeEls.forEach(function (g, i) {
          g.addEventListener('mouseenter', function () { hover(i); });
          g.addEventListener('mouseleave', function () { hover(null); });
          g.addEventListener('focus', function () { hover(i); });
          g.addEventListener('blur', function () { hover(null); });
          g.addEventListener('click', function () { if (!moved) open(i); });
          g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(i); } });
        });
      }
      // Drag empty space to pan.
      var drag = null;
      svg.addEventListener('pointerdown', function (e) {
        moved = false;
        if (e.target.closest && e.target.closest('.mem-node')) return;
        drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
        try { svg.setPointerCapture(e.pointerId); } catch (err) {}
        svg.classList.add('panning');
      });
      svg.addEventListener('pointermove', function (e) {
        if (!drag) return;
        var rect = svg.getBoundingClientRect(), k = W / (rect.width || W);
        var dx = (e.clientX - drag.x) * k, dy = (e.clientY - drag.y) * k;
        if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
        view.x = drag.vx + dx; view.y = drag.vy + dy; applyView();
      });
      function endDrag() { drag = null; svg.classList.remove('panning'); }
      svg.addEventListener('pointerup', endDrag);
      svg.addEventListener('pointercancel', endDrag);
      function zoom(f) {
        var ns = Math.max(0.4, Math.min(3, view.s * f)); f = ns / view.s;
        view.x = W / 2 - (W / 2 - view.x) * f; view.y = H / 2 - (H / 2 - view.y) * f; view.s = ns; applyView();
      }
      root.querySelector('#mem-zin').onclick = function () { zoom(1.25); };
      root.querySelector('#mem-zout').onclick = function () { zoom(0.8); };
      root.querySelector('#mem-reset').onclick = function () { graphSeed++; view = { x: 0, y: 0, s: 1 }; applyView(); build(); };
      root.querySelectorAll('[data-filter]').forEach(function (b) {
        b.onclick = function () {
          graphFilter = b.getAttribute('data-filter');
          root.querySelectorAll('[data-filter]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
          build();
        };
      });
      applyView();
      build();
    }
  });

  /* ------------------------------------------------------------ agent context API */
  // Plain-text memory for the chatbot and backend: profile facts, then the notes
  // the owner allows the agent to use (pinned first), trimmed to maxChars.
  MF.memoryContext = function (maxChars) {
    maxChars = Number(maxChars) > 0 ? Number(maxChars) : 4000;
    store();
    var out = 'Owner basic info:\n';
    var facts = profileFacts(MF.state.profile);
    out += facts.length ? facts.map(function (f) { return '- ' + f[0] + ': ' + f[1]; }).join('\n') : '- Not filled in yet';
    var list = sorted(notes().filter(function (n) { return n.useForAgent !== false && String(n.body || '').trim(); }));
    out += '\n\nOwner notes:\n';
    out += list.length ? list.map(function (n) {
      var body = String(n.body || '').trim(), first = body.split('\n')[0];
      if (/^#\s/.test(first) && low(first.replace(/^#\s+/, '')) === low(n.title)) body = body.slice(first.length).trim();
      return '## ' + n.title + '\n' + body;
    }).join('\n\n') : '(none)';
    if (out.length > maxChars) out = out.slice(0, Math.max(0, maxChars - 4)).replace(/\s+\S*$/, '') + ' ...';
    return out;
  };
  MF.memoryNotes = function () {
    store();
    return sorted(notes().filter(function (n) { return n.useForAgent !== false; }))
      .map(function (n) { return { title: n.title, body: n.body, tags: tagsOf(n) }; });
  };
  MF.memorySearch = function (q) {
    store();
    q = String(q == null ? '' : q).trim();
    if (!q) return [];
    return sorted(notes().filter(function (n) { return matchesQuery(n, q); }))
      .map(function (n) { return { id: n.id, title: n.title, body: n.body, tags: tagsOf(n), pinned: !!n.pinned, useForAgent: n.useForAgent !== false, updatedAt: n.updatedAt }; });
  };
  MF.memoryMarkdown = md;
})();
