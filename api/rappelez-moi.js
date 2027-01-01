// POST /api/rappelez-moi  →  formulaire « Rappelez-moi » (nom et téléphone) : alerte immédiate par e-mail à KioskPOS.
// L'e-mail est la seule trace de la demande : s'il ne part pas, le visiteur voit une erreur, jamais une fausse confirmation.
const crypto = require('crypto');
const { TZ, send, readJson, esc } = require('./_lib');
const { L, lang } = require('./_i18n');
const { clean, sendEmail, mailLayout, originRows } = require('./_mail');

const MAX_PER_HOUR = 20; // garde-fou contre les abus, par instance
// Moments proposés par le formulaire (mêmes heures que dans reserver.html).
const QUAND = { matin: 'Matin (9h–11h)', 'entre-services': 'Entre les services (14h30–17h30)' };
let recent = [];

function sameSite(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch (e) { return false; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée' });
  if (!sameSite(req)) return send(res, 403, { error: 'Origine refusée' });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { error: 'Données illisibles.' }); }
  if (!b || typeof b !== 'object') return send(res, 400, { error: 'Données illisibles.' });
  if (b.website) return send(res, 200, { ok: true }); // piège à robots

  const X = L[lang(b.lang)];
  const nom = clean(b.nom, 80), phone = clean(b.phone, 20), digits = phone.replace(/\D/g, '');
  const quand = Object.hasOwn(QUAND, b.quand) ? QUAND[b.quand] : '';
  const fields = {};
  if (nom.length < 2) fields.nom = X.err.nom;
  if (!/^[+0-9 ().\/-]+$/.test(phone) || digits.length < 9 || digits.length > 15) fields.phone = X.err.phone;
  if (Object.keys(fields).length) return send(res, 422, { error: X.err.check, fields });

  const to = process.env.NOTIFY_EMAIL;
  if (!to || !process.env.RESEND_API_KEY) { console.error('Rappel : RESEND_API_KEY ou NOTIFY_EMAIL manquant'); return send(res, 503, { error: 'Alerte non configurée.' }); }
  const now = Date.now();
  recent = recent.filter(t => now - t < 3600000);
  if (recent.length >= MAX_PER_HOUR) return send(res, 429, { error: 'Trop de demandes.' });
  recent.push(now);

  const when = new Intl.DateTimeFormat('fr-CH', { timeZone: TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(now);
  const row = (k, v) => `<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-weight:700;word-break:break-word">${esc(v)}</td></tr>`;
  const small = ([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#4a3d63;font-size:13px;vertical-align:top">${esc(k)}</td><td style="padding:2px 0;font-size:13px;word-break:break-all">${esc(v)}</td></tr>`;
  const tel = (phone.startsWith('+') ? '+' : '') + digits;
  const html = mailLayout(`${esc(nom)} veut être rappelé(e)`,
    `<p style="margin:0 0 24px"><a href="tel:${tel}" style="display:inline-block;padding:16px 24px;border-radius:16px;background:#211634;color:#fff;font-size:18px;font-weight:700;text-decoration:none">Appeler le ${esc(phone)}</a></p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px">${row('À appeler', quand || 'Pas de préférence')}${row('Demandé', when)}${row('Langue', X.nom)}${row('Page', clean(b.page, 120) || 'inconnue')}${row('Source', clean(b.source, 120) || 'Direct ou inconnu')}${originRows(b.origine).map(small).join('')}</table>`);
  // Même personne, même heure : un seul e-mail, même si elle touche deux fois le bouton.
  const idem = 'rappel-' + crypto.createHash('sha256').update(`${digits}|${nom.toLowerCase()}|${quand}|${Math.floor(now / 3600000)}`).digest('hex').slice(0, 40);
  try {
    const r = await sendEmail(to, `À rappeler${quand ? ' ' + quand.replace(/^./, c => c.toLowerCase()) : ''} : ${nom}, ${phone}`, html, undefined, idem);
    if (!r.ok && r.status !== 409) return send(res, 502, { error: 'Alerte non envoyée.' }); // 409 : déjà partie
    send(res, 200, { ok: true });
  } catch (e) {
    console.error(e);
    send(res, 502, { error: 'Alerte non envoyée.' });
  }
};
