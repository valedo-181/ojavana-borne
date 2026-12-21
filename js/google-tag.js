/* Balise Google Ads de KioskPOS (conversions + listes de remarketing).
   Mettre l'identifiant du compte (format AW-123456789) et les libellés des deux
   conversions (Google Ads > Objectifs > Conversions > Configuration de la balise).
   Tant que AW_ID est vide, ce fichier ne charge rien et n'envoie rien à Google. */
(function () {
  var AW_ID = 'AW-18648938262';  // compte Google Ads KioskPos 299-365-6917
  var LABELS = {
    Schedule: 'LpIDCKPP2dEdEJbuwLxF',  // conversion principale « Démo réservée »
    Lead: 'XSWjCKbP2dEdEJbuwLxF'       // conversion secondaire « Contact démarré »
  };
  window.kpGoogle = function () {};
  if (!AW_ID) return;
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + AW_ID;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  // La configuration enregistre aussi les visites pour les listes de remarketing.
  gtag('config', AW_ID);
  // Envoie une conversion Google Ads pour « Schedule » ou « Lead ».
  window.kpGoogle = function (name) {
    var label = LABELS[name];
    if (label) gtag('event', 'conversion', { send_to: AW_ID + '/' + label });
  };
})();
