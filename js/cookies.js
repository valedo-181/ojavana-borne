/* Cookies KioskPOS : rien n'est envoyé à Meta, Google ou TikTok tant que la personne n'a pas accepté.
   Doit être chargé avant source.js, meta-pixel.js, google-tag.js et tiktok-pixel.js. Styles : css/pied.css.
   Un nouveau service se déclare dans SERVICES et dans les textes des 4 langues (et sur la page Confidentialité). */
(function () {
  var KEY = 'kp_cookies', JOURS = 180, SERVICES = ['meta', 'google', 'tiktok', 'origine'];
  // Cookies que chaque service dépose sur notre domaine : effacés quand la personne retire son accord.
  var NOMS = { meta: /^_fb[pc]$/, google: /^_gcl_/, tiktok: /^(_ttp|_tt_enable_cookie|ttcsid.*|ttclid)$/ };
  var attente = {}, lance = {}, memoire = null;
  function lire() {
    try { var c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c && Array.isArray(c.ok)) return Date.now() - c.t < JOURS * 864e5 ? c : null; } catch (e) {}
    return memoire;
  }
  function ok(s) { var c = lire(); return !!c && c.ok.indexOf(s) > -1; }
  function appliquer() {
    SERVICES.forEach(function (s) { if (ok(s)) { lance[s] = 1; (attente[s] || []).splice(0).forEach(function (f) { f(); }); } });
  }
  function oublier(s) {
    if (!NOMS[s]) return;
    var h = location.hostname.split('.'), doms = [''];
    for (var i = 0; i < h.length - 1; i++) doms.push(';domain=.' + h.slice(i).join('.'));
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (NOMS[s].test(n)) doms.forEach(function (d) { document.cookie = n + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d; });
    });
  }
  function choisir(liste) {
    var avant = SERVICES.filter(function (s) { return lance[s]; });
    memoire = { t: Date.now(), ok: liste };
    try { localStorage.setItem(KEY, JSON.stringify(memoire)); } catch (e) {}
    SERVICES.forEach(function (s) { if (liste.indexOf(s) < 0) oublier(s); });
    if (liste.indexOf('origine') < 0) try { localStorage.removeItem('kp_source'); } catch (e) {}
    appliquer();
    // Accord retiré alors que le service tourne déjà : on recharge la page sans lui.
    return avant.some(function (s) { return liste.indexOf(s) < 0; });
  }
  window.kpConsent = {
    ok: ok,
    // Lance fn dès que le service est accepté (tout de suite si c'est déjà le cas).
    quand: function (s, fn) { if (ok(s)) { lance[s] = 1; fn(); } else (attente[s] = attente[s] || []).push(fn); },
    ouvrir: function () { if (ouvrir) ouvrir(true); }
  };
  var ouvrir = null, integre = /[?&]embed=1\b/.test(location.search) && parent !== window;
  // Le choix fait dans la page vaut aussitôt pour le formulaire intégré et les autres onglets.
  addEventListener('storage', function (e) { if (e.key === KEY) { appliquer(); if (ferme && lire()) ferme(); } });
  var ferme = null;

  var T = {
    fr: { invite: 'Cookies', titre: 'Un petit cookie avec votre visite ?', texte: 'Avec votre accord, Meta, Google et TikTok gardent des données de votre visite pour mesurer nos publicités et vous les remontrer. Rien ne part avant votre choix.', lien: 'Confidentialité', non: 'Tout refuser', oui: 'Tout accepter', choix: 'Choisir mes cookies',
      titre2: 'Composez votre commande', garder: 'Valider', detail: 'Données concernées : pages vues, clics sur « Réserver », rappel demandé, démo demandée ou réservée. Elles servent à mesurer nos publicités et à vous les remontrer, et peuvent être traitées aux États-Unis.', retour: 'Retour', fermer: 'Fermer',
      base: ['Le nécessaire', 'Toujours inclus. Votre choix de cookies, gardé 6 mois dans ce navigateur.'],
      meta: ['Meta', 'Nos publicités sur Facebook et Instagram.'],
      google: ['Google Ads', 'Nos annonces sur Google.'],
      tiktok: ['TikTok', 'Nos publicités sur TikTok.'],
      origine: ['Votre provenance', 'La publicité ou le site qui vous a amené, gardé 30 jours ici et joint à votre demande. Pour nous seulement.'] },
    es: { invite: 'Cookies', titre: '¿Una cookie con su visita?', texte: 'Con su permiso, Meta, Google y TikTok guardan datos de su visita para medir nuestra publicidad y volver a mostrársela. Nada se envía antes de que usted elija.', lien: 'Privacidad (en francés)', non: 'Rechazar todo', oui: 'Aceptar todo', choix: 'Elegir mis cookies',
      titre2: 'Prepare su pedido', garder: 'Confirmar', detail: 'Datos: páginas vistas, clics en «Reservar», llamada solicitada, demo solicitada o reservada. Sirven para medir nuestra publicidad y volver a mostrársela, y pueden tratarse en Estados Unidos.', retour: 'Volver', fermer: 'Cerrar',
      base: ['Lo necesario', 'Siempre incluido. Su elección de cookies, guardada 6 meses en este navegador.'],
      meta: ['Meta', 'Nuestra publicidad en Facebook e Instagram.'],
      google: ['Google Ads', 'Nuestros anuncios en Google.'],
      tiktok: ['TikTok', 'Nuestra publicidad en TikTok.'],
      origine: ['De dónde viene', 'El anuncio o el sitio que le ha traído, guardado aquí 30 días y unido a su solicitud. Solo para nosotros.'] },
    it: { invite: 'Cookies', titre: 'Un cookie con la vostra visita?', texte: 'Con il vostro consenso, Meta, Google e TikTok conservano dati della vostra visita per misurare le nostre pubblicità e mostrarvele di nuovo. Nulla parte prima della vostra scelta.', lien: 'Privacy (in francese)', non: 'Rifiuta tutto', oui: 'Accetta tutto', choix: 'Scegli i miei cookie',
      titre2: 'Componete il vostro ordine', garder: 'Conferma', detail: 'Dati: pagine viste, clic su «Prenota», richiamata richiesta, demo richiesta o prenotata. Servono a misurare le nostre pubblicità e a mostrarvele di nuovo, e possono essere trattati negli Stati Uniti.', retour: 'Indietro', fermer: 'Chiudi',
      base: ['Il necessario', 'Sempre incluso. La vostra scelta sui cookie, conservata 6 mesi in questo browser.'],
      meta: ['Meta', 'Le nostre pubblicità su Facebook e Instagram.'],
      google: ['Google Ads', 'I nostri annunci su Google.'],
      tiktok: ['TikTok', 'Le nostre pubblicità su TikTok.'],
      origine: ['La vostra provenienza', 'La pubblicità o il sito da cui arrivate, conservato qui 30 giorni e unito alla richiesta. Solo per noi.'] },
    tr: { invite: 'Çerezler', titre: 'Ziyaretinizin yanında bir çerez?', texte: 'İzin verirseniz Meta, Google ve TikTok, reklamlarımızı ölçmek ve size yeniden göstermek için ziyaretinizle ilgili verileri saklar. Siz seçmeden hiçbir şey gönderilmez.', lien: 'Gizlilik (Fransızca)', non: 'Tümünü reddet', oui: 'Tümünü kabul et', choix: 'Çerezlerimi seç',
      titre2: 'Siparişinizi oluşturun', garder: 'Onayla', detail: 'Veriler: görülen sayfalar, randevu düğmesine tıklamalar, istenen arama, istenen veya alınan demo. Reklamlarımızı ölçmek ve size yeniden göstermek için kullanılır, ABD\'de işlenebilir.', retour: 'Geri', fermer: 'Kapat',
      base: ['Gerekli olan', 'Her zaman dahil. Çerez tercihiniz bu tarayıcıda 6 ay saklanır.'],
      meta: ['Meta', 'Facebook ve Instagram reklamlarımız.'],
      google: ['Google Ads', 'Google reklamlarımız.'],
      tiktok: ['TikTok', 'TikTok reklamlarımız.'],
      origine: ['Nereden geldiğiniz', 'Sizi getiren reklam veya site; burada 30 gün saklanır ve talebinize eklenir. Yalnızca bizim için.'] }
  };
  // Le biscuit : une bouchée déjà prise, trois autres au survol ou quand on accepte.
  var num = 0;
  function biscuit() {
    var m = 'croc' + (++num);
    return '<svg class="biscuit" viewBox="0 0 64 64" aria-hidden="true"><mask id="' + m + '"><rect width="64" height="64" fill="#fff"/>' +
      '<circle class="croc" cx="54" cy="10" r="12"/><circle class="croc" cx="57" cy="28" r="12"/><circle class="croc" cx="36" cy="6" r="13"/><circle class="croc" cx="46" cy="44" r="14"/></mask>' +
      '<g mask="url(#' + m + ')"><circle class="bord" cx="32" cy="32" r="28"/><circle class="pate" cx="32" cy="32" r="24"/>' +
      '<circle class="pepite" cx="22" cy="22" r="4"/><circle class="pepite" cx="38" cy="26" r="3.5"/><circle class="pepite" cx="18" cy="38" r="3.5"/><circle class="pepite" cx="32" cy="40" r="4.5"/><circle class="pepite" cx="45" cy="42" r="3.5"/><circle class="pepite" cx="28" cy="51" r="3"/></g></svg>';
  }

  function installer() {
    document.querySelectorAll('[data-cookies]').forEach(function (b) {
      b.insertAdjacentHTML('afterbegin', biscuit());
      b.addEventListener('click', function () { ouvrir(true); });
    });
    var t = T[document.documentElement.lang] || T.fr, el = null, retourA = null, neuf = true;
    // Inutile à la création : l'écran est déjà en haut, et scrollTop forcerait un calcul de mise en page
    function enHaut() { if (!neuf) el.querySelector('.c-ecran').scrollTop = 0; }
    function creer() {
      el = document.createElement('div');
      el.className = 'borne-c plie range';
      el.setAttribute('role', 'region');
      el.setAttribute('aria-label', 'Cookies');
      var ligne = function (s) {
        return '<li' + (s === 'base' ? ' class="fixe"' : '') + '><label><span><b>' + t[s][0] + '</b>' + t[s][1] + '</span><input type="checkbox" role="switch" ' + (s === 'base' ? 'checked disabled' : 'value="' + s + '"') + '></label></li>';
      };
      el.innerHTML = '<div class="c-corps" id="kpcc"><div><div class="c-ecran"><div class="c-tete">' + biscuit() + '<h2 id="kpct" tabindex="-1"></h2></div>' +
        '<div data-v="1"><p>' + t.texte + ' <a href="/kioskpos/confidentialite" hreflang="fr">' + t.lien + '</a></p>' +
        '<div class="c-actes"><button type="button" data-a="non">' + t.non + '</button><button type="button" data-a="oui">' + t.oui + '</button><button type="button" class="doux" data-a="choix">' + t.choix + '</button></div></div>' +
        '<div data-v="2" hidden><p>' + t.detail + '</p><ul>' + ['base'].concat(SERVICES).map(ligne).join('') + '</ul>' +
        '<div class="c-actes"><button type="button" data-a="non">' + t.non + '</button><button type="button" data-a="garder">' + t.garder + '</button><button type="button" class="doux" data-a="retour"></button></div></div>' +
        '</div></div></div><button type="button" class="c-socle" data-a="plier" aria-controls="kpcc">' + biscuit() + '<span class="invite">' + t.invite + '</span><span class="marque">KioskPOS</span></button>';
      document.body.insertBefore(el, document.body.firstChild);
      el.addEventListener('click', function (e) {
        var b = e.target.closest('button'), a = b && b.getAttribute('data-a');
        if (!a) return;
        if (a === 'plier') return lire() ? fermer() : plier(!el.classList.contains('plie'));
        if (a === 'choix') return vue(2, true);
        if (a === 'retour') return lire() ? fermer() : vue(1, true);
        var liste = a === 'oui' ? SERVICES.slice() : a === 'non' ? [] : [].slice.call(el.querySelectorAll('input[value]:checked')).map(function (i) { return i.value; });
        var recharge = choisir(liste);
        if (liste.length) el.classList.add('miam');
        setTimeout(function () { fermer(); if (recharge) location.reload(); }, liste.length && !matchMedia('(prefers-reduced-motion:reduce)').matches ? 700 : 0);
      });
      el.addEventListener('keydown', function (e) { if (e.key !== 'Escape') return; if (lire()) fermer(); else { plier(true); el.querySelector('.c-socle').focus({ preventScroll: true }); } });
    }
    // Repliée, la borne ne montre que son socle. Rien n'est envoyé tant qu'aucun choix n'est fait.
    function plier(oui) {
      el.classList.toggle('plie', oui);
      el.querySelector('.c-socle').setAttribute('aria-expanded', String(!oui));
      if (!oui) enHaut(); else vue(1, false);
    }
    function vue(n, focus) {
      el.querySelector('#kpct').textContent = n === 1 ? t.titre : t.titre2;
      el.querySelectorAll('[data-v]').forEach(function (v) { v.hidden = v.getAttribute('data-v') !== String(n); });
      el.querySelector('[data-a="retour"]').textContent = lire() ? t.fermer : t.retour;
      el.querySelectorAll('input[value]').forEach(function (i) { i.checked = ok(i.value); });
      enHaut();
      if (focus) el.querySelector('#kpct').focus({ preventScroll: true });
    }
    function fermer() {
      el.classList.add('range'); el.classList.remove('miam');
      if (retourA) { retourA.focus({ preventScroll: true }); retourA = null; }
    }
    ferme = function () { if (el && !el.classList.contains('range')) fermer(); };
    ouvrir = function (demande) {
      if (!el) creer();
      if (demande) retourA = document.activeElement;
      plier(false);
      vue(demande ? 2 : 1, false);
      neuf = false;
      // Position de départ de l'animation : à l'arrivée sur la page, on attend la première image au lieu de forcer un calcul
      if (!demande) return requestAnimationFrame(function () { requestAnimationFrame(function () { if (!lire()) el.classList.remove('range'); }); });
      el.offsetHeight;
      el.classList.remove('range');
      setTimeout(function () { el.querySelector('#kpct').focus({ preventScroll: true }); }, 50);
    };
    if (!lire()) {
      ouvrir(false);
      // La borne repliée ne cache jamais un bouton de la page.
      var prevu = false, pousser = function () {
        prevu = false;
        if (!el.classList.contains('plie') || el.classList.contains('range')) return;
        var bas = innerHeight - parseFloat(getComputedStyle(el).bottom), haut = bas - el.offsetHeight, g = el.offsetLeft;
        var f = document.getElementById('bookFrame'), r = f && f.getBoundingClientRect();
        el.classList.toggle('discrete', !!r && innerWidth <= 980 && r.top < bas && r.bottom > haut);
        el.classList.toggle('monte', [].some.call(document.querySelectorAll('main .btn'), function (b) {
          var q = b.getBoundingClientRect();
          return q.width && q.right > g && q.top < bas + 8 && q.bottom > haut - 8;
        }));
      }, suivre = function () { if (!prevu) { prevu = true; requestAnimationFrame(pousser); } };
      addEventListener('scroll', suivre, { passive: true });
      addEventListener('resize', suivre);
      el.addEventListener('transitionend', suivre);
      suivre();
    }
  }
  // Grand nom du bas de page, écrans tactiles : il s'imprime quand il arrive à l'écran ou qu'on le touche, puis redevient blanc.
  function geant() {
    var g = document.querySelector('.geant'), fin;
    if (!g || !window.IntersectionObserver || !matchMedia('(hover:none)').matches || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    function imprimer() { clearTimeout(fin); g.classList.add('imprime'); fin = setTimeout(function () { g.classList.remove('imprime'); }, 3000); }
    new IntersectionObserver(function (e) { if (e[e.length - 1].isIntersecting) imprimer(); }, { threshold: .7 }).observe(g);
    g.addEventListener('click', imprimer);
  }
  if (integre) return;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', geant); else geant();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installer); else installer();
})();
