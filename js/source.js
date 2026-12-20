/* Origine des visiteurs KioskPOS : retient d'où vient la personne (reel, pub Meta, Google Ads…)
   pour l'inscrire dans le rendez-vous de démo. Rien n'est envoyé ailleurs : c'est gardé dans ce navigateur, 30 jours. */
(function () {
  var KEY = 'kp_source', DAYS = 30;
  function read() { try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && Date.now() - s.t < DAYS * 864e5 ? s : null; } catch (e) { return null; } }
  function save(s) { try { s.t = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var q = new URLSearchParams(location.search), g = function (k) { return (q.get(k) || '').trim().toLowerCase().slice(0, 60); };
  var src = g('utm_source'), med = g('utm_medium'), camp = g('utm_campaign');
  var ref = ''; try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
  if (ref === location.hostname || /kioskpos\.(ch|vercel\.app)$/.test(ref)) ref = '';
  var s = null;
  if (q.get('gclid') || q.get('gbraid') || q.get('wbraid') || (src === 'google' && /cpc|ppc|paid|ads/.test(med))) s = { group: 'Google Ads', detail: camp };
  else if (med === 'reel') s = { group: 'Reel', detail: camp || src };
  else if (src === 'carte') s = { group: 'Carte de visite', detail: camp };
  else if (/facebook|instagram|meta|fb|ig/.test(src)) s = { group: /cpc|paid|ads|pub/.test(med) ? 'Pub Meta' : 'Facebook / Instagram', detail: camp || src };
  else if (q.get('fbclid')) s = { group: 'Pub Meta', detail: '' };
  else if (src) s = { group: 'Autre lien', detail: [src, camp].filter(Boolean).join(' · ') };
  else if (/(^|\.)google\./.test(ref)) s = { group: 'Google (recherche)', detail: '' };
  else if (/facebook|instagram/.test(ref)) s = { group: 'Facebook / Instagram', detail: '' };
  else if (ref) s = { group: 'Autre site', detail: ref };
  if (s) save(s);
  window.kpSource = function () { var r = read(); return r ? (r.group + (r.detail ? ' · ' + r.detail : '')) : 'Direct ou inconnu'; };
})();
