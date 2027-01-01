/* Origine des visiteurs KioskPOS : retient d'où vient la personne (pub Meta, Google Ads, TikTok, reel, flyer, carte…)
   pour l'inscrire dans le rendez-vous de démo et dans l'e-mail « Nouvelle démo ».
   Rien n'est envoyé ailleurs : c'est gardé dans ce navigateur 30 jours, puis joint à la réservation.
   Sans accord (js/cookies.js), rien n'est gardé : l'origine ne vaut que pour la page ouverte et son formulaire intégré.
   On garde la dernière visite qui a une origine connue (lien tagué, clic de pub, autre site) ;
   une visite directe ne l'efface pas. */
(function () {
  var KEY = 'kp_source', DAYS = 30, mem = null;
  var permis = function () { return !!window.kpConsent && kpConsent.ok('origine'); };
  function read() { if (!permis()) return mem; try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); return s && Date.now() - s.t < DAYS * 864e5 ? s : null; } catch (e) { return null; } }
  function save(s) { mem = s; if (permis()) try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} }
  var q = new URLSearchParams(location.search);
  var raw = function (k, n) { return (q.get(k) || '').trim().slice(0, n || 100); };
  var g = function (k) { return raw(k).toLowerCase(); };
  var src = g('utm_source'), med = g('utm_medium'), camp = raw('utm_campaign'), content = raw('utm_content'), term = raw('utm_term');
  var gclid = raw('gclid') || raw('gbraid') || raw('wbraid'), fbclid = raw('fbclid'), ttclid = raw('ttclid', 300);
  var refUrl = '', ref = '';
  try { if (document.referrer) { var u = new URL(document.referrer); ref = u.hostname; refUrl = (u.origin + u.pathname).slice(0, 200); } } catch (e) {}
  if (ref === location.hostname || /(^|\.)kioskpos\.(ch|vercel\.app)$/.test(ref)) { ref = ''; refUrl = ''; }
  // Page d'arrivée, sans les identifiants de clic (trop longs, rien d'utile à lire).
  var lq = new URLSearchParams(location.search); ['fbclid', 'gclid', 'gbraid', 'wbraid', 'ttclid', 'embed'].forEach(function (k) { lq.delete(k); });
  var lqs = lq.toString(); try { lqs = decodeURIComponent(lqs.replace(/\+/g, ' ')); } catch (e) {}
  var landing = (location.pathname + (lqs ? '?' + lqs : '')).slice(0, 200);

  // Facebook ou Instagram : l'application où le lien s'ouvre, sinon le lien tagué (ig, fb) ou le site précédent.
  // « utm_source=facebook » seul ne suffit pas : nos pubs Meta le portent aussi quand elles passent sur Instagram.
  var ua = navigator.userAgent || '';
  var reseau = /Instagram/i.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/.test(ua) ? 'Facebook' : /^ig$|instagram/.test(src) ? 'Instagram' : src === 'fb' ? 'Facebook'
    : /(^|\.)instagram\.com$/.test(ref) ? 'Instagram' : /(^|\.)(facebook|fb)\.(com|me)$/.test(ref) ? 'Facebook' : '';

  var group = '', detail = '';
  var paid = /cpc|ppc|paid|ads?$|pub|demandgen|display|video/.test(med);
  if (gclid || (src === 'google' && paid)) { group = 'Google Ads'; detail = [camp, content].filter(Boolean).join(' · '); }
  else if (ttclid || src === 'tiktok') { group = ttclid || paid ? 'Pub TikTok' : 'TikTok'; detail = [camp, content].filter(Boolean).join(' · '); }
  else if (med === 'reel') { group = 'Reel'; detail = camp || src; }
  else if (src === 'carte') { group = 'Carte de visite'; detail = camp; }
  else if (src === 'flyer') { group = 'Flyer'; detail = camp; }
  else if (/facebook|instagram|meta|^fb$|^ig$/.test(src)) { group = paid ? 'Pub Meta' + (reseau ? ' (' + reseau + ')' : '') : reseau || 'Facebook / Instagram'; detail = content || camp; }
  else if (fbclid) { group = (reseau || 'Facebook / Instagram') + ' (clic, pub ou post)'; }
  else if (src) { group = 'Autre lien'; detail = [src, camp].filter(Boolean).join(' · '); }
  else if (/(^|\.)google\./.test(ref)) { group = 'Google (recherche)'; }
  else if (/(^|\.)bing\.|duckduckgo|(^|\.)search\.|ecosia|qwant/.test(ref)) { group = 'Moteur de recherche'; detail = ref; }
  else if (/facebook|instagram|fb\.com|fb\.me/.test(ref)) { group = reseau || 'Facebook / Instagram'; }
  else if (/(^|\.)tiktok\.com$/.test(ref)) { group = 'TikTok'; }
  else if (ref) { group = 'Autre site'; detail = ref; }
  // Ouvert dans l'application sans autre indice (bio, message) ; n'efface pas une origine plus précise déjà connue.
  else if (reseau && !(read() || {}).group) { group = reseau; }

  var now = Date.now(), cur = read();
  if (group) {
    save({ t: now, group: group, detail: detail, utm_source: src, utm_medium: med, utm_campaign: camp, utm_content: content, utm_term: term,
      gclid: gclid ? 'oui' : '', fbclid: fbclid ? 'oui' : '', ttclid: ttclid ? 'oui' : '', referrer: refUrl, landing: landing, first: cur ? cur.first : now });
  } else if (!cur && !/[?&]embed=1\b/.test(location.search)) {
    // Première visite sans origine connue : on note au moins la page d'arrivée.
    save({ t: now, group: '', detail: '', landing: landing, first: now });
  }

  function label(r) { return r && r.group ? r.group + (r.detail ? ' · ' + r.detail : '') : 'Direct ou inconnu'; }
  // Accord donné après l'arrivée : on garde l'origine déjà lue.
  if (window.kpConsent && !permis()) kpConsent.quand('origine', function () { if (mem) save(mem); });
  // Formulaire intégré sans accord : l'origine est celle de la page qui le contient.
  var page = null;
  try { if (parent !== window && /[?&]embed=1\b/.test(location.search) && parent.kpSourceData) page = parent; } catch (e) {}
  window.kpSource = function () { return page && !permis() ? page.kpSource() : label(read()); };
  // Détail complet envoyé avec la réservation.
  window.kpSourceData = function () {
    if (page && !permis()) return page.kpSourceData();
    var r = read() || {};
    return { label: label(r), utm_source: r.utm_source || '', utm_medium: r.utm_medium || '', utm_campaign: r.utm_campaign || '',
      utm_content: r.utm_content || '', utm_term: r.utm_term || '', gclid: r.gclid || '', fbclid: r.fbclid || '', ttclid: r.ttclid || '',
      referrer: r.referrer || '', landing: r.landing || '', seen: r.t ? new Date(r.t).toISOString() : '', first: r.first ? new Date(r.first).toISOString() : '' };
  };
})();
