/* Google Analytics, loaded only after the visitor accepts. */
(function () {
  'use strict';
  var ID = 'G-Q9JV0JF79M', KEY = 'sgk-analytics';
  var bar = document.getElementById('consent'), started = false;
  // visits from your own computer (file:// or localhost) are not counted
  var local = !location.hostname || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function save(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* asked again next visit */ } }

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  function start() {
    window['ga-disable-' + ID] = false;
    if (started || local) return;
    started = true;
    gtag('js', new Date());
    gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }

  function stop() {
    window['ga-disable-' + ID] = true;
    var parts = location.hostname.split('.');
    document.cookie.split(';').forEach(function (c) {
      var name = c.split('=')[0].trim();
      if (!/^_ga(_|$)/.test(name)) return;
      document.cookie = name + '=; max-age=0; path=/';
      for (var i = 0; i < parts.length - 1; i++) document.cookie = name + '=; max-age=0; path=/; domain=.' + parts.slice(i).join('.');
    });
  }

  function choose(yes) { save(yes ? 'yes' : 'no'); bar.hidden = true; if (yes) start(); else stop(); }
  document.getElementById('consent-yes').addEventListener('click', function () { choose(true); });
  document.getElementById('consent-no').addEventListener('click', function () { choose(false); });
  document.getElementById('consent-open').addEventListener('click', function () { bar.hidden = false; document.getElementById('consent-no').focus(); });

  // capture phase: the play button is removed from the page by its own click
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a,button');
    if (!el || !started || saved() === 'no') return;
    var href = el.getAttribute('href') || '', name =
      el.hasAttribute('data-trial') ? 'trial_click' :
      /\/l\/sgkitchen$/.test(href) ? 'buy_1year_click' :
      /\/l\/SGkitchenLTM$/.test(href) ? 'buy_lifetime_click' :
      el.id === 'play' ? 'video_play' : '';
    if (name) gtag('event', name);
  }, true);

  var v = saved();
  if (v === 'yes') start(); else if (v !== 'no') bar.hidden = false;
})();
