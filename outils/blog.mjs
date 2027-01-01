#!/usr/bin/env node
// KioskPOS : génère la rubrique « Conseils » (blog) du site à partir des articles en JSON.
// Adapté du générateur de domevia.ch.
//
//   node outils/blog.mjs
//
// Entrée : blog/articles/<slug>.json, un fichier par article (écrit par Altiseo, ou à la main) :
//   {
//     "slug": "choisir-borne-de-commande",      // lettres minuscules, chiffres, tirets
//     "title": "Comment choisir sa borne de commande",
//     "metaTitle": "Choisir sa borne de commande",  // facultatif : titre pour Google
//     "description": "Le résumé affiché sur Google et dans la liste (160 caractères environ).",
//     "date": "2026-11-11",                           // date de publication (AAAA-MM-JJ ou ISO)
//     "updated": "2026-11-12",                        // facultatif
//     "image": "https://…/photo.jpg",                 // facultatif : adresse https ou chemin dans blog/
//     "imageAlt": "Description de l'image",           // facultatif
//     "keyword": "borne de commande",            // facultatif, pour information
//     "html": "<p>Le texte de l'article…</p><h2>…</h2>"
//   }
//
// Sortie (fichiers générés, à ne pas modifier à la main) :
//   blog/index.html        la liste des articles
//   blog/<slug>.html       une page par article
//   blog/rss.xml           le flux RSS
//   sitemap.xml            les adresses du blog, entre <!-- blog:debut --> et <!-- blog:fin -->
//   pages françaises       les liens « Conseils » (barre du haut, menu, pied de page), entre <!-- blog:lien --> et <!-- /blog:lien -->
//
// Tant qu'aucun article n'est publié (les brouillons ne comptent pas), la rubrique reste discrète :
// pas de lien sur le site, pas d'adresse dans le sitemap, et « noindex » sur la liste.
//
// Vercel lance ce script à chaque mise en ligne (vercel.json → buildCommand) : il suffit donc
// d'ajouter, de modifier ou de supprimer un fichier JSON pour que le blog se mette à jour.
// Aucune dépendance : Node 18 ou plus.

