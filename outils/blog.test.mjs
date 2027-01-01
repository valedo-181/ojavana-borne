// Tests de outils/blog.mjs : node --test outils/blog.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { nettoyerHtml, lireArticles, pageArticle, pageListe, majSitemap, majLien, fluxRss, metierDe, avecSommaire, avecAppels, photoChoisie } from "./blog.mjs";

const modele = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "modele-blog.html"), "utf8");
const lire = (...docs) => {
  const d = mkdtempSync(join(tmpdir(), "blog-"));
  docs.forEach((c, i) => writeFileSync(join(d, `${i}.json`), typeof c === "string" ? c : JSON.stringify(c)));
  return lireArticles(d);
};
const base = { slug: "a", title: "Titre", description: "Résumé", date: "2027-01-02T07:00:00.000Z", html: "<p>x</p>", source: "altiseo" };

test("le HTML est nettoyé : pas de script, d'événement ni de javascript:", () => {
  assert.equal(
    nettoyerHtml('<h1>T</h1><p onclick="x()">a <a href="javascript:alert(1)">b</a></p><script>alert(1)</script><img src="x.jpg" onerror="y()"><iframe src="https://e.vil"></iframe>'),
    '<h2>T</h2><p>a <a>b</a></p><img src="x.jpg" alt="" loading="lazy" decoding="async">',
  );
});

test("liens : noopener à l'extérieur seulement, « .html » retiré en interne", () => {
  assert.equal(nettoyerHtml('<a href="https://ex.ch/p.html">x</a>'), '<a href="https://ex.ch/p.html" rel="noopener">x</a>');
  assert.equal(nettoyerHtml('<a href="https://www.kioskpos.ch/blog/b.html">x</a>'), '<a href="https://www.kioskpos.ch/blog/b">x</a>');
  assert.match(nettoyerHtml('<a href="https://kioskpos.ch.evil.com/">x</a>'), /noopener/);
});

