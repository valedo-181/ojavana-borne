// GET /api/rappels  →  programme l'e-mail de rappel envoyé au client 2 h avant chaque démo du jour.
// Lancé chaque matin par la tâche planifiée Vercel (vercel.json, "crons"), avant 6 h à Zurich.
// Lit les démos du jour dans Google Agenda (titre "Démo KioskPOS · …"), retrouve l'e-mail du client
// dans la description de l'événement, puis programme l'envoi chez Resend (scheduled_at = début - 2 h).
// Chaque rappel programmé est noté sur l'événement (extendedProperties) : jamais deux rappels pour une démo.
// ?test=adresse@exemple.ch&secret=…  →  envoie tout de suite un exemple de rappel à cette adresse.
const { CONFIG, TZ, gcal, send, esc } = require('./_lib');

const BEFORE_MIN = 120;      // rappel 2 h avant la démo
const MIN_NOTICE_MIN = 30;   // si la tâche passe en retard : pas de rappel à moins de 30 min de la démo
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;

function field(desc, label) {
  const m = String(desc || '').match(new RegExp('^' + label + ' : (.+)$', 'm'));
  return m ? m[1].trim() : '';
}
function frTime(date) {
  return new Intl.DateTimeFormat('fr-CH', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date).replace(':', 'h');
}
function frDay(date) {
  return new Intl.DateTimeFormat('fr-CH', { timeZone: TZ, weekday: 'long', day: 'numeric', month: 'long' }).format(date).replace(',', '');
}

// --- Template du rappel ------------------------------------------------------
function reminderMail({ prenom, restaurant, address, start }) {
  const heure = frTime(start), jour = frDay(start);
  const subject = `Rappel : votre démo KioskPOS aujourd'hui à ${heure}`;
  const pre = `On arrive chez ${restaurant || 'vous'} à ${heure} avec la borne. À tout à l'heure !`;
  const mailto = 'mailto:info@kioskpos.ch?subject=' + encodeURIComponent(`Démo du ${jour} à ${heure}`);
  const tip = (n, t) => `<tr><td style="padding:0 12px 12px 0;vertical-align:top"><span style="display:inline-block;width:26px;height:26px;line-height:26px;border-radius:50%;background:#FFEEBD;color:#211634;font-weight:800;font-size:13px;text-align:center">${n}</span></td><td style="padding:3px 0 12px;font-size:15px;line-height:1.5;color:#211634">${t}</td></tr>`;
  const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#FFEEBD;font-family:'Bricolage Grotesque',Arial,Helvetica,sans-serif;color:#211634">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFEEBD;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFDF6;border-radius:20px;overflow:hidden">
<tr><td style="background:#211634;padding:22px 32px;color:#FFF7DE;font-size:20px"><span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:9px;background:#7556FF;color:#fff;font-weight:800;margin-right:10px">K</span>Kiosk<b style="color:#A895FF">POS</b></td></tr>
<tr><td style="background:#211634;padding:8px 32px 34px">
  <div style="font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#A895FF;font-weight:700;margin-bottom:10px">Rappel · dans 2 heures</div>
  <div style="font-size:30px;line-height:1.15;color:#FFF7DE;font-weight:800">Bonjour ${esc(prenom || '')}${prenom ? ',' : ''}<br>on se voit à ${heure}.</div>
</td></tr>
<tr><td style="padding:30px 32px 6px">
  <p style="margin:0 0 22px;font-size:16px;line-height:1.55">Nous arrivons chez <b>${esc(restaurant || 'vous')}</b> avec la borne KioskPOS pour vous la montrer en vrai, sur votre propre carte.</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFF8E2;border-radius:14px;border:1px solid #f3e3b0">
    <tr><td style="padding:18px 20px 6px;font-size:13px;color:#4a3d63">Quand</td></tr>
    <tr><td style="padding:0 20px 14px;font-size:20px;font-weight:800;color:#211634">Aujourd'hui, ${esc(jour)} à ${heure}</td></tr>
    <tr><td style="padding:0 20px 6px;font-size:13px;color:#4a3d63">Durée</td></tr>
    <tr><td style="padding:0 20px 14px;font-size:16px;font-weight:700">${CONFIG.demo} minutes, chez vous</td></tr>
    <tr><td style="padding:0 20px 6px;font-size:13px;color:#4a3d63">Adresse</td></tr>
    <tr><td style="padding:0 20px 18px;font-size:16px;font-weight:700">${esc(address || '')}</td></tr>
  </table>
  <p style="margin:26px 0 14px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#5a3fd9;font-weight:700">Pour profiter de la démo</p>
  <table role="presentation" cellpadding="0" cellspacing="0">
    ${tip(1, 'Gardez votre carte (vos menus et vos prix) sous la main.')}
    ${tip(2, 'Si possible, prévoyez ces 45 minutes en dehors du coup de feu.')}
    ${tip(3, 'Posez toutes vos questions : caisse, paiements, installation, prix.')}
  </table>
</td></tr>
<tr><td style="padding:12px 32px 32px">
  <p style="margin:0 0 16px;font-size:15px;line-height:1.5">Un empêchement ou un retard ? Répondez simplement à cet e-mail, on s'arrange.</p>
  <a href="${mailto}" style="display:inline-block;background:#7556FF;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:13px 22px;border-radius:999px">Prévenir KioskPOS</a>
</td></tr>
<tr><td style="padding:20px 32px;background:#211634;color:#cfc3e6;font-size:13px;line-height:1.5">KioskPOS par O'javana · <a href="https://kioskpos.ch" style="color:#FFF7DE">kioskpos.ch</a> · <a href="mailto:info@kioskpos.ch" style="color:#FFF7DE">info@kioskpos.ch</a></td></tr>
</table></td></tr></table></body></html>`;
  const text = [
    `Bonjour ${prenom || ''},`, '',
    `Petit rappel : nous arrivons chez ${restaurant || 'vous'} aujourd'hui à ${heure} avec la borne KioskPOS.`, '',
    `Quand : aujourd'hui, ${jour} à ${heure}`, `Durée : ${CONFIG.demo} minutes, chez vous`, `Adresse : ${address || ''}`, '',
    'Pour profiter de la démo :', '1. Gardez votre carte (vos menus et vos prix) sous la main.',
    '2. Si possible, prévoyez ces 45 minutes en dehors du coup de feu.', '3. Posez toutes vos questions : caisse, paiements, installation, prix.', '',
    'Un empêchement ou un retard ? Répondez simplement à cet e-mail.', '', 'KioskPOS par O\'javana · kioskpos.ch · info@kioskpos.ch',
  ].join('\n');
  return { subject, html, text };
}

