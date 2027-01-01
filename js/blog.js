/* Blog : sommaire (section en cours, replié sur téléphone) et barre de réservation du bas. */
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
  // .demo-b est masquée sur téléphone : ses dimensions nulles ne comptent pas
  var boutons = [].slice.call(document.querySelectorAll('main .btn')), busy = false;
  function vu(e) { var r = e.getBoundingClientRect(); return r.height > 0 && r.bottom > 0 && r.top < innerHeight; }
  function upd() {
    busy = false;
    var ici = -1;
    titres.forEach(function (t, i) { if (t && t.getBoundingClientRect().top < innerHeight * .35) ici = i; });
    liens.forEach(function (a, i) { if (i === ici) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    if (!bar || !hero) return;
    var show = hero.getBoundingClientRect().bottom < 0 && !boutons.some(vu) && !(pied && vu(pied));
    bar.classList.toggle('on', show);
    bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    bar.querySelector('a').tabIndex = show ? 0 : -1;
  }
  addEventListener('scroll', function () { if (!busy) { busy = true; requestAnimationFrame(upd); } }, { passive: true });
  addEventListener('resize', upd);
  upd();
})();
