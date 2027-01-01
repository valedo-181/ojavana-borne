/* « Me faire rappeler » : icône de téléphone flottante et sa fenêtre (prénom, nom, téléphone ; établissement, jour et moment facultatifs).
   La même fenêtre s'ouvre avec « Rappelez-moi » dans la section démo (reserver.html, par window.kpRappel). Envoie à /api/rappelez-moi. Styles : css/rappel.css.
   Jours proposés : GET /api/rappelez-moi. Heures : à changer aussi dans api/rappelez-moi.js. */
(function () {
  if (!window.HTMLDialogElement) return;
  var T = {
    fr: { b: 'Me faire rappeler', p: 'Laissez votre numéro : on vous appelle. Gratuit, sans engagement.', prenom: 'Prénom', nom: 'Nom', etab: 'Nom de votre établissement', tel: 'Téléphone', q: 'Quand vous appeler ? (facultatif)',
      auj: 'Aujourd\'hui', dem: 'Demain', autre: 'Autre jour', choix: 'Choisir', eJour: 'Ce moment n\'est plus disponible. Choisissez-en un autre.',
      m: ['Matin', '9h–11h'], s: ['Entre les services', '14h30–17h30'], go: 'Rappelez-moi', n: '* Obligatoire. Votre nom et votre numéro servent uniquement à vous rappeler.', c: 'Confidentialité', x: 'Fermer', ePrenom: 'Indiquez votre prénom.', eNom: 'Indiquez votre nom.', eTel: 'Ce numéro semble incomplet. Vérifiez-le.',
      envoi: 'Envoi…', echec: 'Votre demande n\'est pas partie. Réessayez, ou écrivez-nous à info@kioskpos.ch.', ok: 'C\'est noté.', vite: 'Nous vous appelons dès que possible à ce numéro :', choisi: 'Nous vous appelons au moment choisi :' },
    es: { b: 'Quiero que me llamen', p: 'Deje su número y le llamamos. Gratis y sin compromiso.', prenom: 'Nombre', nom: 'Apellido', etab: 'Nombre de su establecimiento', tel: 'Teléfono', q: '¿Cuándo le llamamos? (opcional)',
      auj: 'Hoy', dem: 'Mañana', autre: 'Otro día', choix: 'Elegir', eJour: 'Ese momento ya no está disponible. Elija otro.',
      m: ['Por la mañana', '9–11 h'], s: ['Entre servicios', '14:30–17:30 h'], go: 'Llámenme', n: '* Obligatorio. Su nombre y su número solo se usan para llamarle.', c: 'Privacidad (en francés)', x: 'Cerrar', ePrenom: 'Indique su nombre.', eNom: 'Indique su apellido.', eTel: 'Este número parece incompleto. Revíselo.',
      envoi: 'Enviando…', echec: 'Su solicitud no se ha enviado. Inténtelo de nuevo o escríbanos a info@kioskpos.ch.', ok: 'Anotado.', vite: 'Le llamaremos lo antes posible a este número:', choisi: 'Le llamaremos en el horario elegido:' },
    it: { b: 'Farsi richiamare', p: 'Lasciate il vostro numero: vi chiamiamo. Gratis e senza impegno.', prenom: 'Nome', nom: 'Cognome', etab: 'Nome del vostro locale', tel: 'Telefono', q: 'Quando chiamarvi? (facoltativo)',
      auj: 'Oggi', dem: 'Domani', autre: 'Altro giorno', choix: 'Scegli', eJour: 'Questo momento non è più disponibile. Sceglietene un altro.',
      m: ['Mattina', '9–11'], s: ['Tra un servizio e l\'altro', '14.30–17.30'], go: 'Richiamatemi', n: '* Obbligatorio. Il vostro nome e il vostro numero servono solo a richiamarvi.', c: 'Privacy (in francese)', x: 'Chiudi', ePrenom: 'Indicate il vostro nome.', eNom: 'Indicate il vostro cognome.', eTel: 'Questo numero sembra incompleto. Controllatelo.',
      envoi: 'Invio…', echec: 'La vostra richiesta non è partita. Riprovate o scriveteci a info@kioskpos.ch.', ok: 'Ricevuto.', vite: 'Vi chiamiamo appena possibile a questo numero:', choisi: 'Vi chiamiamo nella fascia oraria scelta:' },
    tr: { b: 'Beni arayın', p: 'Numaranızı bırakın, sizi arayalım. Ücretsiz, hiçbir yükümlülük yok.', prenom: 'Ad', nom: 'Soyad', etab: 'İşletmenizin adı', tel: 'Telefon', q: 'Sizi ne zaman arayalım? (isteğe bağlı)',
      auj: 'Bugün', dem: 'Yarın', autre: 'Başka gün', choix: 'Seçin', eJour: 'Bu saat artık uygun değil. Başka bir saat seçin.',
      m: ['Sabah', '9.00–11.00'], s: ['Servisler arasında', '14.30–17.30'], go: 'Beni arayın', n: '* Zorunlu. Adınız ve numaranız yalnızca sizi aramak için kullanılır.', c: 'Gizlilik (Fransızca)', x: 'Kapat', ePrenom: 'Adınızı yazın.', eNom: 'Soyadınızı yazın.', eTel: 'Bu numara eksik görünüyor. Kontrol edin.',
      envoi: 'Gönderiliyor…', echec: 'Talebiniz gönderilemedi. Tekrar deneyin veya info@kioskpos.ch adresine yazın.', ok: 'Not aldık.', vite: 'Sizi en kısa sürede bu numaradan arayacağız:', choisi: 'Sizi seçtiğiniz saatlerde arayacağız:' }
  };
  var lg = document.documentElement.lang, t = T[lg] || T.fr, deja = {}, bouton = 'icone', retour = null,
    icone = !(document.currentScript && document.currentScript.dataset.icone === 'non');
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function suivi(nom, standard) {
    if (deja[nom]) return; deja[nom] = 1;
    if (standard) { if (window.kpGoogle) kpGoogle(nom); if (window.kpTikTok) kpTikTok(nom); }
    if (window.fbq) fbq(standard ? 'track' : 'trackCustom', nom, standard ? { content_name: 'rappel', source: bouton } : { source: bouton });
  }

  var b = document.createElement('button');
  b.type = 'button'; b.className = 'rp-b cache'; b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = '<span>' + t.b + '</span>' + svg('M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z');
  b.setAttribute('aria-label', t.b);
  if (icone) document.body.appendChild(b);

  /* ----- La fenêtre, créée au premier clic ----- */
  var f = null, quand = '', jour = '', jours = null, lu = 0, charger;
  function creer() {
    f = document.createElement('dialog');
    f.className = 'rp-f'; f.setAttribute('aria-labelledby', 'rp-h');
    var moment = function (v, x) { return '<button type="button" data-q="' + v + '" aria-pressed="false"><b>' + x[0] + '</b>' + x[1] + '</button>'; };
    var champ = function (n, nom, attr, ex) { return '<div><div class="c"><input id="rp-' + n + '" name="' + n + '" placeholder="' + (ex || ' ') + '" ' + attr + ' aria-describedby="rp-e-' + n + '"><label for="rp-' + n + '">' + nom + (/ required/.test(attr) ? '<span aria-hidden="true"> *</span>' : '') + '</label></div><span class="e" id="rp-e-' + n + '" aria-live="polite"></span></div>'; };
    f.innerHTML = '<h2 id="rp-h" tabindex="-1" autofocus>' + t.b + '</h2>' +
      '<form novalidate><p>' + t.p + '</p>' +
      '<div class="d">' + champ('prenom', t.prenom, 'autocomplete="given-name" autocapitalize="words" enterkeyhint="next" maxlength="40" required') +
      champ('nom', t.nom, 'autocomplete="family-name" autocapitalize="words" enterkeyhint="next" maxlength="40" required') + '</div>' +
      champ('phone', t.tel, 'type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="next" maxlength="20" required', '079 123 45 67') +
      champ('etablissement', t.etab, 'autocomplete="organization" autocapitalize="words" enterkeyhint="send" maxlength="80"') +
      '<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="q" id="rp-q">' + t.q + '</p><div class="j" role="group" aria-labelledby="rp-q"><i></i><i></i><i></i></div>' +
      '<div class="m" role="group" aria-labelledby="rp-q" hidden>' + moment('matin', t.m) + moment('entre-services', t.s) + '</div>' +
      '<span class="e" id="rp-er" role="alert"></span><button class="go">' + t.go + '</button>' +
      '<p class="n">' + t.n + ' <a href="/kioskpos/confidentialite" hreflang="fr">' + t.c + '</a></p></form>' +
      '<div class="fin" hidden><p></p><p class="t"></p><button type="button" class="go" data-x>' + t.x + '</button></div>' +
      '<button type="button" class="x" data-x aria-label="' + t.x + '">' + svg('M18 6 6 18M6 6l12 12') + '</button>';
    document.body.appendChild(f);
    var $ = function (s) { return f.querySelector(s); }, form = $('form'), E = form.elements;
    var regles = {
      prenom: [function (v) { return v.length >= 2; }, '#rp-e-prenom', t.ePrenom],
      nom: [function (v) { return v.length >= 2; }, '#rp-e-nom', t.eNom],
      phone: [function (v) { var n = v.replace(/\D/g, '').length; return /^[+0-9 ().\/-]+$/.test(v) && n >= 9 && n <= 15; }, '#rp-e-phone', t.eTel]
    };
    function verifier(k) {
      var r = regles[k], bon = r[0](E[k].value.trim());
      $(r[1]).textContent = bon ? '' : r[2];
      if (bon) E[k].removeAttribute('aria-invalid'); else E[k].setAttribute('aria-invalid', 'true');
      return bon;
    }
    form.addEventListener('input', function (e) { if (e.target.hasAttribute('aria-invalid')) { var r = regles[e.target.name]; if (r[0](e.target.value.trim())) verifier(e.target.name); } });
    // « Suivant » sur le clavier passe au champ suivant ; seul le dernier champ envoie
    [['prenom', 'nom'], ['nom', 'phone'], ['phone', 'etablissement']].forEach(function (x) {
      E[x[0]].addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (verifier(x[0])) E[x[1]].focus(); } });
    });
    /* Le jour d'abord, puis le moment. Deux jours en un clic (les prochains jours ouverts), les autres dans la liste du téléphone. */
    function ecrire(d, o) { o.timeZone = 'UTC'; var x = new Intl.DateTimeFormat(lg === 'fr' || lg === 'it' ? lg + '-CH' : lg, o).format(new Date(d + 'T00:00:00Z')); return lg === 'fr' ? x.replace(/(^| )1 /, '$11er ') : x; }
    function majuscule(x) { return x.charAt(0).toLocaleUpperCase(lg) + x.slice(1); }
    function complet(d) { return ecrire(d, { weekday: 'long', day: 'numeric', month: 'long' }); }
    function deux(d, auj) {
      var ecart = Math.round((new Date(d) - new Date(auj)) / 864e5), court = { day: 'numeric', month: 'short' };
      if (ecart < 2) court.weekday = 'short';
      return '<b>' + (ecart === 0 ? t.auj : ecart === 1 ? t.dem : majuscule(ecrire(d, { weekday: 'long' }))) + '</b>' + ecrire(d, court);
    }
    // Sans réponse du serveur : lundi à samedi, heure suisse ; le serveur refuse ensuite un jour férié.
    function secours() {
      var z = {}, l = [];
      new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Zurich', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach(function (p) { z[p.type] = p.value; });
      var auj = z.year + '-' + z.month + '-' + z.day, min = z.hour * 60 + +z.minute;
      for (var i = 0; i < 21; i++) {
        var x = new Date(auj + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + i);
        var m = i || min <= 630 ? ['matin', 'entre-services'] : min <= 1020 ? ['entre-services'] : [];
        if (x.getUTCDay() && m.length) l.push({ d: x.toISOString().slice(0, 10), m: m });
      }
      return { today: auj, jours: l };
    }
    function montrer() {
      var l = jours.jours, auj = jours.today, trouve = l.filter(function (x) { return x.d === jour; })[0];
      if (!trouve) jour = '';
      if (!trouve || trouve.m.indexOf(quand) < 0) quand = '';
      var loin = l.slice(2), autre = loin.indexOf(trouve) >= 0;
      $('.j').innerHTML = l.slice(0, 2).map(function (x) { return '<button type="button" data-j="' + x.d + '" aria-pressed="' + (x.d === jour) + '">' + deux(x.d, auj) + '</button>'; }).join('') +
        (loin.length ? '<label class="a' + (autre ? ' oui' : '') + '"><span aria-hidden="true">' + (autre ? deux(jour, auj) : '<b>' + t.autre + '</b>' + t.choix) + '</span><select aria-label="' + t.autre + '"><option value="">' + t.autre + '</option>' +
          loin.map(function (x) { return '<option value="' + x.d + '"' + (x.d === jour ? ' selected' : '') + '>' + majuscule(complet(x.d)) + '</option>'; }).join('') + '</select></label>' : '');
      $('.m').hidden = !jour;
      f.querySelectorAll('[data-q]').forEach(function (x) { x.hidden = !trouve || trouve.m.indexOf(x.dataset.q) < 0; x.setAttribute('aria-pressed', String(x.dataset.q === quand)); });
    }
    function choisir(d, cible) {
      jour = d; $('#rp-er').textContent = ''; montrer();
      var x = $(cible) || $('.j select'); if (x) x.focus({ preventScroll: true });
      if (jour) $('form .go').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    }
    charger = function (force) {
      if (!force && Date.now() - lu < 3e5) return;
      var fini = false, suite = function (r) { if (fini) return; fini = true; lu = Date.now(); jours = r && r.jours && r.jours.length ? r : secours(); montrer(); };
      setTimeout(suite, 3000);
      fetch('/api/rappelez-moi').then(function (r) { return r.ok ? r.json() : null; }).then(suite, function () { suite(); });
    };
    f.addEventListener('change', function (e) { if (e.target.tagName === 'SELECT') choisir(e.target.value, '.j select'); });
    // Clic à côté de la fenêtre, croix ou « Fermer »
    f.addEventListener('click', function (e) {
      var q = e.target.closest('[data-q]'), j = e.target.closest('[data-j]');
      if (q) { quand = quand === q.dataset.q ? '' : q.dataset.q; montrer(); return; }
      if (j) { choisir(jour === j.dataset.j ? '' : j.dataset.j, '[data-j="' + j.dataset.j + '"]'); return; }
      if (e.target.closest('.a')) return;
      var r = f.getBoundingClientRect();
      if (e.target.closest('[data-x]') || (e.target === f && e.detail && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))) f.close();
    });
    // Après un envoi, la fenêtre repart vide à la prochaine ouverture
    f.addEventListener('close', function () {
      if (!$('.fin').hidden) { form.reset(); jour = quand = ''; if (jours) montrer(); form.hidden = false; $('.fin').hidden = true; $('h2').textContent = t.b; }
      if (retour) retour.focus({ preventScroll: true });
      if (icone) placer();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var go = $('form .go'); if (go.disabled) return;
      var faux = ['prenom', 'nom', 'phone'].filter(function (k) { return !verifier(k); }); if (faux.length) { E[faux[0]].focus(); return; }
      var tel = E.phone.value.trim(), choix = [jour && complet(jour), quand && (quand === 'matin' ? t.m : t.s).join(', ')].filter(Boolean).join(', ');
      go.disabled = true; go.textContent = t.envoi; $('#rp-er').textContent = '';
      fetch('/api/rappelez-moi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prenom: E.prenom.value.trim(), nom: E.nom.value.trim(), etablissement: E.etablissement.value.trim(), phone: tel, jour: jour, quand: quand, website: E.website.value, lang: lg, bouton: bouton, page: location.pathname,
        source: window.kpSource ? kpSource() : '', origine: window.kpSourceData ? kpSourceData() : null }) })
        .then(function (r) {
          if (r.status === 422) return r.json().then(function (x) { throw x.fields && x.fields.jour ? 'jour' : 0; });
          if (!r.ok) throw new Error(r.status);
          suivi('Lead', true); suivi('RappelDemande');
          $('h2').textContent = t.ok; $('.fin p').textContent = choix ? t.choisi : t.vite; $('.fin .t').textContent = tel + (choix ? ' · ' + choix : '');
          form.hidden = true; $('.fin').hidden = false; $('h2').focus({ preventScroll: true });
        })
        .catch(function (x) { $('#rp-er').textContent = x === 'jour' ? t.eJour : t.echec; if (x === 'jour') { jour = quand = ''; charger(true); } suivi('ErreurRappel'); })
        .then(function () { go.disabled = false; go.textContent = t.go; });
    });
    // Le clavier du téléphone pousse la fenêtre vers le haut au lieu de la couvrir
    var v = window.visualViewport;
    if (v) { var clavier = function () { var k = Math.max(0, innerHeight - v.height - v.offsetTop), haut = k > 80 && v.scale === 1; f.style.bottom = haut ? k + 8 + 'px' : ''; f.style.maxHeight = haut ? v.height - 16 + 'px' : ''; }; v.addEventListener('resize', clavier); v.addEventListener('scroll', clavier); }
  }
  function ouvrir(d, e) {
    if (!f) creer();
    if (f.open) return;
    bouton = e === b ? 'icone' : 'formulaire'; retour = e;
    for (var k in d) { var i = f.querySelector('[name="' + k + '"]'); if (i && !i.value) i.value = d[k]; }
    f.classList.toggle('mi', e !== b);
    charger(); b.classList.add('vu'); f.showModal(); suivi('RappelVu');
  }
  window.kpRappel = ouvrir;
  b.addEventListener('click', function () { ouvrir({}, b); });
  if (!icone) return;

  /* ----- L'icône ne couvre jamais un bouton de la page, la barre « Réserver », le bandeau cookies ou le formulaire ----- */
  var bar = document.getElementById('bar'), cadre = document.getElementById('bookFrame'), prevu = false;
  function placer() {
    prevu = false;
    var borne = document.querySelector('.borne-c:not(.range)'), L = document.documentElement.clientWidth, s = getComputedStyle(b), droite = L - parseFloat(s.right), gauche = droite - 48, base = innerHeight - parseFloat(s.bottom), bas = base;
    var gene = [].slice.call(document.querySelectorAll('main .btn, .pans .z'));
    if (bar && bar.classList.contains('on')) gene.push(bar);
    if (borne) gene.push(borne);
    gene = gene.map(function (e) { return e.getBoundingClientRect(); }).filter(function (r) { return r.width && r.right > gauche - 8 && r.left < droite + 8; });
    for (var i = 0; i < 8; i++) {
      var r = gene.filter(function (q) { return q.top < bas + 8 && q.bottom > bas - 56; })[0];
      if (!r) break;
      bas = r.top - 8;
    }
    var c = cadre && cadre.getBoundingClientRect(), form = c && c.right > gauche && c.top < bas && c.bottom > bas - 48;
    b.style.translate = '0 ' + Math.round(bas - base) + 'px';
    b.classList.toggle('cache', !!form || bas < innerHeight * .25);
  }
  function suivre() { if (!prevu) { prevu = true; requestAnimationFrame(placer); } }
  addEventListener('scroll', suivre, { passive: true });
  addEventListener('resize', suivre);
  addEventListener('load', suivre);
  document.addEventListener('transitionend', function (e) { if (e.target === bar || (e.target.classList && e.target.classList.contains('borne-c'))) suivre(); });
  if (window.MutationObserver) {
    var o = new MutationObserver(suivre), vu = null, chercher = function () { var x = document.querySelector('.borne-c'); if (x && x !== vu) { vu = x; o.observe(x, { attributes: true, attributeFilter: ['class'] }); suivre(); } };
    if (bar) o.observe(bar, { attributes: true, attributeFilter: ['class'] });
    new MutationObserver(chercher).observe(document.body, { childList: true }); chercher();
  }
  suivre();
})();
