#!/usr/bin/env node
// KioskPOS : allège les pages au moment de la mise en ligne (vercel.json → buildCommand, après outils/blog.mjs).
// Les fichiers du dépôt restent lisibles ; seule la copie mise en ligne est transformée.
//
//   node outils/vitesse.mjs             sur Vercel uniquement (refuse ailleurs, pour ne pas abîmer le dépôt)
//   node outils/vitesse.mjs <dossier>   sur une COPIE du site, pour tester
//
// Sur chaque page KioskPOS (celles qui utilisent css/pied.css) :
//   - styles : les fichiers /css/*.css sont écrits dans la page, rien ne bloque l'affichage ;
//   - scripts : /js/*.js compactés, chargés en « defer », avec ?v=empreinte (gardés un an par le navigateur, voir vercel.json) ;
//   - images : width et height ajoutés ; si la balise a un « sizes », les versions de outils/images.py (dossier l/) sont proposées (srcset).
// Une page, une photo ou un article ajouté plus tard en profite sans rien faire.

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join, dirname, basename, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";

const ESBUILD = "esbuild@0.28.2";
const IGNORES = new Set(["node_modules", "api", "outils", "articles"]);

/** Dimensions d'un JPEG, PNG ou WebP, lues dans l'en-tête du fichier. */
export function dimensions(b) {
  if (b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b.toString("latin1", 8, 12) === "WEBP") {
    const t = b.toString("latin1", 12, 16);
    if (t === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
    if (t === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (t === "VP8L") { const n = b.readUInt32LE(21); return [1 + (n & 0x3fff), 1 + ((n >> 14) & 0x3fff)]; }
  }
  if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i < b.length - 9; ) {
      if (b[i] !== 0xff) return null;
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

/** srcset d'une image du site : ses versions allégées, et l'original s'il est plus large. Vide s'il n'y en a pas. */
export function versions(racine, url) {
  const nom = basename(url).replace(/\.\w+$/, ""), d = join(racine, dirname(url), "l");
  if (!existsSync(d)) return "";
  const l = readdirSync(d).map((f) => [f, f.startsWith(nom + "-") && /^\d+\.webp$/.test(f.slice(nom.length + 1)) ? parseInt(f.slice(nom.length + 1), 10) : 0]).filter((x) => x[1]).sort((a, b) => a[1] - b[1]);
  if (!l.length) return "";
  const s = l.map(([f, w]) => `${dirname(url)}/l/${f} ${w}w`), dim = dimensions(readFileSync(join(racine, url)));
  if (dim && dim[0] > l.at(-1)[1]) s.push(`${url} ${dim[0]}w`);
  return s.join(", ");
}

export function transformer(html, racine, css, empreinte) {
  const locale = (u) => u && /^\/[^/]/.test(u) && existsSync(join(racine, u));
  // Pied de page, cookies et rappel : sous le premier écran, donc juste avant le pied de page ; la page s'affiche sans les attendre.
  const bas = [], pied = html.indexOf('<footer class="pied">');
  if (pied > 0) html = html.replace(/<link rel="stylesheet" href="(\/css\/(?:pied|rappel)\.css)">\n?/g, (t) => (bas.push(t.trim()), ""));
  if (bas.length) html = html.replace('<footer class="pied">', () => bas.join("") + '<footer class="pied">');
  return html
    .replace(/<link rel="stylesheet" href="(\/css\/[\w-]+\.css)">/g, (t, u) => (locale(u) ? `<style>${css(u)}</style>` : t))
    .replace(/<script\b([^>]*?) src="(\/js\/[\w-]+\.js)"([^>]*)>/g, (t, a, u, b) => (locale(u) ? `<script${a} src="${u}?v=${empreinte(u)}"${b}${/\bdefer\b/.test(a + b) ? "" : " defer"}>` : t))
    .replace(/<link rel="preload" as="image" href="([^"]+)"([^>]*\bimagesizes=[^>]*)>/g, (t, u, b) => {
      const s = locale(u) && versions(racine, u);
      return s ? `<link rel="preload" as="image" href="${u}" imagesrcset="${s}"${b}>` : t;
    })
    .replace(/<img\b[^>]*>/g, (t) => {
      const u = (t.match(/ src="([^"]+)"/) || [])[1];
      if (!locale(u)) return t;
      let plus = "";
      if (!/ width=/.test(t) && !/ height=/.test(t)) { const d = dimensions(readFileSync(join(racine, u))); if (d) plus += ` width="${d[0]}" height="${d[1]}"`; }
      if (/ sizes=/.test(t) && !/ srcset=/.test(t)) { const s = versions(racine, u); if (s) plus += ` srcset="${s}"`; }
      // srcset avant src : Safari ne télécharge ainsi qu'une seule version
      return plus ? t.replace(/ src="/, () => `${plus} src="`) : t;
    });
}

function pages(d) {
  return readdirSync(d, { withFileTypes: true }).flatMap((f) =>
    f.name.startsWith(".") || IGNORES.has(f.name) ? [] : f.isDirectory() ? pages(join(d, f.name)) : f.name.endsWith(".html") ? [join(d, f.name)] : []);
}

function principal() {
  if (!process.argv[2] && !process.env.VERCEL) { console.error("À lancer sur une copie du site : node outils/vitesse.mjs <dossier>"); process.exit(1); }
  const racine = process.argv[2] ? resolve(process.argv[2]) : join(dirname(fileURLToPath(import.meta.url)), "..");
  const liste = pages(racine).map((f) => [f, readFileSync(f, "utf8")]).filter(([, h]) => h.includes('href="/css/pied.css"'));
  const tout = liste.map((x) => x[1]).join("\n");
  const utiles = [...new Set([...tout.matchAll(/(?:src|href)="(\/(?:js|css)\/[\w-]+\.(?:js|css))"/g)].map((m) => m[1]))].filter((u) => existsSync(join(racine, u)));
  // Sans esbuild (réseau coupé), le site part quand même, simplement moins compact.
  try {
    execFileSync("npx", ["--yes", ESBUILD, ...utiles.map((u) => "." + u), "--minify", "--charset=utf8", "--outdir=.", "--outbase=.", "--allow-overwrite", "--log-level=warning"], { cwd: racine, stdio: "inherit", timeout: 120000 });
  } catch (e) { console.warn("Vitesse : compactage ignoré (" + e.message.split("\n")[0] + ")"); }
  const memo = {}, lu = (u) => (memo[u] ??= readFileSync(join(racine, u), "utf8").trim());
  const empreinte = (u) => createHash("sha256").update(lu(u)).digest("hex").slice(0, 10);
  for (const [f, h] of liste) writeFileSync(f, transformer(h, racine, lu, empreinte));
  console.log(`Vitesse : ${liste.length} page(s) allégée(s), ${utiles.length} fichier(s) compacté(s).`);
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
