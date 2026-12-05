/* Merge: the React onboarding flow (built from web/src/onboarding into
   app/onboarding/) replaces the plain-JS welcome and sign-in screens.
   It hands the session back to MF.state and returns to #/home or #/setup. */
(function () {
  var map = { '/welcome': 'welcome', '/signin': 'signIn', '/signup': 'signUp', '/forgot': 'forgot' };
  Object.keys(map).forEach(function (path) {
    MF.page(path, {
      title: 'MicroFind', nav: false, auth: false,
      render: function () { return '<div class="empty">' + MF.t('loading', 'Opening MicroFind...') + '</div>'; },
      mount: function () { window.location.href = 'onboarding/desktop-onboarding.html?screen=' + map[path]; }
    });
  });
})();

/* 32 languages, each in its own name and script. The first five are the
   languages most spoken by San Francisco small business owners. English and
   Kiswahili are translated; the rest fall back to English text until translated. */
MF.LANGUAGES = [
  ['en','English','English'],['es','Español','Spanish'],['zh','中文','Chinese'],['vi','Tiếng Việt','Vietnamese'],
  ['tl','Filipino','Filipino'],['sw','Kiswahili','Swahili'],['fr','Français','French'],
  ['pt','Português','Portuguese'],['ar','العربية','Arabic'],['hi','हिन्दी','Hindi'],['bn','বাংলা','Bengali'],
  ['ur','اردو','Urdu'],['id','Bahasa Indonesia','Indonesian'],['ms','Bahasa Melayu','Malay'],
  ['th','ไทย','Thai'],['ja','日本語','Japanese'],
  ['ko','한국어','Korean'],['ta','தமிழ்','Tamil'],['te','తెలుగు','Telugu'],['mr','मराठी','Marathi'],
  ['ne','नेपाली','Nepali'],['fa','فارسی','Persian'],['tr','Türkçe','Turkish'],['ru','Русский','Russian'],
  ['am','አማርኛ','Amharic'],['ha','Hausa','Hausa'],['yo','Yorùbá','Yoruba'],['ig','Igbo','Igbo'],
  ['zu','isiZulu','Zulu'],['so','Soomaali','Somali'],['rw','Kinyarwanda','Kinyarwanda'],['ht','Kreyòl ayisyen','Haitian Creole']
];
MF.applyDir = function () {
  var rtl = ['ar', 'ur', 'fa'].indexOf((MF.state && MF.state.lang) || 'en') >= 0;
  document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  document.documentElement.lang = (MF.state && MF.state.lang) || 'en';
};
MF.applyDir();

/* Demo data: the app's built-in demo is a San Francisco owner (Maria Lopez,
   La Palma Taqueria) with the real, verified San Francisco programs in data.js.
   Any older saved demo state (earlier sample owners or program ids) is moved
   to it once, so the app never opens with an empty feed. */
(function () {
  var DEMO_VERSION = 'sf-real-2026-12-04';
  try {
    var st = MF.state || {};
    if (st.demoVersion === DEMO_VERSION) return;
    var owner = (MF.SAMPLE_OWNERS || [])[0];
    if (!owner) return;
    var ids = {}; (MF.PROGRAMS || []).forEach(function (p) { ids[p.id] = 1; });
    var keep = function (list) { return (list || []).filter(function (id) { return ids[id]; }); };
    var p = st.profile || {};
    var oldDemo = !st.profile || !/united states|^us$/i.test(p.country || '') || !/san francisco/i.test((p.town || '') + ' ' + (p.region || ''));
    if (oldDemo) {
      st.user = { name: owner.name, phone: owner.phone || '' };
      st.profile = JSON.parse(JSON.stringify(owner.profile));
      st.profile.currency = st.profile.currency || 'USD';
      st.profileConfirmed = true;
      st.skippedSetup = false;
      st.memory = undefined;
      st.serverOwnerId = undefined;
    }
    st.saved = keep(st.saved);
    st.hiddenPrograms = keep(st.hiddenPrograms);
    st.drafts = {};
    st.matchesSeen = false;
    st.demoVersion = DEMO_VERSION;
    MF.state = st;
    if (MF.save) MF.save();
  } catch (e) { /* never block startup */ }
})();
