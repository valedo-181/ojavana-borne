// POST /api/rappelez-moi  →  formulaire « Rappelez-moi » (nom, téléphone, établissement facultatif) : alerte immédiate par e-mail à KioskPOS
// et événement « À rappeler » dans Google Agenda, marqué « Disponible » : il ne bloque jamais une démo (calendarEvents l'ignore).
// Si ni l'e-mail ni l'agenda ne marchent, le visiteur voit une erreur, jamais une fausse confirmation.
const crypto = require('crypto');
const { CONFIG, TZ, zurich, hhmm, localDateTime, todayZurich, addDays, weekday, holidays, gcal, send, readJson, esc } = require('./_lib');
const { L, lang } = require('./_i18n');
const { clean, sendEmail, mailLayout, originRows } = require('./_mail');

const MAX_PER_HOUR = 20; // garde-fou contre les abus, par instance
// Moments proposés par le formulaire (mêmes heures que dans reserver.html).
const QUAND = {
  matin: { nom: 'Matin (9h–11h)', de: 9 * 60, a: 11 * 60 },
  'entre-services': { nom: 'Entre les services (14h30–17h30)', de: 14 * 60 + 30, a: 17 * 60 + 30 },
};
const RESTE = 30; // minutes : aujourd'hui compte encore s'il reste au moins ce temps dans le créneau
let recent = [];

// Nom lisible de la page d'où vient la demande, dans les 4 langues (adresses : voir SLUG dans build.py).
const PAGES = [
  [/^\/(es|it|tr)?\/?$/, 'Accueil'], [/reserver/, 'Page de réservation'], [/keba[bp]/, 'Kebab'], [/pizz/, 'Pizzeria'], [/burg/, 'Burger et fast-food'],
  [/sus[hi]/, 'Sushi et asiatique'], [/tacos/, 'Poulet frit et tacos'], [/food-truck/, 'Food truck'], [/boulangerie|panaderia|panetteria|firin/, 'Boulangerie et tea-room'],
  [/plage|playa|spiaggia|plaj/, 'Plage et camping'], [/-bar-/, 'Bar et café'], [/prix|precio|prezzo|fiyat/, 'Prix de la borne'],
];
function nomPage(p) {
  const x = PAGES.find(([r]) => r.test(p));
  return x ? `${x[1]} (${p})` : p;
}

function sameSite(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch (e) { return false; }
}