import { readFileSync, writeFileSync, readdirSync, existsSync, unlinkSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RACINE = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://www.kioskpos.ch";
const DOSSIER_BLOG = join(RACINE, "blog");
const DOSSIER_ARTICLES = join(DOSSIER_BLOG, "articles");
const MODELE = join(RACINE, "outils", "modele-blog.html");
const MARQUE_GENEREE = "Page générée par outils/blog.mjs";
const IMAGE_DEFAUT = `${SITE}/img/partage-2027.jpg`;
const SLUG_OK = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RESERVES = new Set(["index", "rss", "articles", "img", "photos"]);

// ---------- petits outils ----------

export function echapper(texte) {
  return String(texte ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/** Espace insécable avant « : ; ? ! » et dans les guillemets : le signe ne passe jamais seul à la ligne. */
const typo = (texte) => texte.replace(/ ([:;?!»])/g, "\u00a0$1").replace(/« /g, "«\u00a0");

function dateValide(valeur) {
  if (typeof valeur !== "string" || !/^\d{4}-\d{2}-\d{2}/.test(valeur)) return null;
  const d = new Date(valeur.length === 10 ? `${valeur}T12:00:00Z` : valeur);
  return Number.isNaN(d.getTime()) ? null : d;
}

const formatDate = new Intl.DateTimeFormat("fr-CH", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Zurich" });
const jourIso = (d) => d.toISOString().slice(0, 10);

function texteBrut(html) {
  return html.replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/gi, " ").replace(/\s+/g, " ").trim();
}

function minutesDeLecture(html) {
  const mots = texteBrut(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(mots / 220));
}

// ---------- nettoyage du HTML des articles ----------
// Le texte vient d'Altiseo (déjà échappé), mais on ne garde de toute façon que des balises de mise
// en forme : aucun script, aucun style, aucun attribut d'événement, aucune adresse javascript:.

const BALISES = new Set([
  "p", "h2", "h3", "h4", "ul", "ol", "li", "strong", "em", "b", "i", "a", "blockquote", "br", "hr",
  "table", "thead", "tbody", "tr", "th", "td", "img", "figure", "figcaption", "code", "pre", "sup", "sub",
]);
const ATTRIBUTS = { a: ["href", "title"], img: ["src", "alt", "width", "height"], th: ["scope"], td: [], ol: ["start"] };

function adresseSure(url, pourImage) {
  const u = String(url).trim();
  if (/^https:\/\//i.test(u)) return u;
  if (!pourImage && /^(mailto:|tel:)/i.test(u)) return u;
  if (/^http:\/\//i.test(u)) return u.replace(/^http:/i, "https:");
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return null; // javascript:, data:, etc.
  if (u.startsWith("//")) return null;
  return u; // chemin relatif ou ancre
}

// Les pages du site s'ouvrent sans « .html » (vercel.json → cleanUrls) :
// un lien interne « …/borne-de-commande-kebab.html#demo » devient « …/borne-de-commande-kebab#demo ».
export function adresseSansHtml(u) {
  const interne = u.startsWith(SITE + "/") || !/^[a-z][a-z0-9+.-]*:/i.test(u);
  if (!interne) return u;
  return u.replace(/(^|\/)index\.html(?=[?#]|$)/, "$1").replace(/\.html(?=[?#]|$)/, "");
}

export function nettoyerHtml(html) {
  let s = String(html ?? "");
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<(script|style|iframe|object|embed|noscript|template|svg|math|form)\b[\s\S]*?<\/\1\s*>/gi, "");
  s = s.replace(/<(script|style|iframe|object|embed|noscript|template|svg|math|form)\b[^>]*>/gi, "");
  s = s.replace(/<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9]*)([^>]*)>/g, (_, ferme, nom, attrs) => {
    let balise = nom.toLowerCase();
    if (balise === "h1") balise = "h2"; // un seul h1 par page : le titre de l'article
    if (balise === "h5" || balise === "h6") balise = "h4";
    if (!BALISES.has(balise)) return "";
    if (ferme) return balise === "br" || balise === "hr" || balise === "img" ? "" : `</${balise}>`;
    const permis = ATTRIBUTS[balise] ?? [];
    const gardes = [];
    for (const m of attrs.matchAll(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)) {
      const attr = m[1].toLowerCase();
      if (!permis.includes(attr)) continue;
      let valeur = (m[3] ?? m[4] ?? m[5] ?? "").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, "&");
      if (attr === "href" || attr === "src") {
        valeur = adresseSure(valeur, attr === "src");
        if (valeur === null) continue;
        if (attr === "href") valeur = adresseSansHtml(valeur);
      }
      if ((attr === "width" || attr === "height" || attr === "start") && !/^\d{1,4}$/.test(valeur)) continue;
      gardes.push(`${attr}="${echapper(valeur)}"`);
    }
    if (balise === "a") {
      const href = gardes.find((g) => g.startsWith("href="));
      if (href && /href="https:\/\//.test(href) && !/href="https:\/\/(www\.)?kioskpos\.ch[/"?#]/.test(href)) gardes.push('rel="noopener"');
    }
    if (balise === "img") {
      if (!gardes.some((g) => g.startsWith("src="))) return "";
      if (!gardes.some((g) => g.startsWith("alt="))) gardes.push('alt=""');
      gardes.push('loading="lazy"', 'decoding="async"');
    }
    return `<${balise}${gardes.length ? " " + gardes.join(" ") : ""}>`;
  });
  s = s.replace(/<table>/g, '<div class="tableau"><table>').replace(/<\/table>/g, "</table></div>");
  return s.trim();
}

// ---------- lecture des articles ----------

/**
 * Photo premium préparée pour l'article ; elle passe avant celle d'Altiseo :
 *   blog/photos/<slug>.jpg               pour un article précis
 *   blog/photos/sujets/<mot-cle>.jpg     pour un sujet du calendrier (mot-clé de l'article, sans accents, avec des tirets)
 */
export function photoChoisie(slug, motCle, dossier = DOSSIER_BLOG) {
  const cle = String(motCle ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return [`photos/${slug}.jpg`, cle && `photos/sujets/${cle}.jpg`].find((f) => f && existsSync(join(dossier, f))) ?? null;
}

export function lireArticles(dossier = DOSSIER_ARTICLES) {
  if (!existsSync(dossier)) return { articles: [], erreurs: [] };
  const articles = [];
  const erreurs = [];
  const vus = new Set();
  for (const fichier of readdirSync(dossier).filter((f) => f.endsWith(".json")).sort()) {
    let a;
    try {
      a = JSON.parse(readFileSync(join(dossier, fichier), "utf8"));
    } catch (e) {
      erreurs.push(`${fichier} : JSON illisible (${e.message})`);
      continue;
    }
    const slug = String(a.slug ?? fichier.replace(/\.json$/, ""));
    const date = dateValide(a.date);
    const manque = [];
    if (!SLUG_OK.test(slug) || slug.length > 90 || RESERVES.has(slug)) manque.push("slug");
    if (typeof a.title !== "string" || !a.title.trim()) manque.push("title");
    if (typeof a.html !== "string" || !a.html.trim()) manque.push("html");
    if (!date) manque.push("date");
    if (manque.length) {
      erreurs.push(`${fichier} : champ(s) manquant(s) ou invalide(s) : ${manque.join(", ")}`);
      continue;
    }
    if (vus.has(slug)) {
      erreurs.push(`${fichier} : le slug « ${slug} » existe déjà`);
      continue;
    }
    if (a.draft === true || a.brouillon === true) continue;
    vus.add(slug);
    const html = nettoyerHtml(a.html);
    const description = (typeof a.description === "string" && a.description.trim()) || texteBrut(html).slice(0, 157) + "…";
    const maj = dateValide(a.updated);
    articles.push({
      slug,
      titre: a.title.trim(),
      titreSeo: typeof a.metaTitle === "string" && a.metaTitle.trim() ? a.metaTitle.trim() : null,
      description: description.trim(),
      date,
      maj: maj && maj > date ? maj : null,
      image: photoChoisie(slug, a.keyword) ?? (typeof a.image === "string" && a.image.trim() ? adresseSure(a.image, true) : null),
      imageAlt: typeof a.imageAlt === "string" ? a.imageAlt.trim() : "",
      html,
      minutes: minutesDeLecture(html),
    });
  }
  articles.sort((x, y) => y.date - x.date || x.titre.localeCompare(y.titre, "fr"));
  return { articles, erreurs };
}

// ---------- métiers : la couleur vient du plat, comme sur le reste du site ----------

const METIERS = [
  { re: /kebab/, classe: "", page: "/borne-de-commande-kebab", nom: "Kebab" },
  { re: /pizz/, classe: "m-pizzeria", page: "/borne-de-commande-pizzeria", nom: "Pizzeria" },
  { re: /tacos|poulet/, classe: "m-tacos", page: "/borne-de-commande-poulet-frit-tacos", nom: "Poulet frit et tacos" },
  { re: /burger|fast-?food/, classe: "m-burger", page: "/borne-de-commande-burger-fast-food", nom: "Burger et fast-food" },
  { re: /sushi|asiati/, classe: "m-sushi", page: "/borne-de-commande-sushi-asiatique", nom: "Sushi et restaurant asiatique" },
  { re: /boulangerie|tea-?room/, classe: "m-boulangerie", page: "/borne-de-commande-boulangerie-tea-room", nom: "Boulangerie et tea-room" },
  { re: /food-?truck/, classe: "m-truck", page: "/borne-de-commande-food-truck", nom: "Food truck" },
  { re: /\b(bar|cafe)\b/, classe: "m-bar", page: "/borne-de-commande-bar-cafe", nom: "Bar et café" },
  { re: /plage|camping|estival/, classe: "m-plage", page: "/borne-de-commande-restaurant-plage-camping", nom: "Plage et camping" },
];

/** Métier de l'article d'après son adresse (slug), ou null pour un sujet général. */
export const metierDe = (slug) => METIERS.find((m) => m.re.test(slug)) ?? null;

/** Donne une ancre à chaque titre h2 et renvoie la liste pour le sommaire. */
export function avecSommaire(html) {
  const titres = [];
  const sortie = html.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, t) => {
    const id = `s${titres.length + 1}`;
    titres.push({ id, texte: t.replace(/<[^>]*>/g, "").trim() });
    return `<h2 id="${id}">${t}</h2>`;
  });
  return { html: sortie, titres };
}

// ---------- pages ----------

const imageLocale = (img) => (/^(https:\/\/|\/)/.test(img) ? img : `/blog/${img.replace(/^\.\//, "")}`);
const imageAbsolue = (img) => (!img ? IMAGE_DEFAUT : /^https:\/\//.test(img) ? img : SITE + imageLocale(img));

function remplir(modele, valeurs) {
  return modele.replace(/\{\{([A-Z_]+)\}\}/g, (tout, cle) => (cle in valeurs ? valeurs[cle] : tout));
}

function jsonLd(objet) {
  // « </ » ne doit pas apparaître dans un <script> : on l'échappe.
  return `  <script type="application/ld+json">${JSON.stringify(objet).replace(/</g, "\\u003c")}</script>`;
}

function carte(a, niveauTitre = "h2", une = false) {
  const metier = metierDe(a.slug);
  const image = a.image
    ? `<div class="shot"><img src="${echapper(imageLocale(a.image))}" alt="" ${une ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"></div>`
    : `<div class="shot sans-photo" aria-hidden="true"><span></span></div>`;
  return `<article class="carte-b${une ? " une-b" : ""} ${metier?.classe || "m-base"}">
${image}
<div>
<p class="meta-b">${metier ? `<b class="metier-b">${metier.nom}</b>` : ""}<span>${a.minutes} min de lecture</span></p>
<${niveauTitre}><a href="/blog/${a.slug}">${echapper(typo(a.titre))}</a></${niveauTitre}>
<p>${echapper(typo(a.description))}</p>
</div>
</article>`;
}

const choixMetiers = `<section>
<div class="wrap">
<div class="head"><h2>La borne pour votre cuisine.</h2></div>
<ul class="metiers-b">
${METIERS.map((m) => `<li${m.classe ? ` class="${m.classe}"` : ""}><a href="${m.page}">${m.nom}</a></li>`).join("\n")}
</ul>
</div>
</section>`;

const appel = `<section class="appel-b">
<div class="wrap">
<h2>Voyez la borne chez vous.</h2>
<p class="lead">Une démo de 45 minutes dans votre restaurant, partout en Suisse. Gratuite et sans engagement.</p>
<a class="btn i-next" href="/reserver">Réserver ma démo gratuite</a>
</div>
</section>`;

export function pageListe(modele, articles) {
  const url = `${SITE}/blog`;
  const liste = articles.length
    ? `<div class="wrap">\n${carte(articles[0], "h2", true)}${articles.length > 1 ? `\n<div class="liste-b">\n${articles.slice(1).map((a) => carte(a)).join("\n")}\n</div>` : ""}\n</div>`
    : `<div class="wrap"><p class="lead">Nos premiers conseils arrivent bientôt. En attendant, voyez <a href="/#faq">les questions fréquentes</a> ou <a href="/borne-de-commande-prix">le prix d'une borne</a>.</p></div>`;
  const contenu = `<div class="hero-metier" id="top">
<section class="hero">
<div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › Conseils</p>
<h1>Conseils pour <em>servir plus vite.</em></h1>
<p class="sub">Bornes de commande, heures de pointe, carte et paiement : des guides pratiques pour les restaurateurs en Suisse.</p>
</div>
</section>
</div>

<section class="blanc">
${liste}
</section>

${choixMetiers}

${appel}`;
  const ld = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "Conseils KioskPOS",
    url,
    inLanguage: "fr-CH",
    publisher: { "@type": "Organization", name: "KioskPOS", url: `${SITE}/` },
    blogPost: articles.slice(0, 20).map((a) => ({ "@type": "BlogPosting", headline: a.titre, url: `${SITE}/blog/${a.slug}`, datePublished: jourIso(a.date) })),
  };
  return remplir(modele, {
    TITRE_PAGE: "Conseils pour restaurateurs : borne et service | KioskPOS",
    DESCRIPTION: echapper("Guides pratiques pour les restaurateurs en Suisse : choisir une borne de commande, réduire l'attente aux heures de pointe, organiser sa carte et ses paiements."),
    CLASSE: "",
    ROBOTS: articles.length ? "" : '<meta name="robots" content="noindex,follow">\n',
    URL: url,
    OG_TYPE: "website",
    OG_IMAGE: IMAGE_DEFAUT,
    JSONLD: jsonLd(ld),
    CONTENU: contenu,
  });
}

export function pageArticle(modele, a, articles) {
  const url = `${SITE}/blog/${a.slug}`;
  const metier = metierDe(a.slug);
  const { html, titres } = avecSommaire(a.html);
  // D'abord les articles du même métier, puis les plus récents.
  const autres = articles
    .filter((x) => x.slug !== a.slug)
    .sort((x, y) => (metierDe(y.slug) === metier) - (metierDe(x.slug) === metier))
    .slice(0, 3);
  const liens = titres.map((t) => `<li><a href="#${t.id}">${t.texte}</a></li>`).join("");
  const sommaire = titres.length > 1
    ? `<details class="sommaire-b" open><summary>Dans cet article</summary><ol>${liens}</ol></details>`
    : "";
  const photo = a.image
    ? `\n<figure class="shot photo-b"><img src="${echapper(imageLocale(a.image))}" alt="${echapper(a.imageAlt)}" fetchpriority="high" decoding="async"></figure>`
    : "";
  const maj = a.maj ? ` · mis à jour le <time datetime="${jourIso(a.maj)}">${formatDate.format(a.maj)}</time>` : "";
  const contenu = `<article class="article-b">
<header class="hero-metier" id="top">
<div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/blog">Conseils</a></p>
<h1>${echapper(typo(a.titre))}</h1>
<p class="sub">${echapper(a.description)}</p>
<p class="meta-b">Par l'équipe KioskPOS · <time datetime="${jourIso(a.date)}">${formatDate.format(a.date)}</time>${maj} · ${a.minutes} min de lecture</p>
</div>
</header>
<div class="wrap lecture-b">
<aside class="cote-b">
${sommaire}
<div class="demo-b"><p><b>Démo gratuite</b><br>45 minutes, dans votre restaurant.</p><a class="btn sm" href="/reserver">Réserver</a></div>
</aside>
<div class="corps-b">${photo}
${html}${metier ? `\n<p class="suite-b"><a href="${metier.page}"><span>À voir aussi</span>La borne de commande pour ${metier.nom.charAt(0).toLowerCase()}${metier.nom.slice(1)}</a></p>` : ""}
</div>
</div>
</article>

${appel}${
    autres.length
      ? `

<section class="blanc">
<div class="wrap">
<div class="head"><h2>À lire aussi</h2></div>
<div class="liste-b">
${autres.map((x) => carte(x, "h3")).join("\n")}
</div>
</div>
</section>`
      : ""
  }`;
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: a.titre,
      description: a.description,
      image: imageAbsolue(a.image),
      datePublished: a.date.toISOString(),
      dateModified: (a.maj ?? a.date).toISOString(),
      inLanguage: "fr-CH",
      mainEntityOfPage: url,
      author: { "@type": "Organization", name: "KioskPOS", url: `${SITE}/` },
      publisher: { "@type": "Organization", name: "KioskPOS", url: `${SITE}/`, logo: { "@type": "ImageObject", url: `${SITE}/kioskpos/apple-touch-icon.png` } },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Accueil", item: `${SITE}/` },
        { "@type": "ListItem", position: 2, name: "Conseils", item: `${SITE}/blog` },
        { "@type": "ListItem", position: 3, name: a.titre, item: url },
      ],
    },
  ];
  return remplir(modele, {
    TITRE_PAGE: `${echapper(a.titreSeo ?? a.titre)} | KioskPOS`,
    DESCRIPTION: echapper(a.description),
    URL: url,
    OG_TYPE: "article",
    OG_IMAGE: echapper(imageAbsolue(a.image)),
    CLASSE: metier?.classe ? ` class="${metier.classe}"` : "",
    ROBOTS: "",
    JSONLD: ld.map(jsonLd).join("\n"),
    CONTENU: contenu,
  });
}

export function fluxRss(articles) {
  const items = articles
    .slice(0, 30)
    .map(
      (a) => `    <item>
      <title>${echapper(a.titre)}</title>
      <link>${SITE}/blog/${a.slug}</link>
      <guid isPermaLink="true">${SITE}/blog/${a.slug}</guid>
      <pubDate>${a.date.toUTCString()}</pubDate>
      <description>${echapper(a.description)}</description>
    </item>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Conseils KioskPOS</title>
    <link>${SITE}/blog</link>
    <atom:link href="${SITE}/blog/rss.xml" rel="self" type="application/rss+xml"/>
    <description>Borne de commande, heures de pointe et organisation : les conseils de KioskPOS pour les restaurateurs en Suisse.</description>
    <language>fr-CH</language>
${items}
  </channel>
</rss>
`;
}

const BLOC_SITEMAP = / *<!-- blog:debut[\s\S]*?<!-- blog:fin -->\n?/;

export function majSitemap(sitemap, articles) {
  const sans = sitemap.replace(BLOC_SITEMAP, "");
  if (!articles.length) return sans;
  const derniere = new Date(Math.max(...articles.map((a) => (a.maj ?? a.date).getTime())));
  const urls = [
    { loc: `${SITE}/blog`, lastmod: jourIso(derniere) },
    ...articles.map((a) => ({ loc: `${SITE}/blog/${a.slug}`, lastmod: jourIso(a.maj ?? a.date) })),
  ];
  const bloc = [
    "  <!-- blog:debut (généré par outils/blog.mjs) -->",
    ...urls.map((u) => `  <url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><priority>0.6</priority></url>`),
    "  <!-- blog:fin -->",
  ].join("\n");
  return sans.replace("</urlset>", () => `${bloc}\n</urlset>`);
}

const LIENS = {
  "": '<a href="/blog">Conseils</a>', // pied de page et barre du haut
  " ticket": '<li><a href="/blog">Conseils<i></i><span>blog</span></a></li>', // menu « ticket » de l'accueil
};

/** Liens « Conseils » du site : présents seulement quand il y a au moins un article publié. */
export function majLien(page, articles) {
  return page.replace(/<!-- blog:lien( ticket)? -->[\s\S]*?<!-- \/blog:lien -->/g, (_, ou = "") => `<!-- blog:lien${ou} -->${articles.length ? LIENS[ou] : ""}<!-- /blog:lien -->`);
}

// ---------- génération ----------

function ecrireSiChange(chemin, contenu) {
  if (existsSync(chemin) && readFileSync(chemin, "utf8") === contenu) return false;
  writeFileSync(chemin, contenu);
  return true;
}

export function generer() {
  const modele = readFileSync(MODELE, "utf8");
  const { articles, erreurs } = lireArticles();
  for (const e of erreurs) console.warn(`⚠ article ignoré, ${e}`);
  mkdirSync(DOSSIER_BLOG, { recursive: true });

  let changes = 0;
  const attendus = new Set(["index.html"]);
  changes += ecrireSiChange(join(DOSSIER_BLOG, "index.html"), pageListe(modele, articles));
  for (const a of articles) {
    attendus.add(`${a.slug}.html`);
    changes += ecrireSiChange(join(DOSSIER_BLOG, `${a.slug}.html`), pageArticle(modele, a, articles));
  }
  changes += ecrireSiChange(join(DOSSIER_BLOG, "rss.xml"), fluxRss(articles));

  // Article supprimé : on retire sa page (seulement les pages générées par ce script).
  for (const f of readdirSync(DOSSIER_BLOG).filter((f) => f.endsWith(".html") && !attendus.has(f))) {
    const chemin = join(DOSSIER_BLOG, f);
    if (readFileSync(chemin, "utf8").includes(MARQUE_GENEREE)) {
      unlinkSync(chemin);
      changes++;
    }
  }

  for (const f of readdirSync(RACINE).filter((f) => f.endsWith(".html"))) {
    const chemin = join(RACINE, f);
    const page = readFileSync(chemin, "utf8");
    changes += ecrireSiChange(chemin, majLien(page, articles));
  }

  const cheminSitemap = join(RACINE, "sitemap.xml");
  changes += ecrireSiChange(cheminSitemap, majSitemap(readFileSync(cheminSitemap, "utf8"), articles));

  console.log(`Blog : ${articles.length} article(s), ${changes} fichier(s) mis à jour${erreurs.length ? `, ${erreurs.length} ignoré(s)` : ""}.`);
  return { articles, erreurs, changes };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  generer();
}
