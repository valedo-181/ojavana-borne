/* Pixel Meta (Facebook) de KioskPOS.
   Mettre l'identifiant du pixel (Gestionnaire d'événements Meta) entre les guillemets.
   Tant qu'il est vide, ce fichier ne charge rien et n'envoie rien à Meta.
   Ne démarre qu'avec l'accord de la personne (js/cookies.js, chargé avant). */
(function () {
  var PIXEL_ID = '3330166367192835';
  window.kpTrack = function () {};
  if (!PIXEL_ID || !window.kpConsent) return;
  kpConsent.quand('meta', function () {
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
  n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
  document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', PIXEL_ID);
  fbq('track', 'PageView');
  // Événements standard : Lead (coordonnées saisies), Schedule (démo réservée).
  window.kpTrack = function (name, params) { fbq('track', name, params || {}); };
  // Clic sur un bouton « Réserver » qui mène au formulaire (#demo), à la page de réservation ou à l'agenda.
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="reserver"], a[href*="calendar.app.google"], a[href="#demo"]');
    if (a) fbq('trackCustom', 'ClicReserver');
  }, true);
  });
})();
