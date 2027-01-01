/* Offre Nouvelle Année : disparaît le 1er février 2027 à minuit, heure suisse */
if (Date.now() >= Date.UTC(2027, 0, 31, 23)) document.querySelectorAll('[data-offre]').forEach(function (e) { e.remove(); });
/* Pages par métier : formulaire de réservation intégré et barre flottante, comme sur l'accueil. */
(function () {
  var f = document.getElementById('bookFrame'), nav = document.querySelector('.nav'),
    bar = document.getElementById('bar'), hero = document.getElementById('top'), demo = document.getElementById('demo');
  if (!f || !nav || !bar || !hero || !demo) return;
  // Hauteur auto du formulaire, et remontée en haut à chaque étape
  addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.kp) return;
    if (e.data.kp === 'h' && e.data.h > 200) f.style.height = Math.ceil(e.data.h) + 'px';
    if (e.data.kp === 'step') {
      var t = f.getBoundingClientRect().top;
      if (t < 80 || t > innerHeight * .5) scrollTo({ top: scrollY + t - 84, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    }
  });
  // Barre du bas : sur téléphone, visible dès l'ouverture ; sur grand écran, après le haut de page.
  // Cachée seulement quand le formulaire est à l'écran, pour ne pas couvrir les champs.
  // Barre du haut : rangée quand le formulaire passe dessous (téléphone et tablette, en CSS).
  var phone = matchMedia('(max-width:700px)'), busy = false;
  function upd() {
    busy = false;
    var vh = innerHeight, d = demo.getBoundingClientRect(), r = f.getBoundingClientRect();
    var show = (phone.matches || hero.getBoundingClientRect().bottom < vh * .3) && !(d.top < vh && d.bottom > 0);
    bar.classList.toggle('on', show);
    bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    bar.querySelector('a').tabIndex = show ? 0 : -1;
    nav.classList.toggle('tuck', r.top < 76 && r.bottom > 76);
  }
  addEventListener('scroll', function () { if (!busy) { busy = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd);
  upd();
})();
/* Menu des langues : se ferme au clic ailleurs et avec Échap */
(function () {
  var d = document.querySelector('.lang');
  if (!d) return;
  document.addEventListener('click', function (e) { if (d.open && !d.contains(e.target)) d.open = false; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && d.open) { d.open = false; d.querySelector('summary').focus(); } });
})();
