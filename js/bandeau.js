/* Métiers : bandeau qui défile seul, s'arrête au survol, se tire au doigt ou à la souris. Accueil (grandes photos) et blog (pastilles).
   data-vitesse sur .m-vue : pixels par seconde (60 par défaut). */
(function () {
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var calme = matchMedia('(prefers-reduced-motion:reduce)').matches;
  var vue = $('.m-vue'), piste = vue && $('.m-piste', vue), pause = $('.m-pause');
  if (!vue || calme || !piste.animate || !window.ResizeObserver) return;
  var un = $('ul', piste), VITESSE = Number(vue.dataset.vitesse) || 60, large = 0, anim = null, rythme = 1, boucle = 0, avant = 0;
  var arret = false, survol = false, clavier = false, tire = null, glisse = false;
  vue.classList.add('anime'); pause.hidden = false;
  function cible() { return arret || survol || clavier || tire ? 0 : 1; }
  // Les copies ne servent qu'à l'œil et à la souris : ignorées au clavier et par les lecteurs d'écran
  function copier(n) {
    while (piste.children.length < n) {
      var c = un.cloneNode(true); c.setAttribute('aria-hidden', 'true');
      [].forEach.call(c.querySelectorAll('a'), function (a) { a.tabIndex = -1; });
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
  // Premier appel juste après la mise en page : la mesure ne force aucun calcul de plus
  new ResizeObserver(mesurer).observe(un);
  addEventListener('resize', mesurer);
  // Ralentit et repart en douceur au lieu de s'arrêter net
  function regler() { if (anim && !boucle) { avant = performance.now(); boucle = requestAnimationFrame(pas); } }
  function pas(t) {
    var c = cible(), dt = Math.min(50, Math.max(0, t - avant)); avant = t;
    rythme = c + (rythme - c) * Math.exp(-dt / 220);
    if (Math.abs(rythme - c) < .01) rythme = c;
    anim.playbackRate = rythme;
    boucle = rythme === c ? 0 : requestAnimationFrame(pas);
  }
  function figer() { rythme = 0; if (anim) anim.playbackRate = 0; }
  function decaler(px) { if (anim) anim.currentTime -= px / VITESSE * 1000; }
  pause.addEventListener('click', function () { arret = !arret; pause.setAttribute('aria-pressed', String(arret)); regler(); });
  vue.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { survol = true; regler(); } });
  vue.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { survol = false; regler(); } });
  // Au clavier : le bandeau s'arrête et amène le métier choisi au bord gauche
  vue.addEventListener('focusin', function (e) {
    if (!anim || !e.target.matches(':focus-visible')) return;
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
