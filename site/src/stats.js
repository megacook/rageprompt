/* Visit counting with Google Analytics. No ads. Anyone can switch it off on the fine print page, and browsers that send Global Privacy Control are never counted. */
(function () {
  'use strict';
  var ID = 'G-56682W1D4E', KEY = 'rp-stats';
  var live = /(^|\.)rageprompt\.si$/.test(location.hostname);

  function isOff() {
    if (navigator.globalPrivacyControl) return true;
    try { return localStorage.getItem(KEY) === 'no'; } catch (e) { return false; }
  }

  function start() {
    window['ga-disable-' + ID] = false;
    if (!live || window.gtag) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }

  function stop() {
    window['ga-disable-' + ID] = true;
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (n.indexOf('_ga') !== 0) return;
      ['', '; domain=' + location.hostname, '; domain=.rageprompt.si'].forEach(function (d) {
        document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
      });
    });
  }

  /* on/off button on the fine print page */
  var b = document.getElementById('stats-switch');
  function label() { b.textContent = isOff() ? 'Counting is off. Turn it on' : 'Stop counting my visits'; }
  if (b && !navigator.globalPrivacyControl) {
    b.hidden = false; label();
    b.addEventListener('click', function () {
      var turnOn = isOff();
      try { localStorage.setItem(KEY, turnOn ? 'yes' : 'no'); } catch (e) {}
      if (turnOn) start(); else stop();
      label();
    });
  }

  /* Which buttons get used: the home page build, and the demos. Never sends anything anyone typed. */
  document.addEventListener('click', function (e) {
    if (!window.gtag || isOff() || !e.target.closest) return;
    if (e.target.closest('#send')) window.gtag('event', 'watch_build');
    var d = e.target.closest('a.demo'); if (d) window.gtag('event', 'open_demo', { game: d.getAttribute('data-game') });
  });

  if (!isOff()) start();
})();
