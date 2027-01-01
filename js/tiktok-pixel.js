/* Pixel TikTok de KioskPOS (mesure des publicités TikTok).
   Mettre l'identifiant du pixel (TikTok Ads Manager > Gestionnaire d'événements) entre les guillemets.
   Tant qu'il est vide, ce fichier ne charge rien et n'envoie rien à TikTok.
   Ne démarre qu'avec l'accord de la personne (js/cookies.js, chargé avant). */
(function () {
  var PIXEL_ID = 'DCKS3V3C77U8OOFE9KO0';  // pixel « KioskPos site web », compte KioskPos_adv
  window.kpTikTok = function () {};
  if (!PIXEL_ID || !window.kpConsent) return;
  kpConsent.quand('tiktok', function () {
  !function (w, d, t) {
    w.TiktokAnalyticsObject = t; var ttq = w[t] = w[t] || [];
    ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent'];
    ttq.setAndDefer = function (t, e) { t[e] = function () { t.push([e].concat(Array.prototype.slice.call(arguments, 0))); }; };
    for (var i = 0; i < ttq.methods.length; i++) ttq.setAndDefer(ttq, ttq.methods[i]);
    ttq.instance = function (t) { for (var e = ttq._i[t] || [], n = 0; n < ttq.methods.length; n++) ttq.setAndDefer(e, ttq.methods[n]); return e; };
    ttq.load = function (e, n) {
      var r = 'https://analytics.tiktok.com/i18n/pixel/events.js';
      ttq._i = ttq._i || {}; ttq._i[e] = []; ttq._i[e]._u = r;
      ttq._t = ttq._t || {}; ttq._t[e] = +new Date;
      ttq._o = ttq._o || {}; ttq._o[e] = n || {};
      var o = d.createElement('script'); o.type = 'text/javascript'; o.async = !0; o.src = r + '?sdkid=' + e + '&lib=' + t;
      var a = d.getElementsByTagName('script')[0]; a.parentNode.insertBefore(o, a);
    };
    ttq.load(PIXEL_ID);
    ttq.page();
  }(window, document, 'ttq');
  // Événements standard TikTok : Contact (coordonnées saisies, « Lead » chez Meta et Google), Schedule (démo réservée).
  // Aucune donnée du formulaire n'est envoyée.
  var EVENTS = { Lead: 'Contact', Schedule: 'Schedule' };
  window.kpTikTok = function (name) { if (EVENTS[name]) window.ttq.track(EVENTS[name]); };
  });
})();