async function resend(payload, idempotencyKey) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'KioskPOS <info@kioskpos.ch>', reply_to: process.env.MAIL_REPLY_TO || 'info@kioskpos.ch', ...payload }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Resend ' + r.status + ' ' + JSON.stringify(j));
  return j.id;
}

function authorized(req, url) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // sans secret : sans danger, chaque démo n'a qu'un rappel
  return req.headers.authorization === 'Bearer ' + secret || url.searchParams.get('secret') === secret;
}

module.exports = async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (!authorized(req, url)) return send(res, 401, { error: 'Non autorisé' });
  if (!process.env.RESEND_API_KEY) return send(res, 503, { error: 'RESEND_API_KEY manquant' });

  // Exemple envoyé tout de suite (pour voir la template)
  const test = url.searchParams.get('test');
  if (test) {
    if (!process.env.CRON_SECRET || !EMAIL_RE.test(test)) return send(res, 400, { error: 'Test : CRON_SECRET et une adresse valide requis.' });
    const m = reminderMail({ prenom: 'Carlos', restaurant: 'Pizzaphone', address: 'Rue de l\'Église 77, 1680 Romont', start: new Date(Date.now() + BEFORE_MIN * 60000) });
    const id = await resend({ to: [test], subject: '[Exemple] ' + m.subject, html: m.html, text: m.text });
    return send(res, 200, { ok: true, test: id });
  }

  try {
    const now = Date.now();
    const q = new URLSearchParams({ timeMin: new Date(now).toISOString(), timeMax: new Date(now + 24 * 3600000).toISOString(), singleEvents: 'true', orderBy: 'startTime', q: 'Démo KioskPOS', maxResults: '50' });
    const j = await gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events?' + q);
    const done = [];
    for (const ev of j.items || []) {
      if (ev.status === 'cancelled' || !/^Démo KioskPOS/.test(ev.summary || '') || !ev.start || !ev.start.dateTime) continue;
      const priv = (ev.extendedProperties && ev.extendedProperties.private) || {};
      if (priv.rappelMail || /Rappel e-mail programmé/.test(ev.description || '')) { done.push({ event: ev.id, skipped: 'déjà programmé' }); continue; }
      const email = field(ev.description, 'E-mail').toLowerCase();
      if (!EMAIL_RE.test(email)) { done.push({ event: ev.id, skipped: 'pas d\'e-mail' }); continue; }
      const start = new Date(ev.start.dateTime);
      let sendAt = new Date(start.getTime() - BEFORE_MIN * 60000);
      if (sendAt.getTime() < now + 60000) {
        if (start.getTime() - now < MIN_NOTICE_MIN * 60000) { done.push({ event: ev.id, skipped: 'trop tard' }); continue; }
        sendAt = null; // tâche en retard : envoi immédiat
      }
      const m = reminderMail({
        prenom: field(ev.description, 'Contact').split(/\s+/)[0],
        restaurant: field(ev.description, 'Établissement').replace(/\s*\([^)]*\)\s*$/, '') || (ev.summary || '').split('·')[1]?.trim(),
        address: ev.location || field(ev.description, 'Adresse'), start,
      });
      const id = await resend({ to: [email], subject: m.subject, html: m.html, text: m.text, ...(sendAt ? { scheduled_at: sendAt.toISOString() } : {}), tags: [{ name: 'type', value: 'rappel_demo' }] }, 'rappel-' + ev.id);
      await gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events/' + encodeURIComponent(ev.id), {
        method: 'PATCH', body: JSON.stringify({ extendedProperties: { private: { ...priv, rappelMail: id } } }),
      });
      done.push({ event: ev.id, email: id, at: sendAt ? sendAt.toISOString() : 'maintenant' });
    }
    send(res, 200, { ok: true, rappels: done });
  } catch (e) {
    console.error(e);
    send(res, 500, { error: e.message });
  }
};
