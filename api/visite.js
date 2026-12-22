// POST /api/visite  →  prévient KioskPOS par e-mail quand un restaurant ouvre un lien de prospection
// (utm_medium=prospection, voir js/visite.js). Au plus un e-mail par restaurant, par canal et par jour :
// la clé d'idempotence de Resend (valable 24 h) écarte les doublons, même entre deux appareils.
const { TZ, send, readJson, esc } = require('./_lib');

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+){0,9}$/;
const CHANNELS = { whatsapp: 'WhatsApp', email: 'e-mail' };
const BOT_RE = /bot|crawl|spider|preview|facebookexternalhit|whatsapp\/|headless|curl|python/i;
const MAX_PER_HOUR = 20; // garde-fou contre les abus, par instance
// Noms qu'on ne peut pas retrouver depuis le lien (apostrophes, sigles).
const NAMES = { 'lotantik-montreux': "L'Otantik Montreux", 'alis-pizza-kebab': "Ali's Pizza Kebab", 'tam-kebab': 'TAM Kebab' };

let recent = [];

// "antep-kebab-27" → "Antep Kebab 27"
function nameOf(slug) {
  return NAMES[slug] || slug.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ');
}
function sameSite(req) {
  try { return new URL(req.headers.origin).host === req.headers.host; } catch (e) { return false; }
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée' });
  if (!sameSite(req)) return send(res, 403, { error: 'Origine refusée' });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { error: 'Données illisibles.' }); }
  const campaign = String((b && b.campaign) || ''), source = String((b && b.source) || '');
  if (campaign.length > 60 || !SLUG_RE.test(campaign) || !Object.hasOwn(CHANNELS, source)) return send(res, 422, { error: 'Lien inconnu.' });
  if (BOT_RE.test(req.headers['user-agent'] || '')) return send(res, 200, { ok: true });

  const key = process.env.RESEND_API_KEY, to = process.env.NOTIFY_EMAIL;
  if (!key || !to) return send(res, 503, { error: 'Alerte non configurée.' });
  const now = Date.now();
  recent = recent.filter(t => now - t < 3600000);
  if (recent.length >= MAX_PER_HOUR) return send(res, 429, { error: 'Trop de demandes.' });
  recent.push(now);

  const name = nameOf(campaign), channel = CHANNELS[source];
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(now);
  const when = new Intl.DateTimeFormat('fr-CH', { timeZone: TZ, day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(now);
  const text = `${name} vient d'ouvrir kioskpos.ch depuis votre message ${channel} (${when}).\n\nC'est le bon moment pour l'appeler.\n\nLe lien a pu être transféré : la personne n'est pas forcément le patron.`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': `visite-${source}-${campaign}-${day}` },
      body: JSON.stringify({
        from: process.env.MAIL_FROM || 'KioskPOS <info@kioskpos.ch>', to: [to], subject: `${name} a ouvert le site`, text,
        html: `<div style="font-family:Arial,Helvetica,sans-serif;color:#211634;font-size:16px;line-height:1.5">${text.split('\n\n').map(p => `<p>${esc(p)}</p>`).join('')}</div>`,
      }),
    });
    // 409 : cette alerte est déjà partie aujourd'hui.
    if (!r.ok && r.status !== 409) { console.error('Resend', r.status, await r.text()); return send(res, 502, { error: 'Alerte non envoyée.' }); }
    send(res, 200, { ok: true });
  } catch (e) {
    console.error(e);
    send(res, 502, { error: 'Alerte non envoyée.' });
  }
};
