/* Partage des articles : « Instagram » et « Copier le lien ». WhatsApp, Facebook et LinkedIn sont de simples liens. */
(function () {
  var tactile = matchMedia("(pointer: coarse)").matches;

  function copier(texte) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(texte);
    return new Promise(function (ok, ko) {
      var z = document.createElement("textarea");
      z.value = texte; z.style.position = "fixed"; z.style.opacity = "0";
      document.body.appendChild(z); z.select();
      var fait = document.execCommand("copy");
      z.remove();
      if (fait) ok(); else ko();
    });
  }

  document.querySelectorAll("[data-partage]").forEach(function (bloc) {
    var url = bloc.dataset.url, titre = bloc.dataset.titre, info = bloc.querySelector(".partage-info"), minuterie;
    bloc.querySelectorAll("li[hidden]").forEach(function (li) { li.hidden = false; });

    function dire(texte, instagram, duree) {
      clearTimeout(minuterie);
      info.textContent = texte;
      if (instagram) {
        var a = document.createElement("a");
        a.href = "https://www.instagram.com/"; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Ouvrir Instagram";
        info.append(" ", a);
      }
      minuterie = setTimeout(function () { info.textContent = ""; }, duree);
    }

    function copierLien(bouton, instagram) {
      copier(url).then(function () {
        if (!instagram) {
          bouton.classList.add("est-copie");
          setTimeout(function () { bouton.classList.remove("est-copie"); }, 2500);
        }
        dire(instagram ? "Lien copié. Collez-le dans votre story ou un message Instagram." : "Lien copié.", instagram, instagram ? 12000 : 2500);
      }, function () { dire("Copie impossible ici. L'adresse : " + url, false, 12000); });
    }

    bloc.addEventListener("click", function (e) {
      var bouton = e.target.closest("button[data-action]");
      if (!bouton) return;
      var instagram = bouton.dataset.action === "instagram";
      if (instagram && tactile && navigator.share) {
        navigator.share({ title: titre, url: url }).catch(function (err) {
          if (err.name !== "AbortError") copierLien(bouton, true); // « AbortError » : la personne a fermé le menu
        });
      } else copierLien(bouton, instagram);
    });
  });
})();
