# O'javana – landing page de la borne de commande

Site statique (HTML, images, vidéos). Déployé sur Vercel, qui sert `index.html` à la racine. Seul build : `node outils/blog.mjs`, qui fabrique la rubrique « Conseils ».

## Blog « Conseils » (/blog)

- Altiseo écrit chaque article dans `blog/articles/<slug>.json` et son image dans `blog/img/`. Un article avec `"draft": true` n'apparaît pas sur le site.
- À chaque mise en ligne, `outils/blog.mjs` crée les pages, le flux RSS, le sitemap et le lien « Conseils » du pied de page. Tant qu'il n'y a aucun article publié, ce lien reste caché.
- Style : `css/blog.css`. Modèle de page : `outils/modele-blog.html`. Tests : `node --test outils/blog.test.mjs`.
- Ne pas modifier à la main les fichiers générés (`blog/*.html`, `blog/rss.xml`).

Statistiques : script Altiseo sans cookies, avant `</head>` de chaque page publique (et dans le modèle du blog).
