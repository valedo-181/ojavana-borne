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

// Icônes : Lucide (licence ISC), comme sur le reste du site ; broche, sushi et fenêtre du food truck dessinés dans le même style.
const METIERS = [
  { re: /kebab/, classe: "", page: "/borne-de-commande-kebab", nom: "Kebab",
    icone: '<path d="M12 2v3M12 19v3M7.5 5h9a1 1 0 0 1 1 1.2l-2.3 12a1 1 0 0 1-1 .8H9.8a1 1 0 0 1-1-.8L6.5 6.2a1 1 0 0 1 1-1.2zM7.3 9.7l9.4-1.4M8.2 14.3l7.6-1.2"/>' },
  { re: /pizz/, classe: "m-pizzeria", page: "/borne-de-commande-pizzeria", nom: "Pizzeria",
    icone: '<path d="m12 14-1 1"/><path d="m13.75 18.25-1.25 1.42"/><path d="M17.775 5.654a15.68 15.68 0 0 0-12.121 12.12"/><path d="M18.8 9.3a1 1 0 0 0 2.1 7.7"/><path d="M21.964 20.732a1 1 0 0 1-1.232 1.232l-18-5a1 1 0 0 1-.695-1.232A19.68 19.68 0 0 1 15.732 2.037a1 1 0 0 1 1.232.695z"/>' },
  { re: /tacos|poulet/, classe: "m-tacos", page: "/borne-de-commande-poulet-frit-tacos", nom: "Poulet frit et tacos",
    icone: '<path d="M15.4 15.63a7.875 6 135 1 1 6.23-6.23 4.5 3.43 135 0 0-6.23 6.23"/><path d="m8.29 12.71-2.6 2.6a2.5 2.5 0 1 0-1.65 4.65A2.5 2.5 0 1 0 8.7 18.3l2.59-2.59"/>' },
  { re: /burger|fast-?food/, classe: "m-burger", page: "/borne-de-commande-burger-fast-food", nom: "Burger et fast-food",
    icone: '<path d="M12 16H4a2 2 0 1 1 0-4h16a2 2 0 1 1 0 4h-4.25"/><path d="M5 12a2 2 0 0 1-2-2 9 7 0 0 1 18 0 2 2 0 0 1-2 2"/><path d="M5 16a2 2 0 0 0-2 2 3 3 0 0 0 3 3h12a3 3 0 0 0 3-3 2 2 0 0 0-2-2"/><path d="m6.67 12 6.13 4.6a2 2 0 0 0 2.8-.4l3.15-4.2"/>' },
  { re: /sushi|asiati/, classe: "m-sushi", page: "/borne-de-commande-sushi-asiatique", nom: "Sushi et restaurant asiatique",
    icone: '<path d="M2.5 13c0-4 4.200-7 9.5-7s9.5 3 9.5 7c0 1-.9 1.5-1.800 1.200-4.900-1.5-10.5-1.5-15.400 0-.9.3-1.800-.2-1.800-1.200z"/><path d="M5 14.5V16a3 3 0 0 0 3 3h8a3 3 0 0 0 3-3v-1.5"/><path d="m9.5 6.3-2 3.700M14 6.3 12.200 10M18 8l-1.3 2.5"/>' },
  { re: /boulangerie|tea-?room/, classe: "m-boulangerie", page: "/borne-de-commande-boulangerie-tea-room", nom: "Boulangerie et tea-room",
    icone: '<path d="M10.2 18H4.774a1.5 1.5 0 0 1-1.352-.97 11 11 0 0 1 .132-6.487"/><path d="M18 10.2V4.774a1.5 1.5 0 0 0-.97-1.352 11 11 0 0 0-6.486.132"/><path d="M18 5a4 3 0 0 1 4 3 2 2 0 0 1-2 2 10 10 0 0 0-5.139 1.42"/><path d="M5 18a3 4 0 0 0 3 4 2 2 0 0 0 2-2 10 10 0 0 1 1.42-5.14"/><path d="M8.709 2.554a10 10 0 0 0-6.155 6.155 1.5 1.5 0 0 0 .676 1.626l9.807 5.42a2 2 0 0 0 2.718-2.718l-5.42-9.807a1.5 1.5 0 0 0-1.626-.676"/>' },
  { re: /food-?truck/, classe: "m-truck", page: "/borne-de-commande-food-truck", nom: "Food truck",
    icone: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/><path d="M5 8h6v4H5z"/>' },
  { re: /\b(bar|cafe)\b/, classe: "m-bar", page: "/borne-de-commande-bar-cafe", nom: "Bar et café",
    icone: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>' },
  { re: /plage|camping|estival/, classe: "m-plage", page: "/borne-de-commande-restaurant-plage-camping", nom: "Plage et camping",
    icone: '<path d="M13 8c0-2.76-2.46-5-5.5-5S2 5.24 2 8h2l1-1 1 1h4"/><path d="M13 7.14A5.82 5.82 0 0 1 16.5 6c3.04 0 5.5 2.24 5.5 5h-3l-1-1-1 1h-3"/><path d="M5.89 9.71c-2.15 2.15-2.3 5.47-.35 7.43l4.24-4.25.7-.7.71-.71 2.12-2.12c-1.95-1.96-5.27-1.8-7.42.35"/><path d="M11 15.5c.5 2.5-.17 4.5-1 6.5h4c2-5.5-.5-12-1-14"/>' },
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

// ---------- appels à réserver dans le texte ----------
// Chaque article, présent ou à venir, reçoit ces blocs automatiquement : rien à écrire dans le JSON.
// Un avec photo après l'introduction, un second vers le milieu si l'article est long ; le formulaire est à la fin (#demo).

const appelTexte = (titre, texte, photo = "") => `<aside class="cta-b" aria-label="Réserver une démo gratuite">
<div>
<p class="cta-titre">${titre}</p>
<p>${texte}</p>
<a class="btn i-next" href="#demo">Réserver ma démo gratuite</a>
</div>${photo}
</aside>
`;
const APPEL_DEBUT = appelTexte(
  "Voyez la borne tourner chez vous.",
  "On vient avec la borne dans votre restaurant. 45\u00a0minutes, gratuit et sans engagement.",
  '\n<img src="/img/produit-curtis.jpg" width="675" height="900" alt="Borne de commande installée chez Curtis, à Courtelary" loading="lazy" decoding="async" sizes="(max-width:560px) 86vw, 237px">',
);
const APPEL_MILIEU = appelTexte(
  "Testez-la comme vos clients.",
  "On regarde aussi votre espace, votre carte et vos heures de pointe. 45\u00a0minutes chez vous, gratuit et sans engagement.",
);

/** Place les appels juste avant un titre h2, jamais au milieu d'une explication. */
export function avecAppels(html) {
  const places = [...html.matchAll(/<h2\b/g)].map((m) => m.index);
  const debut = places.find((i) => texteBrut(html.slice(0, i)));
  if (debut === undefined) {
    // Article sans sous-titre : après le premier paragraphe.
    const fin = html.indexOf("</p>");
    return fin < 0 ? `${html}\n${APPEL_DEBUT}` : `${html.slice(0, fin + 4)}\n${APPEL_DEBUT}${html.slice(fin + 4)}`;
  }
  // Le milieu : le titre le plus proche de la moitié du texte, à deux sections au moins du premier appel et de la fin.
  const candidats = places.slice(places.indexOf(debut) + 2, -1);
  const ecart = (i) => Math.abs(i - html.length / 2);
  const milieu = candidats.length ? candidats.reduce((a, b) => (ecart(b) < ecart(a) ? b : a)) : html.length;
  return html.slice(0, debut) + APPEL_DEBUT + html.slice(debut, milieu) + (candidats.length ? APPEL_MILIEU : "") + html.slice(milieu);
}

// ---------- partage sur les réseaux sociaux ----------
// De simples liens, sans script ni cookie des réseaux : rien n'est envoyé à Facebook, LinkedIn… avant le clic.
// Instagram n'offre aucun lien de partage web : sur téléphone, le bouton ouvre le menu de partage de l'appareil
// (Instagram y figure) ; sur ordinateur, il copie le lien (voir js/partage.js).

const ICONES = {
  whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M13.4 22v-9.1h3.1l.5-3.6h-3.6V7.1c0-1 .3-1.7 1.8-1.7H17V2.2C16.7 2.1 15.6 2 14.3 2c-2.8 0-4.6 1.7-4.6 4.800v2.500H6.600v3.600h3.100V22z"/></svg>',
  linkedin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077"/></svg>',
  lien: '<svg class="p-lien" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.700M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg><svg class="p-ok" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.500L19 7.5"/></svg>',
};

export function partage(url, titre, fin = false) {
  const u = encodeURIComponent(url);
  const lien = (cle, nom, href) => `<li><a class="p-${cle}" href="${echapper(href)}" target="_blank" rel="noopener" aria-label="Partager sur ${nom} (nouvel onglet)" title="${nom}">${ICONES[cle]}<span>${nom}</span></a></li>`;
  const bouton = (cle, nom, libelle, action) => `<li hidden><button type="button" class="p-${cle}" data-action="${action}" aria-label="${libelle}" title="${nom}">${ICONES[cle]}<span>${nom}</span></button></li>`;
  return `<div class="partage${fin ? " partage-fin" : ""}" data-partage data-url="${echapper(url)}" data-titre="${echapper(titre)}">
${fin ? '<h2 class="partage-titre">Cet article peut aider un collègue ?</h2>' : '<p class="partage-titre">Partager</p>'}
<ul>
${lien("whatsapp", "WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${titre}\n${url}`)}`)}
${lien("facebook", "Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`)}
${lien("linkedin", "LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`)}
${bouton("instagram", "Instagram", "Partager sur Instagram", "instagram")}
${bouton("lien", "Copier le lien", "Copier le lien de l'article", "copier")}
</ul>
<p class="partage-info" role="status"></p>
</div>`;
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
    ? `<div class="shot"><img src="${echapper(imageLocale(a.image))}" alt="" ${une ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" sizes="(max-width:980px) 108vw, ${une ? 843 : 640}px"></div>`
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

// Barre défilante (js/bandeau.js), sur la liste et au bas de chaque article.
const choixMetiers = `<section class="metiers-b" aria-label="La borne pour votre cuisine">
<div class="wrap m-tete"><h2>La borne pour votre cuisine.</h2>
<button class="m-pause" type="button" aria-pressed="false" aria-label="Mettre le défilement en pause" hidden><i></i></button></div>
<div class="m-vue" data-vitesse="40"><div class="m-piste"><ul>
${METIERS.map((m) => `<li${m.classe ? ` class="${m.classe}"` : ' class="m-base"'}><a href="${m.page}" draggable="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${m.icone}</svg>${m.nom}</a></li>`).join("\n")}
</ul></div></div>
</section>`;

const appel = `<section class="appel-b">
<div class="wrap">
<h2>Voyez la borne chez vous.</h2>
<p class="lead">Une démo de 45 minutes dans votre restaurant, partout en Suisse. Gratuite et sans engagement.</p>
<a class="btn i-next" href="/reserver">Réserver ma démo gratuite</a>
</div>
</section>`;

const COCHE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';

// Fin d'article : le même formulaire que sur les pages par métier, sans changer de page.
const reservation = `<section id="demo">
<div class="wrap book-grid">
<div>
<h2>Démo gratuite de la borne : <em>on vient chez vous.</em></h2>
<ul class="check">
${[
  "Une démo de 45 minutes dans votre restaurant, à l'heure que vous choisissez.",
  "On regarde votre espace, votre carte et vos heures de pointe.",
  "Vous testez la borne comme vos clients le feront.",
  "Gratuit et sans engagement.",
].map((t) => `<li>${COCHE}${t}</li>`).join("\n")}
</ul>
</div>
<div class="book">
<iframe id="bookFrame" src="/reserver?embed=1" title="Réserver une démo : formulaire et calendrier" loading="lazy"></iframe>
<noscript><a class="btn" href="/reserver">Je réserve ma démo</a></noscript>
</div>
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
    RESERVER: "/reserver",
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
    ? `\n<figure class="shot photo-b"><img src="${echapper(imageLocale(a.image))}" alt="${echapper(a.imageAlt)}" fetchpriority="high" decoding="async" sizes="(max-width:820px) 92vw, 720px"></figure>`
    : "";
  const maj = a.maj ? ` · mis à jour le <time datetime="${jourIso(a.maj)}">${formatDate.format(a.maj)}</time>` : "";
  const contenu = `<article class="article-b">
<header class="hero-metier" id="top">
<div class="wrap">
<p class="crumbs"><a href="/">Accueil</a> › <a href="/blog">Conseils</a></p>
<h1>${echapper(typo(a.titre))}</h1>
<p class="sub">${echapper(a.description)}</p>
<p class="meta-b">Par l'équipe KioskPOS · <time datetime="${jourIso(a.date)}">${formatDate.format(a.date)}</time>${maj} · ${a.minutes} min de lecture</p>
${partage(url, a.titre)}
</div>
</header>
<div class="wrap lecture-b">
<aside class="cote-b">
${sommaire}
</aside>
<div class="corps-b">${photo}
${avecAppels(html)}${metier ? `\n<p class="suite-b"><a href="${metier.page}"><span>À voir aussi</span>La borne de commande pour ${metier.nom.charAt(0).toLowerCase()}${metier.nom.slice(1)}</a></p>` : ""}
${partage(url, a.titre, true)}
</div>
</div>
</article>

${reservation}

${choixMetiers}${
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
    RESERVER: "#demo",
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
