/* Profile page, laid out like BearRok's profile: tabs, an intro per tab that says
   how the agent uses it, sections with tick-box grids and fields, autosave.
   Questions are for a small business owner, not a student.
   Tabs: My business | Funding needs | Limits | Notes (#/memory) | Graph (#/memory-graph).
   Limits are rules: MF.match drops any program that breaks one, and they are
   added to the agent's context. Replaces the '/profile' route from me.js. */
(function () {
  if (!window.MF) return;
  var t = function (k, en) { return MF.t(k, en); };
  var esc = MF.esc;

  // Top level, identical on Profile, Notes and Graph so nothing moves between them.
  var TOP = [['basic', 'Basic info', '#/profile', 'user'], ['notes', 'Notes', '#/memory', 'doc'], ['graph', 'Graph', '#/memory-graph', 'chart']];
  MF.profileTop = function (active) {
    var intro = t('pf_subtitle', 'What you tell your agent here decides what it looks for and what it leaves out.');
    return '<div class="page-head pf-head"><div><h1>' + esc(t('pf_title', 'Your profile')) + '</h1><p class="sub">' + esc(intro) + '</p></div>' + MF.speakBtn(intro) + '</div>' +
      '<nav class="pf-top profile-tabs" aria-label="' + esc(t('pf_sections', 'Profile sections')) + '">' + TOP.map(function (x) {
        var on = x[0] === active;
        return '<a href="' + x[2] + '" class="pf-top-tab' + (on ? ' on' : '') + '"' + (on ? ' aria-current="page"' : '') + '>' + MF.icon(x[3]) + '<span>' + esc(t('pf_top_' + x[0], x[1])) + '</span></a>';
      }).join('') + '</nav>';
  };

  var TABS = [
    { id: 'business', label: 'My business', intro: 'What your business is today. Your agent uses it to check which programs you qualify for. Everything here is optional; leave anything blank that you are not sure about.' },
    { id: 'needs', label: 'Funding needs', intro: 'This decides what your agent looks for. It searches the kinds of money you tick and ranks results by how well they fit the rest of this page.' },
    { id: 'limits', label: 'Limits', intro: 'These are rules. Your agent never shows you something that breaks one. When a program does not say, for example it lists no interest rate, it is marked "not stated" instead of guessed.' }
  ];

  var BUSINESS_TYPES = [['food', 'Food truck or restaurant'], ['retail', 'Retail shop'], ['tailoring', 'Tailoring or alterations'], ['salon', 'Salon'], ['repair', 'Repairs'], ['other', 'Something else']];
  var KINDS = [['grant', 'Grants (not repaid)'], ['microloan', 'Small loans (repaid)'], ['crowdfunded_loan', 'Crowdfunded loans (repaid)'], ['competition', 'Competitions and prizes'], ['savings_group', 'Lending circle or savings group options'], ['supplier_credit', 'Supplier credit']];
  var USES = [['stock', 'Buy more stock'], ['equipment', 'Tools or equipment'], ['cold', 'Refrigeration or kitchen equipment'], ['stall', 'A storefront or shop space'], ['transport', 'A vehicle or food truck'], ['training', 'Training'], ['hire', 'Hire a helper'], ['repair', 'Fix or replace something']];
  var RECORDS = [['notebook', 'A notebook'], ['phone', 'A spreadsheet or app'], ['bank', 'Bank statements'], ['none', 'I do not keep records yet']];
  var SOON = ['Now', 'Within 3 months', 'Later this year', 'Not sure'];
  var CHANNELS = ['In the app', 'SMS', 'WhatsApp'];

  function S() { return MF.state || {}; }
  function P() { return S().profile || {}; }
  function L() { return S().limits || {}; }
  function N() { return S().needs || {}; }

  var saveTimer = null, saveState = 'idle';
  function savedText() {
    return saveState === 'saving' ? t('pf_saving', 'Saving...') : saveState === 'saved' ? (MF.api && MF.api.online ? t('pf_saved_agent', 'Saved. Your agent has it.') : t('pf_saved_local', 'Saved on this device.')) : t('pf_autosave', 'Everything saves by itself.');
  }
  function showSaved() { var el = document.getElementById('pf-saved'); if (el) el.textContent = savedText(); }

  // Save without re-rendering (so typing is never interrupted), then tell the agent.
  function store(key, patch) {
    var st = S();
    st[key] = Object.assign({}, st[key] || {}, patch);
    if (MF.save) MF.save();
    saveState = 'saving'; showSaved();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      saveState = 'saved'; showSaved();
      if (key === 'profile' && MF.wire && MF.wire.syncOwner) MF.wire.syncOwner();
      if (MF.wire && MF.wire.refreshMatches) MF.wire.refreshMatches(true);
      MF.log && MF.log('Profile updated');
    }, 700);
  }

  /* ---------- small builders ---------- */
  function check(group, id, label, on) {
    return '<label class="pf-check"><input type="checkbox" data-pf-check="' + group + '" value="' + id + '"' + (on ? ' checked' : '') + '><span>' + esc(t('pf_' + group + '_' + id, label)) + '</span></label>';
  }
  function field(id, label, html, hint) {
    return '<div class="pf-field"><label for="' + id + '">' + esc(label) + '</label>' + html + (hint ? '<p class="pf-hint">' + esc(hint) + '</p>' : '') + '</div>';
  }
  function text(store_, key, val, ph) { return '<input id="pf-' + key + '" data-pf="' + store_ + ':' + key + '" type="text" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '">'; }
  function num(store_, key, val, prefix, suffix, ph) {
    return '<div class="pf-num">' + (prefix ? '<span>' + esc(prefix) + '</span>' : '') + '<input id="pf-' + key + '" data-pf="' + store_ + ':' + key + '" data-num="1" type="number" min="0" inputmode="decimal" value="' + esc(val == null ? '' : val) + '" placeholder="' + esc(ph || '') + '">' + (suffix ? '<span>' + esc(suffix) + '</span>' : '') + '</div>';
  }
  function select(store_, key, val, options) {
    return '<select id="pf-' + key + '" data-pf="' + store_ + ':' + key + '"><option value="">' + esc(t('not_set', 'Not set')) + '</option>' +
      options.map(function (o) { var v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return '<option value="' + esc(v) + '"' + (String(val) === String(v) ? ' selected' : '') + '>' + esc(l) + '</option>'; }).join('') + '</select>';
  }
  function long(store_, key, val, ph) { return '<textarea id="pf-' + key + '" data-pf="' + store_ + ':' + key + '" rows="4" placeholder="' + esc(ph || '') + '">' + esc(val || '') + '</textarea>'; }
  function section(title, hint, body) { return '<section class="pf-section"><h3>' + esc(title) + '</h3>' + (hint ? '<p class="pf-sub">' + esc(hint) + '</p>' : '') + body + '</section>'; }
  function grid(cols, inner) { return '<div class="pf-grid pf-cols-' + cols + '">' + inner + '</div>'; }
  function yesNo(val) { return val === true ? 'yes' : val === false ? 'no' : val === null ? 'unsure' : ''; }

  // A list answer: one row per entry, "Add another" (like BearRok's ListInput).
  function list(storeKey, key, rows, ph, addLabel) {
    rows = rows && rows.length ? rows : [''];
    return '<div class="pf-list" data-pf-list="' + storeKey + ':' + key + '">' + rows.map(function (r, i) {
      return '<div class="pf-list-row"><input type="text" value="' + esc(r) + '" placeholder="' + esc(ph) + '" data-pf-row="' + i + '">' +
        (i > 0 ? '<button type="button" class="btn ghost pf-remove" data-pf-remove="' + i + '" aria-label="' + esc(t('remove', 'Remove')) + '">' + MF.icon('x') + '</button>' : '') + '</div>';
    }).join('') + '<button type="button" class="btn ghost" data-pf-add="1">' + MF.icon('plus') + ' ' + esc(addLabel) + '</button></div>';
  }

  /* ---------- tabs ---------- */
  function tabBusiness() {
    var p = P();
    var groups = (p.memberships || []).map(function (m) { return m.name; });
    return section(t('pf_about', 'About your business'), t('pf_about_hint', 'The basics. Rough answers are fine.'),
      grid(2,
        field('pf-businessName', t('pf_name', 'Business name'), text('profile', 'businessName', p.businessName, 'La Palma Taqueria')) +
        field('pf-businessType', t('pf_type', 'What you sell or do'), select('profile', 'businessType', p.businessType, BUSINESS_TYPES)) +
        field('pf-yearsOperating', t('pf_years', 'How long it has run'), num('profile', 'yearsOperating', p.yearsOperating, '', t('years', 'years'), '3')) +
        field('pf-workers', t('pf_workers', 'People working with you'), num('profile', 'workers', p.workers, '', t('people', 'people'), '1'))
      )) +
      section(t('pf_where', 'Where'), t('pf_where_hint', 'Many programs only serve one city or one neighborhood.'),
        grid(2,
          field('pf-country', t('pf_country', 'Country'), select('profile', 'country', p.country || 'United States', [['United States', 'United States'], ['Other', 'Other']])) +
          field('pf-region', t('pf_region', 'State'), text('profile', 'region', p.region, 'California')) +
          field('pf-town', t('pf_town', 'City'), text('profile', 'town', p.town, 'San Francisco')) +
          field('pf-neighborhood', t('pf_neighborhood', 'Neighborhood'), text('profile', 'neighborhood', p.neighborhood, 'Mission District'), t('pf_neighborhood_hint', 'Some programs only serve one neighborhood or commercial corridor.'))
        )) +
      section(t('pf_money', 'Money in and out'), t('pf_money_hint', 'Your agent compares loan payments with what you earn, so a loan never takes too much of your week.'),
        grid(2,
          field('pf-monthlySales', t('pf_sales', 'Sales in a normal month'), num('profile', 'monthlySales', p.monthlySales, MF.cur(), '', '28000'), t('pf_sales_hint', 'A rough number is fine.')) +
          field('pf-registered', t('pf_registered', 'Is the business registered?'), select('profile', 'registered', yesNo(p.registered), [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Not sure']]), t('pf_registered_hint', 'Many programs accept businesses that are not registered.'))
        ) +
        '<fieldset class="pf-fieldset"><legend>' + esc(t('pf_access', 'How you handle money')) + '</legend>' + grid(3,
          check('access', 'hasBank', 'I have a business bank account', p.hasBank === true) +
          check('access', 'hasMobileMoney', 'I take payments with apps like Zelle, Square or Cash App', p.hasMobileMoney === true)) + '</fieldset>' +
        '<fieldset class="pf-fieldset"><legend>' + esc(t('pf_records', 'Records you keep')) + '</legend>' + grid(2,
          RECORDS.map(function (r) { return check('records', r[0], r[1], (p.records || []).indexOf(r[0]) >= 0); }).join('')) + '</fieldset>') +
      section(t('pf_groups', 'Groups you belong to'), t('pf_groups_hint', 'Some money only reaches people through a lending circle or savings group, a cooperative or a merchants association. Group loans mean you share responsibility.'),
        list('profile', 'groups', groups, t('pf_group_ph', 'Mission Merchants Association'), t('pf_add_group', 'Add another group'))) +
      section(t('pf_optional', 'Optional'), t('pf_optional_hint', 'Some programs are only for women, young people or other groups. You can skip this.'),
        grid(2, field('pf-womanOwned', t('pf_woman', 'Is the business owned by a woman?'), select('profile', 'womanOwned', yesNo(p.womanOwned), [['yes', 'Yes'], ['no', 'No'], ['unsure', 'Prefer not to say']]))));
  }

  function tabNeeds() {
    var p = P(), n = N();
    var kinds = n.kinds && n.kinds.length ? n.kinds : KINDS.map(function (k) { return k[0]; });
    return section(t('pf_lookfor', 'What to look for'), t('pf_lookfor_hint', 'Your agent searches only the kinds you tick. Loans must be paid back; grants do not.'),
        grid(2, KINDS.map(function (k) { return check('kinds', k[0], k[1], kinds.indexOf(k[0]) >= 0); }).join(''))) +
      section(t('pf_amount', 'How much and how soon'), '',
        grid(2,
          field('pf-amountNeeded', t('pf_need', 'Amount you need'), num('profile', 'amountNeeded', p.amountNeeded, MF.cur(), '', '25000')) +
          field('pf-howSoon', t('pf_soon', 'When you need it'), select('needs', 'howSoon', n.howSoon, SOON)))) +
      section(t('pf_uses', 'What the money is for'), t('pf_uses_hint', 'Tick all that apply. Some programs only fund certain things.'),
        grid(2, USES.map(function (u) { return check('uses', u[0], u[1], (n.uses || []).indexOf(u[0]) >= 0); }).join('')) +
        grid(1, field('pf-purpose', t('pf_purpose', 'In your own words'), text('profile', 'purpose', p.purpose, t('pf_purpose_ph', 'A commercial kitchen fridge for the truck'))))) +
      section(t('pf_goals', 'Where you want the business to be'), t('pf_goals_hint', 'Your agent uses this to choose your next step.'),
        grid(1, field('pf-goals', t('pf_goal', 'Your goal for the next year'), long('profile', 'goals', p.goals, t('pf_goal_ph', 'Open a second food truck and hire one more cook.'))))) +
      section(t('pf_reach', 'How your agent reaches you'), '',
        grid(2, field('pf-channel', t('pf_channel', 'Send reminders by'), select('needs', 'channel', n.channel, CHANNELS))));
  }

  function tabLimits() {
    var l = L();
    return section(t('pf_cost', 'Cost'), t('pf_cost_hint', 'Programs above these are never shown. The real yearly cost includes fees.'),
        grid(2,
          field('pf-maxRate', t('pf_maxrate', 'Highest real yearly cost I will accept'), num('limits', 'maxRate', l.maxRate, '', '% ' + t('per_year', 'a year'), '30')) +
          field('pf-maxWeekly', t('pf_maxweekly', 'Most I can repay each week'), num('limits', 'maxWeekly', l.maxWeekly, MF.cur(), '', '500')) +
          field('pf-maxAmount', t('pf_maxamount', 'Largest loan I want'), num('limits', 'maxAmount', l.maxAmount, MF.cur(), '', '25000')))) +
      section(t('pf_risk', 'What I will not put at risk'), '',
        grid(2,
          check('limits', 'noCollateral', 'No loans that need collateral', !!l.noCollateral) +
          check('limits', 'noGuarantor', 'No loans that need a guarantor', !!l.noGuarantor) +
          check('limits', 'noGroupLiability', 'No group loans with shared responsibility', !!l.noGroupLiability) +
          check('limits', 'noAutoDeduct', 'No automatic daily or weekly debits from my bank account', !!l.noAutoDeduct) +
          check('limits', 'noPhoneAccess', 'No lenders that want my phone contacts', !!l.noPhoneAccess) +
          check('limits', 'noUpfrontFee', 'No upfront fees (always on)', true))) +
      section(t('pf_who', 'Who and where'), '',
        grid(2,
          check('limits', 'localOnly', 'Only programs that serve my city', !!l.localOnly) +
          check('limits', 'myLanguage', 'Only programs in a language I speak', !!l.myLanguage))) +
      section(t('pf_never', 'Never show me'), t('pf_never_hint', 'A program, lender or word to always leave out.'),
        list('limits', 'never', l.never || [], t('pf_never_ph', 'A lender I had a bad experience with'), t('pf_add_never', 'Add another')));
  }

  /* ---------- page ---------- */
  MF.page('/profile', {
    title: 'Profile', nav: true, auth: true,
    render: function () {
      var q = new URLSearchParams((location.hash.split('?')[1] || ''));
      var tab = q.get('tab') || 'business';
      var cur = TABS.filter(function (x) { return x.id === tab; })[0] || TABS[0];
      var tabs = '<div class="pf-tabs" role="tablist" aria-label="' + esc(t('pf_basic_sections', 'Basic info sections')) + '">' + TABS.map(function (x) {
        var on = x.id === cur.id;
        return '<a role="tab" href="#/profile?tab=' + x.id + '" class="pf-tab' + (on ? ' on' : '') + '" aria-selected="' + on + '">' + esc(t('pf_tab_' + x.id, x.label)) + '</a>';
      }).join('') + '</div>';
      var body = cur.id === 'needs' ? tabNeeds() : cur.id === 'limits' ? tabLimits() : tabBusiness();
      return '<section class="pf">' + MF.profileTop('basic') +
        '<div class="pf-bar">' + tabs + '<p class="pf-saved" id="pf-saved" aria-live="polite">' + esc(savedText()) + '</p></div>' +
        '<div class="panel pf-card"><p class="pf-intro">' + esc(t('pf_intro_' + cur.id, cur.intro)) + '</p>' + body + '</div></section>';
    },
    mount: function (root) {
      // Typed and selected answers
      root.addEventListener('input', function (e) {
        var el = e.target, spec = el.getAttribute && el.getAttribute('data-pf');
        if (!spec) return;
        var parts = spec.split(':'), key = parts[0], f = parts[1], v = el.value, patch = {};
        if (el.getAttribute('data-num')) v = v === '' ? null : Number(v);
        if (f === 'registered' || f === 'womanOwned') v = v === 'yes' ? true : v === 'no' ? false : v === 'unsure' ? null : undefined;
        patch[f] = v;
        if (key === 'profile' && (f === 'registered' || f === 'womanOwned')) {
          var unc = (P().uncertain || []).filter(function (x) { return x !== f; });
          if (v === null) unc.push(f);
          patch.uncertain = unc;
        }
        store(key, patch);
      });
      root.addEventListener('change', function (e) {
        var el = e.target;
        if (el.tagName === 'SELECT' && el.getAttribute('data-pf')) { el.dispatchEvent(new Event('input', { bubbles: true })); return; }
        var group = el.getAttribute && el.getAttribute('data-pf-check');
        if (!group) return;
        var id = el.value, on = el.checked;
        if (group === 'access') { var a = {}; a[id] = on; store('profile', a); }
        else if (group === 'records') { var r = (P().records || []).filter(function (x) { return x !== id; }); if (on) r.push(id); store('profile', { records: r }); }
        else if (group === 'kinds') {
          var all = KINDS.map(function (k) { return k[0]; });
          var cur = N().kinds && N().kinds.length ? N().kinds.slice() : all.slice();
          cur = cur.filter(function (x) { return x !== id; }); if (on) cur.push(id);
          if (!cur.length) { el.checked = true; MF.toast(t('pf_one_kind', 'Keep at least one kind ticked.')); return; }
          store('needs', { kinds: cur.length === all.length ? [] : cur });
        }
        else if (group === 'uses') { var u = (N().uses || []).filter(function (x) { return x !== id; }); if (on) u.push(id); store('needs', { uses: u }); }
        else if (group === 'limits') { if (id === 'noUpfrontFee') { el.checked = true; return; } var l = {}; l[id] = on; store('limits', l); }
      });
      // List answers (groups, never-show)
      root.querySelectorAll('[data-pf-list]').forEach(function (box) {
        var spec = box.getAttribute('data-pf-list').split(':');
        function rows() { return [].slice.call(box.querySelectorAll('[data-pf-row]')).map(function (i) { return i.value.trim(); }); }
        function commit() {
          var vals = rows().filter(Boolean).slice(0, 12);
          if (spec[1] === 'groups') {
            var old = P().memberships || [];
            store('profile', { memberships: vals.map(function (name) { var o = old.filter(function (m) { return m.name === name; })[0]; return o || { groupType: 'savings_group', name: name, borrowsThroughIt: false }; }) });
          } else { var patch = {}; patch[spec[1]] = vals; store(spec[0], patch); }
        }
        box.addEventListener('input', function (e) { if (e.target.hasAttribute('data-pf-row')) commit(); });
        box.addEventListener('click', function (e) {
          var add = e.target.closest('[data-pf-add]'), rem = e.target.closest('[data-pf-remove]');
          if (add) {
            var last = box.querySelectorAll('[data-pf-row]'); if (last.length && !last[last.length - 1].value.trim()) { last[last.length - 1].focus(); return; }
            var row = document.createElement('div'); row.className = 'pf-list-row';
            row.innerHTML = '<input type="text" data-pf-row="' + last.length + '" placeholder="' + esc(box.querySelector('[data-pf-row]').getAttribute('placeholder') || '') + '"><button type="button" class="btn ghost pf-remove" data-pf-remove="' + last.length + '" aria-label="Remove">' + MF.icon('x') + '</button>';
            box.insertBefore(row, add); row.querySelector('input').focus();
          } else if (rem) { rem.parentElement.remove(); commit(); }
        });
      });
    }
  });

  /* ---------- Limits are rules: matching drops programs that break one ---------- */
  function breaksLimit(m) {
    var l = L(), n = N(), prog = m && m.program;
    if (!prog) return false;
    var kinds = n.kinds && n.kinds.length ? n.kinds : null;
    if (kinds && kinds.indexOf(prog.type) < 0) return true;
    var loan = prog.loan;
    if (loan) {
      if (l.maxAmount && prog.amountMin && prog.amountMin > l.maxAmount) return true;
      if (l.maxRate != null && l.maxRate !== '' && MF.loan && MF.loan.analyze) {
        try {
          var a = MF.loan.analyze({ principal: Math.min(prog.amountMax || 0, (P().amountNeeded || prog.amountMax || 0)) || prog.amountMax, upfrontFee: loan.upfrontFee || 0, rate: loan.rate, ratePer: loan.ratePer, flat: loan.flat, months: loan.months, freq: loan.freq, weeklySales: (P().monthlySales || 0) * 12 / 52 });
          if (a && a.realYearlyPct > Number(l.maxRate)) return true;
          if (l.maxWeekly && a && a.weeklyEquivalent > Number(l.maxWeekly)) return true;
        } catch (e) {}
      }
      var rules = (prog.rules || []).map(function (r) { return (r.text || '').toLowerCase(); }).join(' ');
      if (l.noCollateral && /collateral/.test(rules)) return true;
      if (l.noGuarantor && /guarantor/.test(rules)) return true;
      if (l.noGroupLiability && /group (loan|liability|guarantee)/.test(rules)) return true;
    }
    var never = (l.never || []).map(function (x) { return x.toLowerCase(); }).filter(Boolean);
    var hay = ((prog.name || '') + ' ' + (prog.provider || '')).toLowerCase();
    if (never.some(function (w) { return hay.indexOf(w) >= 0; })) return true;
    return false;
  }
  var baseMatch = MF.match;
  MF.match = function (profile) { var r = baseMatch ? baseMatch(profile) : []; return r.filter(function (m) { return !breaksLimit(m); }); };
  MF.breaksLimit = breaksLimit;

  /* ---------- Funding needs and limits go into the agent's context ---------- */
  var baseCtx = MF.memoryContext;
  if (typeof baseCtx === 'function') {
    MF.memoryContext = function (max) {
      var l = L(), n = N(), lines = [];
      if (n.kinds && n.kinds.length) lines.push('- Looking for: ' + n.kinds.join(', '));
      if (n.uses && n.uses.length) lines.push('- Money is for: ' + n.uses.join(', '));
      if (n.howSoon) lines.push('- Needs it: ' + n.howSoon);
      var rules = [];
      if (l.maxRate) rules.push('real yearly cost at most ' + l.maxRate + '%');
      if (l.maxWeekly) rules.push('weekly repayment at most ' + MF.money(l.maxWeekly));
      if (l.maxAmount) rules.push('loan at most ' + MF.money(l.maxAmount));
      ['noCollateral', 'noGuarantor', 'noGroupLiability', 'noAutoDeduct', 'noPhoneAccess'].forEach(function (k) { if (l[k]) rules.push(k.replace(/^no/, 'no ').replace(/([A-Z])/g, ' $1').toLowerCase()); });
      if ((l.never || []).length) rules.push('never show: ' + l.never.join(', '));
      var extra = (lines.length ? 'Owner funding needs:\n' + lines.join('\n') + '\n' : '') + (rules.length ? 'Owner limits (rules, never break):\n- ' + rules.join('\n- ') + '\n' : '');
      var rest = baseCtx(max ? Math.max(500, max - extra.length) : undefined);
      return extra ? extra + '\n' + rest : rest;
    };
  }
})();
