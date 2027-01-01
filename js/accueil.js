/* Accueil : ouverture à défilement, film, questions, calculateur, clients, réservation, menu ticket. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); }, $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  // Une seule mise à jour par image affichée, pour tout ce qui suit le défilement
  var suivis = [], attente = false;
  function suivre(f) { suivis.push(f); f(); }
  function maj() { attente = false; suivis.forEach(function (f) { f(); }); }
  function demander() { if (!attente) { attente = true; requestAnimationFrame(maj); } }
  addEventListener('scroll', demander, { passive: true });
  addEventListener('resize', demander);

  /* ----- Offre Nouvelle Année : disparaît le 1er février 2027 à minuit, heure suisse ----- */
  if (Date.now() >= Date.UTC(2027, 0, 31, 23)) { var promo = $('#promo'); if (promo) promo.remove(); }

  /* ----- Ouverture : le mot, l'écran du client et les couleurs changent ensemble ----- */
  var ouv = $('#top'), nav = $('.nav'), epingle = function () { return false; };
  (function () {
    var F = [
      { img: 'curtis', chez: 'Curtis, Courtelary', c: ['#f6ecde', '#e0b77a', '#ecd9bd', '#e3c9a4', '#8a5426', '#33241a'] },
      { img: 'bigboss', chez: 'Big Boss Snack Bar, La Neuveville', c: ['#fdf3d3', '#f4c02f', '#f9e3a0', '#f6d774', '#7a5600', '#211d14'] },
      { img: 'pizzafun', chez: "Pizza'Fun, Neuchâtel", c: ['#edf1e6', '#a3bb87', '#dbe4ce', '#c9d7b6', '#4c6a33', '#27331d'] },
      { img: 'gigatacos', chez: 'Giga Tacos, Lausanne', c: ['#f9e6e2', '#d9403f', '#f2cdc6', '#ecb8af', '#a51f27', '#43090f'] }
    ];
    var N = ['--c1', '--mot', '--c2', '--c3', '--fort', '--fonce'];
    var src = function (f) { return '/img/ecran-' + f.img + '.webp'; };
    var kio = $('.kio', ouv), sol = $('.sol2', ouv), dessous = $('.dessous', ouv), dessus = $('.dessus', ouv);
    var mots = $$('.mot svg', ouv), pts = $$('.pts2 button', ouv), chez = $('#chez');
    var i = 0, auto = !calme, minuterie, base = 0, cran = 0;
    // Les écrans suivants sont chargés après la page
    function charger() { F.forEach(function (f) { new Image().src = src(f); }); }
    if (document.readyState === 'complete') charger(); else addEventListener('load', charger);
    // Chaque mot remplit exactement toute la largeur
    function poser() {
      var c = document.createElement('canvas').getContext('2d');
      c.font = '100px Anton';
      mots.forEach(function (s) {
        var m = c.measureText(s.textContent.trim()), g = m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent;
        s.setAttribute('viewBox', [-g, -h, g + m.actualBoundingBoxRight, h + m.actualBoundingBoxDescent].join(' '));
      });
      $('.mot', ouv).classList.add('pret');
    }
    if (document.fonts && document.fonts.load) document.fonts.load('100px Anton', mots.map(function (s) { return s.textContent; }).join('')).then(poser, poser); else poser();
    function montrer(n, clic) {
      if (clic) { auto = false; ouv.classList.add('fige'); base = (n - cran + F.length) % F.length; }
      if (n === i) return;
      var v = i, f = F[n]; i = n;
      N.forEach(function (k, j) { document.documentElement.style.setProperty(k, f.c[j]); });
      mots.forEach(function (s, j) { s.setAttribute('class', j === n ? '' : j === v ? 'av' : 'ap'); });
      pts.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === n)); });
      chez.textContent = f.chez;
      dessous.src = src(F[v]); dessus.src = src(f);
      if (!calme && dessus.animate) dessus.animate([{ clipPath: 'inset(25.5% 0 74.5% 0)' }, { clipPath: 'inset(0 0 74.5% 0)' }], { duration: 800, easing: 'cubic-bezier(.7,0,.2,1)' }).onfinish = function () { dessous.src = src(F[i]); };
      armer();
    }
    function armer() {
      clearTimeout(minuterie);
      if (auto) minuterie = setTimeout(function () { if (scrollY < innerHeight * .5 && !document.hidden) montrer((i + 1) % F.length); else armer(); }, 5000);
    }
    pts.forEach(function (b, j) { b.addEventListener('click', function () { montrer(j, true); }); });
    armer();
    // La borne voyage d'un panneau à l'autre
    var L = function (a, b, t) { return a + (b - a) * t; }, p2 = $('.p2', ouv), p3 = $('.p3', ouv), liste = $('ul', p3), p1 = $('.p1', ouv), retenue = defiler();
    suivre(function () {
      var h = innerHeight, w = document.documentElement.clientWidth, t = Math.max(0, Math.min(2, (scrollY - retenue()) / p1.offsetHeight));
      if (scrollY > ouv.offsetHeight) return;
      var C = w <= 860 ? [[0, 0, 1, 5], [w * .27, h * .05, 1, -5], [0, liste.offsetTop + liste.offsetHeight + 18 - kio.offsetTop + .18 * kio.offsetHeight, 1.4, 0]]
        : [[w * -.012, 0, 1, 5], [w * .095, h * .02, 1.04, -5], [w * .01, h * .45, 1.66, 0]];
      var k = Math.min(1, t | 0), a = C[k], b = C[k + 1], e = t - k; e = e * e * (3 - 2 * e);
      kio.style.transform = 'translate3d(' + L(a[0], b[0], e) + 'px,' + L(a[1], b[1], e) + 'px,0) scale(' + L(a[2], b[2], e) + ') rotate(' + (calme ? 0 : L(a[3], b[3], e)) + 'deg)';
      sol.style.transform = 'translateX(' + L(a[0], b[0], e) + 'px)';
      sol.style.opacity = t > 1 ? .48 * (1 - e) : '';
    });

    // Le premier panneau reste en place tant que les quatre cuisines ne sont pas passées : un geste, une cuisine.
    // Renvoie de combien de pixels le panneau est retenu. Mouvement réduit : pas de retenue, les traits de droite suffisent.
    function defiler() {
      if (calme) return function () { return 0; };
      var piste = document.createElement('div'), reperes = [], n = F.length - 1;
      piste.className = 'p1-piste';
      p1.parentNode.insertBefore(piste, p1); piste.appendChild(p1);
      // Au doigt, le navigateur s'arrête sur chaque repère (scroll-snap, css/accueil.css)
      F.forEach(function (_, j) { var r = document.createElement('i'); r.style.setProperty('--n', j); reperes.push(piste.appendChild(r)); });
      var lieu = function (j) { return Math.round(reperes[j].getBoundingClientRect().top + scrollY); };
      var pas = function () { return reperes[2].offsetTop - reperes[1].offsetTop; };
      var aller = function (j) { scrollTo({ top: lieu(j), behavior: 'instant' }); };
      var ici = function () { var p = pas(); return p ? Math.max(0, Math.min(n, 1 + Math.round((scrollY - lieu(1)) / p))) : 0; };
      var retenu = function () { return Math.round(p1.getBoundingClientRect().top - piste.getBoundingClientRect().top); };
      epingle = function () { return piste.offsetHeight > p1.offsetHeight && scrollY <= lieu(n) + 4; };
      var cible = null, doigt = null, repos;
      suivre(function () {
        if (!epingle()) cible = null;
        var c = cible === null ? ici() : cible;
        if (c === cran) return;
        // La première cuisine du parcours est celle affichée quand on commence à défiler : on les voit toutes
        if (auto) { auto = false; clearTimeout(minuterie); base = i; ouv.classList.add('fige'); }
        cran = c; montrer((base + c) % F.length);
      });
      /* Au doigt : dès que le geste est net, la cuisine suivante s'affiche, même si le geste est petit */
      addEventListener('touchstart', function (e) {
        doigt = e.touches.length === 1 && epingle() && ouv.contains(e.target) ? { x: e.touches[0].clientX, y: e.touches[0].clientY, c: cran } : null;
      }, { passive: true });
      addEventListener('touchmove', function (e) {
        if (!doigt) return;
        var dy = doigt.y - e.touches[0].clientY, c = doigt.c + (dy > 0 ? 1 : -1);
        if (Math.abs(dy) < 24 || Math.abs(dy) < Math.abs(doigt.x - e.touches[0].clientX) || c < 0 || c > n || !epingle()) return;
        cible = c; demander();
      }, { passive: true });
      function lever(e) { if (!e.touches.length) { doigt = null; poserApres(); } }
      addEventListener('touchend', lever, { passive: true });
      addEventListener('touchcancel', lever, { passive: true });
      // Page immobile : on cale la position sur la cuisine affichée (invisible, le panneau est retenu).
      // Sur la dernière, on lâche l'aimant (scroll-snap) : le moindre geste fait descendre la page.
      function poserApres() {
        clearTimeout(repos);
        repos = setTimeout(function () {
          if (doigt) return;
          if (cible !== null) { if (epingle() && ici() !== cible) aller(cible); cible = null; }
          document.documentElement.classList.toggle('passe', scrollY >= lieu(n) - 2);
        }, 120);
      }
      suivre(poserApres);
      // Un cran vers le bas ou le haut. Faux : le navigateur défile normalement.
      function avancer(sens) {
        var c = ici();
        if (!epingle() || (sens > 0 ? c === n : c === 0)) return false;
        aller(c + sens); return true;
      }

      /* Molette et pavé tactile : l'élan d'un même geste ne compte qu'une fois */
      var dernier = 0, verrou = 0, libre = true, dehors = false, force = [];
      addEventListener('wheel', function (e) {
        if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
        var t = e.timeStamp, d = Math.abs(e.deltaY) * (e.deltaMode ? 33 : 1), sens = e.deltaY > 0 ? 1 : -1;
        var neuf = t - dernier > 160;
        dernier = t;
        if (neuf) { force = []; libre = dehors = !epingle(); verrou = 0; }
        // Molette tournée sans pause (force égale) ou nouvel élan (force qui remonte) : nouveau geste
        var der = force.slice(-3), relance = der.length === 3 && (d >= 50 && der.every(function (x) { return x === d; }) || d > 12 && d > 1.4 * Math.max.apply(null, der));
        force.push(d); if (force.length > 3) force.shift();
        if (!epingle() || !ouv.contains(e.target)) return;
        if (libre) {
          // On remonte depuis le bas de la page : arrêt sur la dernière cuisine
          if (dehors && sens < 0) { e.preventDefault(); aller(n); libre = dehors = false; verrou = t + 700; }
          return;
        }
        if (t < verrou || !(neuf || relance)) { e.preventDefault(); return; }
        if (avancer(sens)) { e.preventDefault(); verrou = t + 700; } else libre = true;
      }, { passive: false });

      /* Clavier : flèches, Page suivante / précédente et espace avancent d'une cuisine ; Fin et Début restent libres */
      addEventListener('keydown', function (e) {
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || nav.contains(e.target) || $('dialog[open]')) return;
        var sens = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1, ' ': e.shiftKey ? -1 : 1 }[e.key];
        if (!sens || e.key === ' ' && e.target.closest('a,button,summary') || e.target.closest('input,select,textarea')) return;
        if (avancer(sens)) e.preventDefault();
      });
      return retenu;
    }
  })();

  /* ----- Métiers : bandeau qui défile seul, s'arrête au survol, se tire au doigt ou à la souris ----- */
  (function () {
    var vue = $('.m-vue'), piste = vue && $('.m-piste', vue), pause = $('.m-pause');
    if (!vue || calme || !piste.animate || !window.ResizeObserver) return;
    var un = $('ul', piste), VITESSE = 60, large = 0, anim = null, rythme = 1, boucle = 0, avant = 0;
    var arret = false, survol = false, clavier = false, tire = null, glisse = false;
    vue.classList.add('anime'); pause.hidden = false;
    function cible() { return arret || survol || clavier || tire ? 0 : 1; }
    // Les copies ne servent qu'à l'œil et à la souris : ignorées au clavier et par les lecteurs d'écran
    function copier(n) {
      while (piste.children.length < n) {
        var c = un.cloneNode(true); c.setAttribute('aria-hidden', 'true');
        $$('a', c).forEach(function (a) { a.tabIndex = -1; });
        piste.appendChild(c);
      }
    }
    function mesurer() {
      var l = un.getBoundingClientRect().width;
      if (!l) return;
      copier(Math.ceil(innerWidth / l) + 1);
      if (l === large) return;
      var tour = anim ? anim.currentTime / (large / VITESSE * 1000) % 1 : 0;
      if (anim) anim.cancel();
      large = l;
      anim = piste.animate([{ transform: 'translate3d(0,0,0)' }, { transform: 'translate3d(' + -l + 'px,0,0)' }], { duration: l / VITESSE * 1000, iterations: Infinity });
      // Départ loin de zéro : on peut tirer le bandeau dans les deux sens
      anim.currentTime = (1000 + tour) * l / VITESSE * 1000;
      anim.playbackRate = rythme;
    }
    new ResizeObserver(mesurer).observe(un);
    addEventListener('resize', mesurer);
    mesurer();
    // Ralentit et repart en douceur au lieu de s'arrêter net
    function regler() { if (!boucle) { avant = performance.now(); boucle = requestAnimationFrame(pas); } }
    function pas(t) {
      var c = cible(), dt = Math.min(50, Math.max(0, t - avant)); avant = t;
      rythme = c + (rythme - c) * Math.exp(-dt / 220);
      if (Math.abs(rythme - c) < .01) rythme = c;
      anim.playbackRate = rythme;
      boucle = rythme === c ? 0 : requestAnimationFrame(pas);
    }
    function figer() { rythme = 0; anim.playbackRate = 0; }
    function decaler(px) { anim.currentTime -= px / VITESSE * 1000; }
    pause.addEventListener('click', function () { arret = !arret; pause.setAttribute('aria-pressed', String(arret)); regler(); });
    vue.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { survol = true; regler(); } });
    vue.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { survol = false; regler(); } });
    // Au clavier : le bandeau s'arrête et amène le métier choisi au bord gauche
    vue.addEventListener('focusin', function (e) {
      if (!e.target.matches(':focus-visible')) return;
      clavier = true; figer();
      var place = e.target.getBoundingClientRect().left - un.getBoundingClientRect().left - pause.parentNode.getBoundingClientRect().left;
      anim.currentTime = (1000 + Math.max(0, place) / large) * large / VITESSE * 1000;
    });
    vue.addEventListener('focusout', function () { clavier = false; regler(); });
    vue.addEventListener('dragstart', function (e) { e.preventDefault(); });
    vue.addEventListener('pointerdown', function (e) {
      if (e.button || tire) return;
      glisse = false; tire = { id: e.pointerId, x0: e.clientX, x: e.clientX, t: e.timeStamp, v: 0 };
      figer();
    });
    addEventListener('pointermove', function (e) {
      if (!tire || e.pointerId !== tire.id) return;
      if (!glisse && Math.abs(e.clientX - tire.x0) > 6) { glisse = true; vue.classList.add('tire'); }
      if (!glisse) return;
      var d = e.clientX - tire.x, dt = Math.max(1, e.timeStamp - tire.t);
      decaler(d); tire.v = .7 * (d / dt * 1000) + .3 * tire.v; tire.x = e.clientX; tire.t = e.timeStamp;
    });
    function lacher(e) {
      if (!tire || e.pointerId !== tire.id) return;
      // L'élan du geste se prolonge, puis le défilement normal reprend
      if (glisse && e.timeStamp - tire.t < 80) rythme = Math.max(-40, Math.min(40, -tire.v / VITESSE));
      tire = null; vue.classList.remove('tire'); regler();
    }
    addEventListener('pointerup', lacher);
    addEventListener('pointercancel', lacher);
    vue.addEventListener('click', function (e) { if (glisse) { e.preventDefault(); glisse = false; } }, true);
  })();

  /* ----- Film ----- */
  (function () {
    var d = $('#film'), v = $('video', d);
    $('#open-film').addEventListener('click', function () { if (!v.poster) v.poster = v.dataset.poster; d.showModal(); v.play().catch(function () {}); });
    $('#close-film').addEventListener('click', function () { d.close(); });
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
    d.addEventListener('close', function () { v.pause(); });
  })();

  /* ----- Questions : une seule ouverte à la fois ----- */
  $$('.faq details').forEach(function (x, _, tous) { x.addEventListener('toggle', function () { if (x.open) tous.forEach(function (y) { if (y !== x) y.open = false; }); }); });

  /* ----- Calculateur ----- */
  (function () {
    var f = $('#roi');
    function chf(n) { return 'CHF ' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "'") + '.–'; }
    function calc() {
      var g = function (k) { return Number(f.elements[k].value); };
      $$('input', f).forEach(function (i) {
        $('output[data-for="' + i.name + '"]', f).textContent = i.value + i.dataset.unit;
        i.style.setProperty('--p', ((i.value - i.min) / (i.max - i.min) * 100) + '%');
      });
      var a = g('extra') * g('ticket') * g('days'), b = g('orders') * g('pct') / 100 * g('supp') * g('days');
      $('#r-month').textContent = chf(a + b);
      $('#r-year').textContent = chf((a + b) * 12);
      $('#r-orders').textContent = chf(a);
      $('#r-extras').textContent = chf(b);
    }
    f.addEventListener('input', calc); calc();
  })();

  /* ----- Clients : flèches et villes ----- */
  (function () {
    var gal = $('#gallery'), villes = $$('.villes button'), doux = calme ? 'auto' : 'smooth';
    $$('.gal-nav button').forEach(function (b) { b.addEventListener('click', function () { gal.scrollBy({ left: ($('figure', gal).getBoundingClientRect().width + parseFloat(getComputedStyle(gal).columnGap)) * Number(b.dataset.dir), behavior: doux }); }); });
    villes.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = btn.dataset.ville, premier = null;
        villes.forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        gal.classList.toggle('tri', !!v);
        $$('figure', gal).forEach(function (f) { var on = f.dataset.ville === v; f.classList.toggle('on', on); if (on && !premier) premier = f; });
        gal.scrollTo({ left: premier ? premier.offsetLeft - $('figure', gal).offsetLeft : 0, behavior: doux });
      });
    });
  })();

  /* ----- Réservation intégrée : hauteur auto, et remontée en haut à chaque étape ----- */
  var cadre = $('#bookFrame'), demo = $('#demo'), btn = $('#menuBtn');
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.kp) return;
    if (e.data.kp === 'h' && e.data.h > 200) cadre.style.height = Math.ceil(e.data.h) + 'px';
    if (e.data.kp === 'step') { var t = cadre.getBoundingClientRect().top; if (t < 80 || t > innerHeight * .5) scrollTo({ top: scrollY + t - 84, behavior: calme ? 'auto' : 'smooth' }); }
  });

  /* ----- Barres du haut et du bas ----- */
  (function () {
    var bar = $('#bar'), boutons = $$('main .btn').filter(function (b) { return b.closest('noscript') === null; }), liens = $$('.nav .links a[href^="#"]'), rubriques = liens.map(function (a) { return $(a.getAttribute('href')); }), avant = scrollY, cache = false, actif = -1;
    suivre(function () {
      var y = scrollY, vh = innerHeight, dr = demo.getBoundingClientRect(), fr = cadre.getBoundingClientRect(), bas = ouv.getBoundingClientRect().bottom;
      var ouvert = btn.getAttribute('aria-expanded') === 'true';
      // Dans l'ouverture : la barre s'efface quand on descend et revient quand on remonte
      if (y < 40 || bas < 90 || epingle()) cache = false; else if (y > avant + 4) cache = true; else if (y < avant - 4) cache = false;
      if (Math.abs(y - avant) > 4) avant = y;
      // Téléphone et tablette : rangée pendant qu'on remplit le formulaire, pour ne pas cacher les champs
      var saisie = innerWidth <= 980 && fr.top < 76 && fr.bottom > 76;
      nav.classList.toggle('tuck', (cache || saisie) && !ouvert && !nav.contains(document.activeElement));
      nav.classList.toggle('libre', (y < 40 || epingle()) && !ouvert);
      // Barre du bas (téléphone) : après l'ouverture, cachée sur la réservation et quand un autre bouton « Réserver » est à l'écran
      var voir = bas < vh * .3 && !(dr.top < vh && dr.bottom > 0) && !boutons.some(function (b) { var r = b.getBoundingClientRect(); return r.bottom > 0 && r.top < vh; });
      if (voir !== bar.classList.contains('on')) { bar.classList.toggle('on', voir); bar.setAttribute('aria-hidden', String(!voir)); $('a', bar).tabIndex = voir ? 0 : -1; }
      // Menu : souligne la rubrique en cours
      var l = vh * .35, k = -1;
      rubriques.forEach(function (el, i) { var r = el.getBoundingClientRect(); if (r.top <= l && r.bottom > l) k = i; });
      if (k !== actif) { actif = k; liens.forEach(function (a, i) { if (i === k) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); }
    });
  })();

  /* ----- Menu mobile : le ticket s'imprime ligne par ligne, puis se détache à la fermeture ----- */
  (function () {
    var box = $('#ticket'), scrim = $('#scrim'), sheet = $('.sheet', box), paper = $('.paper', box), date = $('#ticketDate'), open = false, anim = null;
    var langue = { fr: 'fr-CH', es: 'es-ES', it: 'it-CH', tr: 'tr-TR' }[document.documentElement.lang] || 'fr-CH';
    function play(frames, opts, done) {
      if (anim) { anim.onfinish = null; anim.cancel(); anim = null; }
      if (!sheet.animate) { if (done) done(); return; }
      anim = sheet.animate(frames, opts);
      anim.onfinish = function () { if (done) done(); var a = anim; anim = null; if (a) a.cancel(); };
    }
    // Une avance de papier par ligne du ticket, avec un court arrêt entre chaque
    function feed() {
      var h = sheet.offsetHeight, top = sheet.getBoundingClientRect().top;
      var stops = $$('.t-head,li,.t-total,.btn,.t-end', paper).map(function (el) { return h - (el.getBoundingClientRect().top - top); })
        .filter(function (y) { return y > 0 && y < h; }).sort(function (a, b) { return a - b; });
      stops.push(h);
      var n = stops.length, frames = [{ transform: 'translateY(-100%)', offset: 0, easing: 'cubic-bezier(.3,0,.2,1)' }];
      stops.forEach(function (y, i) {
        var t = 'translateY(' + (y - h).toFixed(1) + 'px)';
        frames.push({ transform: t, offset: (i + .72) / n, easing: 'linear' });
        frames.push({ transform: t, offset: (i + 1) / n, easing: 'cubic-bezier(.3,0,.2,1)' });
      });
      return frames;
    }
    function show() {
      open = true; btn.setAttribute('aria-expanded', 'true'); scrim.classList.add('on'); nav.classList.remove('libre');
      date.textContent = new Date().toLocaleString(langue, { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      if (anim) { anim.onfinish = null; anim.cancel(); anim = null; }
      box.hidden = false; paper.scrollTop = 0;
      if (calme) play([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }); else play(feed(), { duration: 900 });
    }
    function hide(focus) {
      if (!open) return;
      open = false; btn.setAttribute('aria-expanded', 'false'); scrim.classList.remove('on');
      if (focus || box.contains(document.activeElement)) btn.focus({ preventScroll: true });
      var end = function () { box.hidden = true; demander(); };
      if (calme) play([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' }, end);
      else {
        var from = getComputedStyle(sheet).transform; if (from === 'none') from = 'translateY(0)';
        play([{ transform: from, opacity: 1 }, { transform: 'translateY(14px) rotate(-1.5deg)', opacity: 1, offset: .3, easing: 'cubic-bezier(.5,0,1,.6)' }, { transform: 'translateY(70vh) rotate(7deg)', opacity: 0 }], { duration: 380, easing: 'ease-out', fill: 'forwards' }, end);
      }
    }
    btn.addEventListener('click', function () { if (open) hide(); else show(); });
    scrim.addEventListener('click', function () { hide(); });
    box.addEventListener('click', function (e) { if (e.target.closest('a')) { hide(); btn.blur(); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open) hide(true); });
    nav.addEventListener('focusout', function (e) { if (open && e.relatedTarget && !nav.contains(e.relatedTarget)) hide(); });
    matchMedia('(min-width:981px)').addEventListener('change', function (e) { if (e.matches) hide(); });
  })();

  /* ----- Menu des langues : se ferme au clic ailleurs et avec Échap ----- */
  (function () {
    var d = $('.lang');
    document.addEventListener('click', function (e) { if (d.open && !d.contains(e.target)) d.open = false; });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.open) { d.open = false; $('summary', d).focus(); } });
  })();
})();