test("un article d'Altiseo donne une page complète", () => {
  const { articles, erreurs } = lire({ ...base, metaTitle: "Titre SEO", image: "img/a.jpg", imageAlt: "Borne" }, { ...base, slug: "b", title: '<b>"T"</b>', date: "2027-01-03" });
  assert.deepEqual(erreurs, []);
  assert.deepEqual(articles.map((a) => a.slug), ["b", "a"]);
  const page = pageArticle(modele, articles[1], articles);
  assert.match(page, /<title>Titre SEO \| KioskPOS<\/title>/);
  assert.match(page, /<link rel="canonical" href="https:\/\/www.kioskpos.ch\/blog\/a">/);
  assert.match(page, /src="\/blog\/img\/a.jpg" alt="Borne"/);
  assert.match(page, /"image":"https:\/\/www.kioskpos.ch\/blog\/img\/a.jpg"/);
  assert.match(page, /2 janvier 2027/);
  assert.match(page, /À lire aussi/);
  assert.doesNotMatch(page, /\{\{|noindex|<b>"T"/);
  assert.match(fluxRss(articles), /<title>&lt;b&gt;/);
});

test("article invalide ignoré avec une raison, brouillon caché", () => {
  const { articles, erreurs } = lire({ ...base, slug: "Mauvais Slug" }, "{pas du json", { ...base, slug: "c", draft: true }, { ...base, slug: "index" });
  assert.equal(articles.length, 0);
  assert.equal(erreurs.length, 3);
});

test("sans article : ni lien, ni sitemap, et noindex ; avec : tout apparaît, puis disparaît", () => {
  const { articles } = lire(base);
  const pied = "<nav><!-- blog:lien --><!-- /blog:lien --></nav>", plan = "<urlset>\n  <url><loc>x</loc></url>\n</urlset>\n";
  assert.match(pageListe(modele, []), /noindex/);
  assert.doesNotMatch(pageListe(modele, articles), /noindex|\{\{/);
  const avec = majLien(pied, articles), plein = majSitemap(plan, articles);
  assert.match(avec, /href="\/blog"/);
  assert.match(majLien("<ul><!-- blog:lien ticket --><!-- /blog:lien --></ul>", articles), /<li><a href="\/blog">/);
  assert.match(plein, /blog\/a<\/loc>/);
  assert.equal(majSitemap(plein, articles), plein);
  assert.equal(majLien(avec, []), pied);
  assert.equal(majSitemap(plein, []), plan);
});

test("la couleur et le lien suivent le métier, les titres ont une ancre", () => {
  assert.equal(metierDe("borne-de-commande-pizzeria").classe, "m-pizzeria");
  assert.equal(metierDe("barquettes-et-emballages"), null);
  assert.equal(avecSommaire("<h2>A <em>b</em></h2><p>x</p><h2>C</h2>").titres[0].texte, "A b");
  const { articles } = lire({ ...base, slug: "pizzeria-emporter", html: "<h2>Un</h2><p>x</p><h2>Deux</h2><p>y</p>" });
  const page = pageArticle(modele, articles[0], articles);
  assert.match(page, /<body class="m-pizzeria">/);
  assert.match(page, /href="#s2">Deux/);
  assert.match(page, /href="\/borne-de-commande-pizzeria"><span>/);
});

test("la photo préparée pour un sujet se trouve par le mot-clé, accents compris", () => {
  assert.equal(photoChoisie("x", "Réduire attente restaurant"), "photos/sujets/reduire-attente-restaurant.jpg");
  assert.equal(photoChoisie("x", "sujet sans photo"), null);
  assert.equal(photoChoisie("x", undefined), null);
});

test("chaque article a ses boutons de partage, en haut et à la fin", () => {
  const { articles } = lire({ ...base, slug: "a", title: 'L\'été & "B"' });
  const page = pageArticle(modele, articles[0], articles);
  assert.equal(page.match(/data-partage /g).length, 2);
  const u = encodeURIComponent("https://www.kioskpos.ch/blog/a");
  assert.ok(page.includes(`https://wa.me/?text=${encodeURIComponent('L\'été & "B"\n')}${u}`.replace(/'/g, "&#x27;")));
  assert.ok(page.includes(`https://www.facebook.com/sharer/sharer.php?u=${u}`));
  assert.ok(page.includes(`https://www.linkedin.com/sharing/share-offsite/?url=${u}`));
  assert.match(page, /data-titre="L&#x27;été &amp; &quot;B&quot;"/);
  assert.match(page, /data-action="instagram"/);
  assert.match(page, /data-action="copier"/);
  assert.match(page, /js\/partage\.js/);
  assert.doesNotMatch(pageListe(modele, articles), /data-partage/);
});

test("chaque article reçoit l'appel à réserver et le formulaire, sans rien écrire dans le JSON", () => {
  const sections = (n) => "<p>Intro</p>" + Array.from({ length: n }, (_, i) => `<h2>T${i + 1}</h2><p>texte</p>`).join("");
  const nb = (html) => (avecAppels(html).match(/class="cta-b"/g) ?? []).length;
  assert.deepEqual([nb("<p>x</p>"), nb("x"), nb("<h2>A</h2><p>x</p>"), nb(sections(3)), nb(sections(4)), nb(sections(11))], [1, 1, 1, 1, 2, 2]);
  assert.match(avecAppels(sections(3)), /^<p>Intro<\/p><aside class="cta-b"/);
  assert.match(avecAppels("<h2>A</h2><p>x</p><h2>B</h2><p>y</p>"), /^<h2>A<\/h2><p>x<\/p><aside/);
  assert.equal(avecAppels(sections(11)).replace(/<aside[\s\S]*?<\/aside>\n/g, ""), sections(11));
  const { articles } = lire(base);
  const page = pageArticle(modele, articles[0], articles);
  assert.match(page, /<section id="demo">[\s\S]*id="bookFrame" src="\/reserver\?embed=1"/);
  assert.match(page, /tabindex="-1">Réserver votre démo/);
  assert.doesNotMatch(pageListe(modele, articles), /#demo|bookFrame/);
});

test("la barre des métiers défile sur la liste et dans chaque article, avec une icône par métier", () => {
  const { articles } = lire(base);
  for (const page of [pageListe(modele, articles), pageArticle(modele, articles[0], articles)]) {
    const barre = page.match(/<div class="m-vue"[\s\S]*?<\/section>/)[0];
    assert.equal(barre.match(/<li /g).length, 9);
    assert.equal(barre.match(/<svg /g).length, 9);
    assert.match(page, /js\/bandeau\.js/);
  }
});
