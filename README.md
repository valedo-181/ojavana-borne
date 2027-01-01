# O'javana – landing page de la borne de commande

Site statique (HTML, images, vidéos). Déployé sur Vercel, qui sert `index.html` à la racine. Build : `node outils/blog.mjs`, qui fabrique la rubrique « Conseils », puis `node outils/vitesse.mjs`, qui allège les pages.

## Blog « Conseils » (/blog)

- Altiseo écrit chaque article dans `blog/articles/<slug>.json` et son image dans `blog/img/`. Un article avec `"draft": true` n'apparaît pas sur le site.
- À chaque mise en ligne, `outils/blog.mjs` crée les pages, le flux RSS, le sitemap et le lien « Conseils » du pied de page. Tant qu'il n'y a aucun article publié, ce lien reste caché.
- Photo premium : déposer `blog/photos/<slug>.jpg` (1600 × 900). Elle remplace l'image d'Altiseo pour cet article. Photos prêtes d'avance par sujet : `blog/photos/sujets/<mot-clé>.jpg`, d'après le mot-clé de l'article (sans accents, avec des tirets).
- Partage : boutons WhatsApp, Facebook, LinkedIn, Instagram et « Copier le lien » sur chaque article (`partage()` dans `outils/blog.mjs`, `js/partage.js`), sans script des réseaux. Instagram : menu de partage du téléphone, ou lien copié sur ordinateur.
- Réservation : chaque article reçoit tout seul un bloc « Réserver ma démo gratuite » après l'introduction, un second au milieu s'il est long, et le formulaire à la fin (`avecAppels()` et `reservation` dans `outils/blog.mjs`). Rien à écrire dans le JSON.
- Barre défilante des métiers (icône, couleur, lien) : sur la liste et au bas de chaque article, d'après `METIERS` dans `outils/blog.mjs`. Mécanique `js/bandeau.js`, commune avec l'accueil.
- Style : `css/blog.css`. Modèle de page : `outils/modele-blog.html`. Tests : `node --test outils/blog.test.mjs`.
- Ne pas modifier à la main les fichiers générés (`blog/*.html`, `blog/rss.xml`).

Statistiques : script Altiseo sans cookies, avant `</head>` de chaque page publique (et dans le modèle du blog).

Fichiers pour les moteurs et les IA : `llms.txt` (résumé du site, à mettre à jour si les prix ou les pages changent) et `f3fee78d9f6a467da4b4364d00733f39.txt` (preuve de propriété IndexNow, utilisée par Altiseo ; ne pas supprimer).

## Vitesse
- `outils/vitesse.mjs` ne tourne que sur Vercel : styles écrits dans la page, scripts compactés et différés, `width`/`height` et `srcset` ajoutés aux images. Les fichiers du dépôt restent lisibles : on les modifie comme avant. En ligne, le code source des pages est donc différent de celui du dépôt.
- Tester : copier le site dans un dossier, puis `node outils/vitesse.mjs <copie>` (jamais sur le dépôt).
- Nouvelle photo : la mettre dans `img/`, lancer `python3 outils/images.py` (crée les versions légères dans `img/l/`), et donner un `sizes` à la balise. Une photo remplacée doit changer de nom : le navigateur la garde un an.
- Borne de l'accueil (`ecran-*`) : petite version au premier affichage, puis version nette chargée par `affiner()` (`js/accueil.js`) quand elle quitte le premier panneau, avant le zoom. Le `sizes` de la balise et du `preload` doivent rester identiques.
