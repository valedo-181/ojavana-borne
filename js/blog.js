/* Blog : sommaire (section en cours, replié sur téléphone), formulaire de réservation en fin d'article (comme js/metier.js)
   et barre de réservation du bas. */
(function () {
  var som = document.querySelector('.sommaire-b'), liens = [].slice.call(document.querySelectorAll('.sommaire-b a'));
  var petit = matchMedia('(max-width:980px)');
  if (som) {
    var regle = function () { som.open = !petit.matches; };
    regle(); petit.addEventListener('change', regle);
    som.addEventListener('click', function (e) { if (petit.matches && e.target.closest('a')) som.open = false; });
  }
  var titres = liens.map(function (a) { return document.getElementById(a.hash.slice(1)); });
  var bar = document.getElementById('bar'), hero = document.getElementById('top'), pied = document.querySelector('.pied');
  var nav = document.querySelector('.nav'), demo = document.getElementById('demo'), f = document.getElementById('bookFrame');
  // Hauteur auto du formulaire, et remontée en haut à chaque étape
  if (f) addEventListener('message', function (e) {
    if (e.origin !== location.origin || !e.data || !e.data.kp) return;
    if (e.data.kp === 'h' && e.data.h > 200) f.style.height = Math.ceil(e.data.h) + 'px';
    if (e.data.kp === 'step') {
      var t = f.getBoundingClientRect().top;
      if (t < 80 || t > innerHeight * .5) scrollTo({ top: scrollY + t - 84, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    }
  });
  var boutons = [].slice.call(document.querySelectorAll('main .btn')), busy = false;
  function vu(e) { var r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; }
  function upd() {
    busy = false;
    var ici = -1;
    titres.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < innerHeight * .35) ici = i; });
    liens.forEach(function (a, i) { if (i === ici) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (f && nav) { var r = f.getBoundingClientRect(); nav.classList.toggle('tuck', r.top < 76 && r.bottom > 76); }
    if (!bar || !hero) return;
    var show = hero.getBoundingClientRect().bottom < 0 && !boutons.some(vu) && !(demo && vu(demo)) && !(pied && vu(pied));
    bar.classList.toggle('on', show);
    bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    bar.querySelector('a').tabIndex = show ? 0 : -1;
  }
  addEventListener('scroll', function () { if (!busy) { busy = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd);
  upd();
})();
