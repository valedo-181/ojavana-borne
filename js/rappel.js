/* « Me faire rappeler » : icône de téléphone flottante et sa fenêtre (appel ou WhatsApp, nom, téléphone, moment facultatif).
   Envoie à /api/rappelez-moi, comme l'option du formulaire de démo (reserver.html). Styles : css/rappel.css.
   Heures : à changer aussi dans reserver.html et api/rappelez-moi.js. */
(function () {
  if (!window.HTMLDialogElement) return;
  var T = {
    fr: { b: 'Me faire rappeler', p: 'Gratuit, sans engagement. Comment préférez-vous être contacté ?', nom: 'Prénom et nom', tel: 'Votre numéro de téléphone', q: 'Quand vous joindre ? (facultatif)',
      m: ['Matin', '9h–11h'], s: ['Entre les services', '14h30–17h30'], go: 'Rappelez-moi', n: 'Uniquement pour vous recontacter.', c: 'Confidentialité', x: 'Fermer', eNom: 'Indiquez votre nom.', eTel: 'Ce numéro semble incomplet. Vérifiez-le.',
      envoi: 'Envoi…', echec: 'Votre demande n\'est pas partie. Réessayez, ou écrivez-nous à info@kioskpos.ch.', ok: 'C\'est noté.', vite: 'Nous vous appelons dès que possible à ce numéro :', choisi: 'Nous vous appelons au moment choisi :', ap: 'Appel', goW: 'Écrivez-moi', viteW: 'Nous vous écrivons sur WhatsApp dès que possible à ce numéro :', choisiW: 'Nous vous écrivons sur WhatsApp au moment choisi :' },
    es: { b: 'Quiero que me llamen', p: 'Gratis y sin compromiso. ¿Cómo prefiere que le contactemos?', nom: 'Nombre y apellido', tel: 'Su número de teléfono', q: '¿Cuándo le contactamos? (opcional)',
      m: ['Mañana', '9–11 h'], s: ['Entre servicios', '14:30–17:30 h'], go: 'Llámenme', n: 'Solo para contactarle.', c: 'Privacidad (en francés)', x: 'Cerrar', eNom: 'Indique su nombre.', eTel: 'Este número parece incompleto. Revíselo.',
      envoi: 'Enviando…', echec: 'Su solicitud no se ha enviado. Inténtelo de nuevo o escríbanos a info@kioskpos.ch.', ok: 'Anotado.', vite: 'Le llamaremos lo antes posible a este número:', choisi: 'Le llamaremos en el horario elegido:', ap: 'Llamada', goW: 'Escríbanme', viteW: 'Le escribiremos por WhatsApp lo antes posible a este número:', choisiW: 'Le escribiremos por WhatsApp en el horario elegido:' },
    it: { b: 'Farsi richiamare', p: 'Gratis e senza impegno. Come preferite essere contattati?', nom: 'Nome e cognome', tel: 'Il vostro numero di telefono', q: 'Quando contattarvi? (facoltativo)',
      m: ['Mattina', '9–11'], s: ['Tra un servizio e l\'altro', '14.30–17.30'], go: 'Richiamatemi', n: 'Solo per ricontattarvi.', c: 'Privacy (in francese)', x: 'Chiudi', eNom: 'Indicate il vostro nome.', eTel: 'Questo numero sembra incompleto. Controllatelo.',
      envoi: 'Invio…', echec: 'La vostra richiesta non è partita. Riprovate o scriveteci a info@kioskpos.ch.', ok: 'Ricevuto.', vite: 'Vi chiamiamo appena possibile a questo numero:', choisi: 'Vi chiamiamo nella fascia oraria scelta:', ap: 'Chiamata', goW: 'Scrivetemi', viteW: 'Vi scriviamo su WhatsApp appena possibile a questo numero:', choisiW: 'Vi scriviamo su WhatsApp nella fascia oraria scelta:' },
    tr: { b: 'Beni arayın', p: 'Ücretsiz, hiçbir yükümlülük yok. Size nasıl ulaşalım?', nom: 'Ad ve soyad', tel: 'Telefon numaranız', q: 'Size ne zaman ulaşalım? (isteğe bağlı)',
      m: ['Sabah', '9.00–11.00'], s: ['Servisler arasında', '14.30–17.30'], go: 'Beni arayın', n: 'Yalnızca size ulaşmak için.', c: 'Gizlilik (Fransızca)', x: 'Kapat', eNom: 'Adınızı yazın.', eTel: 'Bu numara eksik görünüyor. Kontrol edin.',
      envoi: 'Gönderiliyor…', echec: 'Talebiniz gönderilemedi. Tekrar deneyin veya info@kioskpos.ch adresine yazın.', ok: 'Not aldık.', vite: 'Sizi en kısa sürede bu numaradan arayacağız:', choisi: 'Sizi seçtiğiniz saatlerde arayacağız:', ap: 'Telefon', goW: 'Bana yazın', viteW: 'En kısa sürede bu numaraya WhatsApp\'tan yazacağız:', choisiW: 'Seçtiğiniz saatlerde WhatsApp\'tan yazacağız:' }
  };
  var lg = document.documentElement.lang, t = T[lg] || T.fr, deja = {};
  function svg(d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>'; }
  function suivi(nom, standard) {
    if (deja[nom]) return; deja[nom] = 1;
    if (standard) { if (window.kpGoogle) kpGoogle(nom); if (window.kpTikTok) kpTikTok(nom); }
    if (window.fbq) fbq(standard ? 'track' : 'trackCustom', nom, standard ? { content_name: 'rappel', source: 'icone' } : { source: 'icone' });
  }

  var b = document.createElement('button');
  b.type = 'button'; b.className = 'rp-b cache'; b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = '<span>' + t.b + '</span>' + svg('M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z');
  b.setAttribute('aria-label', t.b);
  document.body.appendChild(b);

  /* ----- La fenêtre, créée au premier clic ----- */
  var f = null, quand = '', wa = false;
  function creer() {
    f = document.createElement('dialog');
    f.className = 'rp-f'; f.setAttribute('aria-labelledby', 'rp-h');
    var moment = function (v, x) { return '<button type="button" data-q="' + v + '" aria-pressed="false"><b>' + x[0] + '</b>' + x[1] + '</button>'; };
    f.innerHTML = '<h2 id="rp-h" tabindex="-1" autofocus>' + t.b + '</h2>' +
      '<form novalidate><p id="rp-p">' + t.p + '</p>' +
      '<div class="v" role="group" aria-labelledby="rp-p"><button type="button" data-v="" aria-pressed="true">' + t.ap + '</button><button type="button" data-v="1" aria-pressed="false">WhatsApp</button></div>' +
      '<label for="rp-n">' + t.nom + '</label><input id="rp-n" name="nom" autocomplete="name" autocapitalize="words" enterkeyhint="next" maxlength="80" required aria-describedby="rp-en"><span class="e" id="rp-en" aria-live="polite"></span>' +
      '<label for="rp-t">' + t.tel + '</label><input id="rp-t" name="phone" type="tel" inputmode="tel" autocomplete="tel" enterkeyhint="send" maxlength="20" placeholder="079 123 45 67" required aria-describedby="rp-et"><span class="e" id="rp-et" aria-live="polite"></span>' +
      '<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<p class="q" id="rp-q">' + t.q + '</p><div class="m" role="group" aria-labelledby="rp-q">' + moment('matin', t.m) + moment('entre-services', t.s) + '</div>' +
      '<span class="e" id="rp-er" role="alert"></span><button class="go">' + t.go + '</button>' +
      '<p class="n">' + t.n + ' <a href="/kioskpos/confidentialite" hreflang="fr">' + t.c + '</a></p></form>' +
      '<div class="fin" hidden><p></p><p class="t"></p><button type="button" class="go" data-x>' + t.x + '</button></div>' +
      '<button type="button" class="x" data-x aria-label="' + t.x + '">' + svg('M18 6 6 18M6 6l12 12') + '</button>';
    document.body.appendChild(f);
    var $ = function (s) { return f.querySelector(s); }, form = $('form'), E = form.elements;
    var regles = {
      nom: [function (v) { return v.length >= 2; }, '#rp-en', t.eNom],
      phone: [function (v) { var n = v.replace(/\D/g, '').length; return /^[+0-9 ().\/-]+$/.test(v) && n >= 9 && n <= 15; }, '#rp-et', t.eTel]
    };
    function verifier(k) {
      var r = regles[k], bon = r[0](E[k].value.trim());
      $(r[1]).textContent = bon ? '' : r[2];
      if (bon) E[k].removeAttribute('aria-invalid'); else E[k].setAttribute('aria-invalid', 'true');
      return bon;
    }
    form.addEventListener('input', function (e) { if (e.target.hasAttribute('aria-invalid')) { var r = regles[e.target.name]; if (r[0](e.target.value.trim())) verifier(e.target.name); } });
    E.nom.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (verifier('nom')) E.phone.focus(); } });
    function moyen(x) { wa = x; f.querySelectorAll('[data-v]').forEach(function (e) { e.setAttribute('aria-pressed', String(!!e.dataset.v === wa)); }); $('form .go').textContent = wa ? t.goW : t.go; }
    // Clic à côté de la fenêtre, croix ou « Fermer »
    f.addEventListener('click', function (e) {
      var q = e.target.closest('[data-q]');
      if (q) { quand = quand === q.dataset.q ? '' : q.dataset.q; f.querySelectorAll('[data-q]').forEach(function (x) { x.setAttribute('aria-pressed', String(x.dataset.q === quand)); }); return; }
      var m = e.target.closest('[data-v]'); if (m) { moyen(!!m.dataset.v); return; }
      var r = f.getBoundingClientRect();
      if (e.target.closest('[data-x]') || (e.target === f && e.detail && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom))) f.close();
    });
    // Après un envoi, la fenêtre repart vide à la prochaine ouverture
    f.addEventListener('close', function () {
      if (!$('.fin').hidden) { form.reset(); moyen(false); if (quand) $('[data-q="' + quand + '"]').click(); form.hidden = false; $('.fin').hidden = true; $('h2').textContent = t.b; }
      b.focus({ preventScroll: true }); placer();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var go = $('form .go'); if (go.disabled) return;
      var a = verifier('nom'), c = verifier('phone'); if (!a || !c) { E[a ? 'phone' : 'nom'].focus(); return; }
      var tel = E.phone.value.trim(), choix = quand && (quand === 'matin' ? t.m : t.s), par = wa;
      go.disabled = true; go.textContent = t.envoi; $('#rp-er').textContent = '';
      fetch('/api/rappelez-moi', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nom: E.nom.value.trim(), phone: tel, quand: quand, moyen: wa ? 'whatsapp' : 'appel', website: E.website.value, lang: lg, page: location.pathname,
        source: window.kpSource ? kpSource() : '', origine: window.kpSourceData ? kpSourceData() : null }) })
        .then(function (r) {
          if (!r.ok) throw new Error(r.status);
          suivi('Lead', true); suivi('RappelDemande');
          $('h2').textContent = t.ok; $('.fin p').textContent = choix ? (par ? t.choisiW : t.choisi) : (par ? t.viteW : t.vite); $('.fin .t').textContent = tel + (choix ? ' · ' + choix.join(', ') : '');
          form.hidden = true; $('.fin').hidden = false; $('h2').focus({ preventScroll: true });
        })
        .catch(function () { $('#rp-er').textContent = t.echec; suivi('ErreurRappel'); })
        .then(function () { go.disabled = false; go.textContent = wa ? t.goW : t.go; });
    });
    // Le clavier du téléphone pousse la fenêtre vers le haut au lieu de la couvrir
    var v = window.visualViewport;
    if (v) { var clavier = function () { var k = Math.max(0, innerHeight - v.height - v.offsetTop), haut = k > 80 && v.scale === 1; f.style.bottom = haut ? k + 8 + 'px' : ''; f.style.maxHeight = haut ? v.height - 16 + 'px' : ''; }; v.addEventListener('resize', clavier); v.addEventListener('scroll', clavier); }
  }
  b.addEventListener('click', function () { if (!f) creer(); f.showModal(); suivi('RappelVu'); });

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
