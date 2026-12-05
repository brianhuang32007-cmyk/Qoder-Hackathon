(function () {
  var t = function (k, e) { return MF.t(k, e); };
  var esc = function (s) { return MF.esc(s == null ? '' : String(s)); };

  function input(id, label, type, val) {
    return '<label class="sub" for="' + id + '">' + esc(label) + '</label>' +
      '<div style="display:flex;gap:8px;align-items:center"><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val || '') + '" style="flex:1">' + MF.micBtn(id) + '</div>';
  }

  // WELCOME
  var LANGS = [['en', 'English'], ['es', 'Español'], ['zh', '中文'], ['vi', 'Tiếng Việt'], ['tl', 'Filipino']];
  MF.page('/welcome', {
    title: 'Welcome', nav: false, auth: false,
    render: function () {
      var cur = MF.state.lang;
      return '<section class="hero narrow">' +
        '<img src="logo.svg" alt="MicroFind logo" width="72" height="72">' +
        '<h1>MicroFind</h1>' +
        '<p class="sub">' + t('mission', 'Your personal agent that finds grants and loans you qualify for, checks the real cost, and warns you about scams.') + '</p>' +
        MF.speakBtn() + '</section>' +
        '<section class="panel narrow"><h2>' + t('chooseLang', 'Choose your language') + '</h2><div class="langs">' +
        LANGS.map(function (l) {
          return '<button class="lang choice' + (cur === l[0] ? ' on active' : '') + '" data-lang="' + l[0] + '">' + MF.icon('speaker') + ' ' + l[1] + '</button>';
        }).join('') + '</div></section>' +
        '<section class="narrow">' +
        '<button class="btn" data-go="/signup">' + MF.icon('arrow') + ' ' + t('getStarted', 'Get started') + '</button> ' +
        '<button class="btn ghost" data-go="/signin">' + MF.icon('user') + ' ' + t('haveAccount', 'I already have an account') + '</button>' +
        '<p class="disclaimer">' + t('demoNote_real', 'Real programs, checked on their official pages on 2026-12-04. Confirm details on the official site before applying.') + '</p></section>';
    },
    mount: function (root) {
      root.querySelectorAll('[data-lang]').forEach(function (b) {
        b.onclick = function () {
          var l = b.getAttribute('data-lang');
          MF.speak(b.textContent.trim());
          MF.set({ lang: l });
          if (l !== 'en' && l !== 'sw') MF.toast(t('soon', 'Some screens are still in English for now'));
        };
      });
      root.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { MF.go(b.getAttribute('data-go')); }; });
    }
  });

  // SIGN IN
  MF.page('/signin', {
    title: 'Sign in', nav: false, auth: false,
    render: function () {
      var owners = MF.SAMPLE_OWNERS || [];
      return '<section class="panel narrow">' + MF.backLink('/welcome', t('back', 'Back')) +
        '<h1>' + t('signIn', 'Sign in') + ' ' + MF.speakBtn() + '</h1>' +
        input('si-name', t('yourName', 'Your name')) + input('si-phone', t('phone', 'Phone number'), 'tel') +
        '<button class="btn" id="si-go">' + MF.icon('check') + ' ' + t('signIn', 'Sign in') + '</button>' +
        '<p><a href="#/forgot">' + t('forgot', 'Forgot your code?') + '</a></p></section>' +
        '<section class="panel narrow"><h2>' + t('trySample', 'Try a sample owner') + '</h2><div class="choices samples">' +
        (owners.length ? owners.map(function (o, i) {
          var p = o.profile || {};
          return '<button class="choice" data-owner="' + i + '">' + MF.icon('store') + ' <b>' + esc(o.name) + '</b><span class="meta"> ' + esc(p.businessName || '') + ' - ' + esc(p.neighborhood || p.town || '') + '</span></button>';
        }).join('') : '<div class="empty">' + t('noSamples', 'No sample owners loaded') + '</div>') + '</div></section>';
    },
    mount: function (root) {
      root.querySelector('#si-go').onclick = function () {
        var name = root.querySelector('#si-name').value.trim() || 'Owner';
        var phone = root.querySelector('#si-phone').value.trim();
        // Sign in skips the setup questions (only sign up asks them).
        MF.set({ user: { name: name, phone: phone }, skippedSetup: true });
        MF.log('Signed in');
        MF.go('/home');
      };
      root.querySelectorAll('[data-owner]').forEach(function (b) {
        b.onclick = function () {
          var o = MF.SAMPLE_OWNERS[+b.getAttribute('data-owner')];
          MF.set({ user: { name: o.name, phone: o.phone }, profile: JSON.parse(JSON.stringify(o.profile)), profileConfirmed: true });
          MF.log('Loaded sample owner ' + o.name);
          MF.go('/home');
        };
      });
    }
  });

  // SIGN UP
  MF.page('/signup', {
    title: 'Create account', nav: false, auth: false,
    render: function () {
      return '<section class="panel narrow">' + MF.backLink('/welcome', t('back', 'Back')) +
        '<h1>' + t('createAccount', 'Create your account') + ' ' + MF.speakBtn() + '</h1>' +
        input('su-name', t('yourName', 'Your name')) + input('su-phone', t('phone', 'Phone number'), 'tel') +
        '<button class="btn" id="su-go">' + MF.icon('arrow') + ' ' + t('continue', 'Continue') + '</button>' +
        '<p class="disclaimer">' + t('demoAny', 'Any name and phone work.') + '</p></section>';
    },
    mount: function (root) {
      root.querySelector('#su-go').onclick = function () {
        var name = root.querySelector('#su-name').value.trim();
        if (!name) { MF.toast(t('needName', 'Please tell me your name')); return; }
        MF.set({ user: { name: name, phone: root.querySelector('#su-phone').value.trim() }, profileConfirmed: false, skippedSetup: false });
        MF.log('Account created');
        MF.go('/setup');
      };
    }
  });

  // FORGOT
  var fstep = 0;
  MF.page('/forgot', {
    title: 'Forgot code', nav: false, auth: false,
    render: function () {
      var body;
      if (fstep === 0) body = input('fg-phone', t('phone', 'Phone number'), 'tel') + '<button class="btn" id="fg-go">' + MF.icon('arrow') + ' ' + t('sendCode', 'Send me a code') + '</button>';
      else if (fstep === 1) body = '<div class="result r-yellow">' + t('fakeCode', 'Your code is 123456.') + '</div>' + input('fg-code', t('enterCode', 'Enter the code'), 'tel') + '<button class="btn" id="fg-go">' + MF.icon('check') + ' ' + t('checkCode', 'Check code') + '</button>';
      else body = input('fg-pin', t('newPin', 'Choose a new PIN'), 'password') + '<button class="btn" id="fg-go">' + MF.icon('check') + ' ' + t('savePin', 'Save new PIN') + '</button>';
      return '<section class="panel narrow">' + MF.backLink('/signin', t('back', 'Back')) +
        '<h1>' + t('forgot', 'Forgot your code?') + ' ' + MF.speakBtn() + '</h1>' + body + '</section>';
    },
    mount: function (root) {
      root.querySelector('#fg-go').onclick = function () {
        if (fstep === 1 && root.querySelector('#fg-code').value.trim() !== '123456') { MF.toast(t('wrongCode', 'That code is not right. Try 123456')); return; }
        if (fstep === 2) { fstep = 0; MF.toast(t('pinSaved', 'New PIN saved. Please sign in.')); MF.go('/signin'); return; }
        fstep++; MF.go('/forgot'); if (MF.render) MF.render();
        else window.dispatchEvent(new HashChangeEvent('hashchange'));
      };
    }
  });

  // SETUP
  function prof() { return MF.state.profile || {}; }
  function patch(p) {
    var cur = Object.assign({ country: 'United States', region: 'California', town: 'San Francisco', currency: 'USD', uncertain: [], memberships: [] }, prof(), p);
    MF.state.profile = cur; MF.save();
  }
  function markUnsure(field, unsure) {
    var u = (prof().uncertain || []).filter(function (f) { return f !== field; });
    if (unsure) u.push(field);
    patch({ uncertain: u });
  }
  var Q = [
    { f: 'businessType', q: 'What kind of business do you run?', kind: 'choice', opts: [['food', 'Food truck or restaurant', 'leaf'], ['retail', 'Retail shop', 'store'], ['tailoring', 'Tailoring or alterations', 'user'], ['salon', 'Salon', 'star'], ['repair', 'Repairs', 'settings'], ['other', 'Something else', 'help']] },
    { f: 'businessName', q: 'What is your business called?', kind: 'text' },
    { f: 'town', q: 'Which city and neighborhood are you in?', kind: 'place' },
    { f: 'yearsOperating', q: 'How many years has it been running?', kind: 'number' },
    { f: 'registered', q: 'Is your business registered with the government?', kind: 'choice', opts: [[true, 'Yes', 'check'], [false, 'No', 'x'], [null, 'Not sure', 'help']] },
    { f: 'monthlySales', q: 'Roughly how much do you sell in a month (in dollars)?', kind: 'number' },
    { f: 'workers', q: 'How many people work with you?', kind: 'number' },
    { f: 'amountNeeded', q: 'How much money do you need (in dollars)?', kind: 'number' },
    { f: 'purpose', q: 'What would you use the money for?', kind: 'text' },
    { f: 'money', q: 'Do you have a business bank account, or take payments with apps like Zelle, Square or Cash App?', kind: 'money' },
    { f: 'womanOwned', q: 'Is the business owned by a woman? (optional)', help: 'Some programs are reserved for women owners. You can skip this.', kind: 'choice', opts: [[true, 'Yes', 'check'], [false, 'No', 'x'], [null, 'Prefer not to say', 'help']] },
    { f: 'memberships', q: 'Do you belong to any groups?', kind: 'groups' },
    { f: 'goals', q: 'What is your main goal for the business?', kind: 'text' }
  ];
  var qi = 0;
  function nextQ() { if (qi < Q.length - 1) { qi++; MF.go('/setup'); rerender(); } else { MF.go('/confirm'); } }
  function rerender() { if (MF.render) MF.render(); else window.dispatchEvent(new HashChangeEvent('hashchange')); }

  MF.page('/setup', {
    title: 'Set up', nav: false, auth: true,
    render: function () {
      var q = Q[qi], p = prof(), body = '';
      var pct = Math.round((qi + 1) / Q.length * 100);
      if (q.kind === 'choice') {
        body = '<div class="choices">' + q.opts.map(function (o, i) {
          var on = p[q.f] === o[0] && !(o[0] === null && p[q.f] === undefined);
          return '<button class="choice' + (on ? ' on' : '') + '" data-opt="' + i + '">' + MF.icon(o[2]) + ' ' + t('opt_' + o[1], o[1]) + '</button>';
        }).join('') + '</div>';
      } else if (q.kind === 'text') {
        body = input('st-in', t('answer', 'Your answer'), 'text', p[q.f]) + '<button class="btn" id="st-next">' + MF.icon('arrow') + ' ' + t('next', 'Next') + '</button>';
      } else if (q.kind === 'place') {
        body = input('st-town', t('city', 'City'), 'text', p.town) + input('st-hood', t('neighborhood', 'Neighborhood'), 'text', p.neighborhood) + '<button class="btn" id="st-next">' + MF.icon('arrow') + ' ' + t('next', 'Next') + '</button>';
      } else if (q.kind === 'number') {
        body = input('st-in', t('number', 'A rough number is fine'), 'number', p[q.f]) +
          '<button class="btn" id="st-next">' + MF.icon('arrow') + ' ' + t('next', 'Next') + '</button> ' +
          '<button class="btn ghost" id="st-unsure">' + MF.icon('help') + ' ' + t('dontKnow', "I don't know") + '</button>';
      } else if (q.kind === 'money') {
        body = '<div class="choices"><label class="choice"><input type="checkbox" id="st-mm"' + (p.hasMobileMoney ? ' checked' : '') + '> ' + MF.icon('money') + ' ' + t('paymentApps', 'Payment apps (Zelle, Square, Cash App)') + '</label>' +
          '<label class="choice"><input type="checkbox" id="st-bank"' + (p.hasBank ? ' checked' : '') + '> ' + MF.icon('money') + ' ' + t('bank', 'Business bank account') + '</label></div>' +
          '<button class="btn" id="st-next">' + MF.icon('arrow') + ' ' + t('next', 'Next') + '</button>';
      } else if (q.kind === 'groups') {
        var ms = p.memberships || [];
        var types = [['savings_group', 'Lending circle or savings group'], ['cooperative', 'Cooperative'], ['association', 'Merchants association']];
        body = types.map(function (ty) {
          var m = ms.filter(function (x) { return x.groupType === ty[0]; })[0];
          return '<div class="card"><label class="choice"><input type="checkbox" data-g="' + ty[0] + '"' + (m ? ' checked' : '') + '> ' + MF.icon('user') + ' ' + t(ty[0], ty[1]) + '</label>' +
            '<input placeholder="' + esc(t('groupName', 'Group name (optional)')) + '" data-gn="' + ty[0] + '" value="' + esc(m ? m.name : '') + '">' +
            '<label class="sub"><input type="checkbox" data-gb="' + ty[0] + '"' + (m && m.borrowsThroughIt ? ' checked' : '') + '> ' + t('borrowThrough', 'I borrow through it') + '</label></div>';
        }).join('') + '<button class="btn" id="st-next">' + MF.icon('arrow') + ' ' + t('next', 'Next') + '</button>';
      }
      return '<section class="panel narrow">' +
        (qi > 0 ? '<button class="btn ghost" id="st-back">' + MF.icon('back') + ' ' + t('back', 'Back') + '</button>' : MF.backLink('/welcome', t('back', 'Back'))) +
        '<div class="prog"><div style="width:' + pct + '%"></div></div><p class="meta">' + t('question', 'Question') + ' ' + (qi + 1) + ' / ' + Q.length + '</p>' +
        '<div class="chat"><div class="msg">' + MF.icon('agents') + ' ' + t('q_' + q.f, q.q) + ' ' + MF.speakBtn(t('q_' + q.f, q.q)) + '</div></div>' +
        (q.help ? '<p class="sub">' + t('h_' + q.f, q.help) + '</p>' : '') + body +
        '<p class="meta">' + t('source', 'Source') + ': ' + t('youSaid', 'what you tell me, saved on this device') + '</p></section>';
    },
    mount: function (root) {
      var q = Q[qi];
      var back = root.querySelector('#st-back');
      if (back) back.onclick = function () { qi--; rerender(); };
      root.querySelectorAll('[data-opt]').forEach(function (b) {
        b.onclick = function () {
          var v = q.opts[+b.getAttribute('data-opt')][0], o = {}; o[q.f] = v; patch(o);
          if (q.f === 'registered') markUnsure('registered', v === null);
          nextQ();
        };
      });
      var unsure = root.querySelector('#st-unsure');
      if (unsure) unsure.onclick = function () { var o = {}; o[q.f] = null; patch(o); markUnsure(q.f, true); nextQ(); };
      var nx = root.querySelector('#st-next');
      if (nx) nx.onclick = function () {
        var o = {};
        if (q.kind === 'text') o[q.f] = root.querySelector('#st-in').value.trim();
        else if (q.kind === 'place') { o.town = root.querySelector('#st-town').value.trim(); o.neighborhood = root.querySelector('#st-hood').value.trim(); if (!prof().region) o.region = 'California'; }
        else if (q.kind === 'number') {
          var raw = root.querySelector('#st-in').value;
          if (raw === '') { MF.toast(t('needNum', 'Type a number, or tap I don\'t know')); return; }
          o[q.f] = Number(raw); markUnsure(q.f, false);
        } else if (q.kind === 'money') { o.hasMobileMoney = root.querySelector('#st-mm').checked; o.hasBank = root.querySelector('#st-bank').checked; }
        else if (q.kind === 'groups') {
          o.memberships = [];
          root.querySelectorAll('[data-g]').forEach(function (c) {
            if (!c.checked) return;
            var g = c.getAttribute('data-g');
            o.memberships.push({ groupType: g, name: root.querySelector('[data-gn="' + g + '"]').value.trim(), borrowsThroughIt: root.querySelector('[data-gb="' + g + '"]').checked });
          });
        }
        patch(o); nextQ();
      };
    }
  });

  // CONFIRM
  var running = false;
  function yn(v) { return v === true ? 'Yes' : v === false ? 'No' : 'Not sure'; }
  MF.page('/confirm', {
    title: 'Check your details', nav: false, auth: true,
    render: function () {
      var p = prof();
      if (!MF.state.profile) return '<div class="empty">' + t('noProfile', 'No answers yet.') + ' <a href="#/setup">' + t('startSetup', 'Start') + '</a></div>';
      var rows = [
        [0, 'Business type', p.businessType], [1, 'Name', p.businessName], [2, 'Place', [p.neighborhood, p.town, p.region].filter(Boolean).join(', ')],
        [3, 'Years running', p.yearsOperating], [4, 'Registered', yn(p.registered)], [5, 'Monthly sales', p.monthlySales != null ? MF.money(p.monthlySales) : null],
        [6, 'Workers', p.workers], [7, 'Money needed', p.amountNeeded != null ? MF.money(p.amountNeeded) : null], [8, 'Use of money', p.purpose],
        [9, 'Bank / payment apps', (p.hasBank ? 'Business bank account' : 'No business bank account') + ', ' + (p.hasMobileMoney ? 'payment apps' : 'no payment apps')],
        [10, 'Woman-owned', yn(p.womanOwned)], [11, 'Groups', (p.memberships || []).map(function (m) { return (m.name || m.groupType) + (m.borrowsThroughIt ? ' (borrows)' : ''); }).join(', ') || 'None'],
        [12, 'Goal', p.goals]
      ];
      var unsure = p.uncertain || [];
      var runList = '';
      if (running) {
        var recent = (MF.state.runs || []).slice(-5);
        runList = '<section class="panel narrow"><h2>' + t('agentsWorking', 'Your agent team is working') + '</h2>' +
          (recent.length ? recent.map(function (r) {
            return '<div class="agent"><span class="state ' + (r.status === 'done' ? 's-done' : 's-run') + '">' + esc(r.status) + '</span> ' + esc(r.label) + '<div class="meta">' + t('source', 'Source') + ': ' + esc(r.source || 'your answers and checked programs') + '</div></div>';
          }).join('') : '<div class="empty">' + t('starting', 'Starting...') + '</div>') + '</section>';
      }
      return '<section class="panel narrow">' + MF.backLink('/setup', t('back', 'Back')) +
        '<h1>' + t('isRight', 'Is this right?') + ' ' + MF.speakBtn() + '</h1>' +
        '<p class="sub">' + t('checkpoint', 'Please check what I understood. I will only search once you say yes.') + '</p>' +
        '<table class="fp">' + rows.map(function (r) {
          var v = (r[2] === undefined || r[2] === null || r[2] === '') ? t('notGiven', 'Not given') : r[2];
          return '<tr><td>' + t('f_' + r[1], r[1]) + '</td><td>' + esc(v) + '</td><td><a href="#/setup" data-edit="' + r[0] + '">' + t('edit', 'Edit') + '</a></td></tr>';
        }).join('') + '</table>' +
        (unsure.length ? '<div class="result r-yellow">' + MF.icon('warn') + ' ' + t('unsureNote', 'You were not sure about') + ': ' + esc(unsure.join(', ')) + '. ' + t('unsureMore', 'Some results may show as "likely" until you confirm.') + '</div>' : '') +
        '<button class="btn" id="cf-yes"' + (running ? ' disabled' : '') + '>' + MF.icon('check') + ' ' + t('yesRight', 'Yes, this is right') + '</button>' +
        '<p class="meta">' + t('source', 'Source') + ': ' + t('youSaid', 'what you tell me, saved on this device') + '</p></section>' + runList;
    },
    mount: function (root) {
      root.querySelectorAll('[data-edit]').forEach(function (a) {
        a.onclick = function (e) { e.preventDefault(); qi = +a.getAttribute('data-edit'); MF.go('/setup'); rerender(); };
      });
      var y = root.querySelector('#cf-yes');
      if (y) y.onclick = function () {
        if (running) return;
        running = true;
        MF.set({ profileConfirmed: true });
        MF.log('Profile confirmed');
        var origSet = null;
        MF.runAgents([
          { agent: 'profile', label: 'Listener saved your business profile' },
          { agent: 'scout', label: 'Finder looked through checked programs' },
          { agent: 'trust', label: 'Checker removed unverified or suspicious offers' },
          { agent: 'matching', label: 'Matcher checked which rules you meet' },
          { agent: 'terms', label: 'Cost helper worked out real loan costs' }
        ], function () { running = false; qi = 0; MF.toast(t('matchesReady', 'Your matches are ready')); MF.go('/home'); });
        var tick = setInterval(function () { if (!running || location.hash !== '#/confirm') { clearInterval(tick); return; } rerender(); }, 400);
      };
    }
  });
})();
