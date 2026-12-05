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
