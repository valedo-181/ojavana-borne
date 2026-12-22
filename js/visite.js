/* Alerte « un restaurant a ouvert le site » : seulement pour les liens de prospection que nous envoyons
   nous-mêmes (utm_medium=prospection). Le restaurant est reconnu par utm_campaign ; rien d'autre n'est transmis.
   Une seule alerte par navigateur et par restaurant. Voir api/visite.js. */
(function () {
  var q = new URLSearchParams(location.search);
  var g = function (k) { return (q.get(k) || '').trim().toLowerCase(); };
  var campaign = g('utm_campaign'), source = g('utm_source');
  if (g('utm_medium') !== 'prospection' || !campaign) return;
  var KEY = 'kp_visite_' + campaign;
  try { if (localStorage.getItem(KEY)) return; } catch (e) {}
  var sent = false;
  // La page doit rester affichée 2 secondes : écarte les aperçus de liens et la plupart des robots.
  function arm() {
    setTimeout(function () {
      if (sent || document.visibilityState !== 'visible') return;
      sent = true;
      fetch('/api/visite', { method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true, body: JSON.stringify({ campaign: campaign, source: source }) })
        .then(function (r) { if (r.ok) try { localStorage.setItem(KEY, '1'); } catch (e) {} })
        .catch(function () {});
    }, 2000);
  }
  arm();
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') arm(); });
})();