// Prochain jour ouvert (lundi à samedi, hors jours fériés) où ce créneau n'est pas déjà passé.
async function jourRappel(creneau, now) {
  const today = todayZurich(), feries = await holidays(today, addDays(today, 14));
  for (let i = 0; i <= 14; i++) {
    const d = addDays(today, i);
    if (!CONFIG.openDays.includes(weekday(d)) || (feries.has(d) && !CONFIG.openHolidays.includes(d))) continue;
    if (zurich(d, creneau.a - RESTE).getTime() >= now) return d;
  }
  return addDays(today, 1);
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée' });
  if (!sameSite(req)) return send(res, 403, { error: 'Origine refusée' });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { error: 'Données illisibles.' }); }
  if (!b || typeof b !== 'object') return send(res, 400, { error: 'Données illisibles.' });
  if (b.website) return send(res, 200, { ok: true }); // piège à robots

  const X = L[lang(b.lang)];
  // La fenêtre de l'icône envoie prénom et nom séparés ; l'option du formulaire de démo, un seul champ.
  const prenom = clean(b.prenom, 60), famille = clean(b.nom, 80), nom = [prenom, famille].filter(Boolean).join(' '), etab = clean(b.etablissement, 80);
  const phone = clean(b.phone, 20), digits = phone.replace(/\D/g, '');
  const quand = Object.hasOwn(QUAND, b.quand) ? QUAND[b.quand].nom : '';
  const fields = {};
  if (b.prenom !== undefined && prenom.length < 2) fields.prenom = X.err.prenom || X.err.nom;
  if (famille.length < 2) fields.nom = X.err.nom;
  if (!/^[+0-9 ().\/-]+$/.test(phone) || digits.length < 9 || digits.length > 15) fields.phone = X.err.phone;
  if (Object.keys(fields).length) return send(res, 422, { error: X.err.check, fields });

  const qui = nom + (etab ? ` (${etab})` : '');
  const now = Date.now();
  recent = recent.filter(t => now - t < 3600000);
  if (recent.length >= MAX_PER_HOUR) return send(res, 429, { error: 'Trop de demandes.' });
  recent.push(now);

  const when = new Intl.DateTimeFormat('fr-CH', { timeZone: TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(now);
  const row = (k, v) => `<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-weight:700;word-break:break-word">${esc(v)}</td></tr>`;
  const small = ([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#4a3d63;font-size:13px;vertical-align:top">${esc(k)}</td><td style="padding:2px 0;font-size:13px;word-break:break-all">${esc(v)}</td></tr>`;
  const tel = (phone.startsWith('+') ? '+' : '') + digits;
  const page = nomPage(clean(b.page, 120)) || 'inconnue', bouton = b.bouton === 'icone' ? 'Icône de téléphone' : 'Formulaire de démo, « Rappelez-moi »', source = clean(b.source, 120) || 'Direct ou inconnu', origin = originRows(b.origine);
  // Même personne, même heure : un seul e-mail et un seul événement, même si elle touche deux fois le bouton.
  const cle = crypto.createHash('sha256').update(`${digits}|${nom.toLowerCase()}|${quand}|${Math.floor(now / 3600000)}`).digest('hex').slice(0, 40);

  // Agenda : sans choix, le prochain matin.
  const creneau = quand ? QUAND[b.quand] : QUAND.matin;
  let agenda = '';
  try {
    const d = await jourRappel(creneau, now);
    const at = (min) => ({ dateTime: localDateTime(d, min), timeZone: TZ });
    await gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events', {
      method: 'POST',
      body: JSON.stringify({
        id: 'rappel' + cle, summary: `À rappeler : ${qui}, ${phone}`, start: at(creneau.de), end: at(creneau.a), colorId: '5',
        transparency: 'transparent', reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 0 }] },
        description: [...(etab ? [`Établissement : ${etab}`] : []), `Téléphone : ${phone}`, `Moment choisi : ${quand || 'pas de préférence'}`, `Langue : ${X.nom}`, `Demandé : ${when}`, `Page : ${page}`, `Bouton : ${bouton}`, `Source : ${source}`,
          ...origin.map(([k, v]) => `  ${k} : ${v}`), '', 'Marqué « Disponible » : ne bloque pas les démos.'].join('\n'),
      }),
    }).catch(e => { if (!/Google Agenda : 409/.test(e.message)) throw e; }); // 409 : déjà inscrit
    const jour = new Intl.DateTimeFormat('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')).replace(',', '');
    agenda = `${jour}, ${hhmm(creneau.de)}–${hhmm(creneau.a)}`;
  } catch (e) { console.error('Rappel, agenda :', e.message); }

  const html = mailLayout(`${esc(nom)} veut être rappelé(e)`,
    `<p style="margin:0 0 24px"><a href="tel:${tel}" style="display:inline-block;padding:16px 24px;border-radius:16px;background:#211634;color:#fff;font-size:18px;font-weight:700;text-decoration:none">Appeler le ${esc(phone)}</a></p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px">${row('À appeler', quand || 'Pas de préférence')}${etab ? row('Établissement', etab) : ''}${row('Agenda', agenda || 'Non inscrit (agenda indisponible)')}${row('Demandé', when)}${row('Langue', X.nom)}${row('Page', page)}${row('Bouton', bouton)}${row('Source', source)}${origin.map(small).join('')}</table>`);
  let mail = false;
  try {
    const to = process.env.NOTIFY_EMAIL;
    const r = to ? await sendEmail(to, `À rappeler${quand ? ' ' + quand.replace(/^./, c => c.toLowerCase()) : ''} : ${qui}, ${phone}`, html, undefined, 'rappel-' + cle) : {};
    mail = !!r.ok || r.status === 409; // 409 : déjà parti
  } catch (e) { console.error('Rappel, e-mail :', e.message); }
  if (!mail && !agenda) return send(res, 502, { error: 'Demande non enregistrée.' });
  send(res, 200, { ok: true });
};
