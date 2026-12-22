// POST /api/book  →  réserve une démo dans Google Agenda : trajet aller (depuis le rendez-vous précédent du jour,
// sinon la maison) + 45 min de démo + trajet vers le rendez-vous suivant (sinon retour à la maison),
// puis envoie un e-mail de confirmation au client et une alerte à KioskPOS (si Resend est configuré).
const { CONFIG, TYPES, TZ, DATE_RE, localDateTime, dayPlans, travelTime, gcal, send, readJson, esc } = require('./_lib');

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const PHONE_RE = /^[+0-9 ().\/-]{8,20}$/;
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

function frDate(d) {
  const [y, m, day] = d.split('-').map(Number);
  return new Intl.DateTimeFormat('fr-CH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, day))).replace(',', '');
}

async function sendEmail(to, subject, html, replyTo) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { skipped: true };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'KioskPOS <info@kioskpos.ch>', to: [to], subject, html, reply_to: replyTo || process.env.MAIL_REPLY_TO || 'info@kioskpos.ch' }),
  });
  if (!r.ok) console.error('Resend', r.status, await r.text());
  return { ok: r.ok };
}

// Date ISO de la visite d'origine → « 20.12.2026 12:29 » (heure suisse).
function fmtSeen(iso) {
  const d = /^\d{4}-\d{2}-\d{2}T/.test(iso) ? new Date(iso) : null;
  if (!d || isNaN(d)) return '';
  return new Intl.DateTimeFormat('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(d).replace(',', '');
}

function mailLayout(title, body) {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#FFEEBD;font-family:Arial,Helvetica,sans-serif;color:#211634">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFEEBD;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFDF6;border-radius:20px;overflow:hidden">
<tr><td style="background:#211634;padding:24px 32px;color:#FFF7DE;font-size:20px"><span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:9px;background:#7556FF;color:#fff;font-weight:800;margin-right:10px">K</span>Kiosk<b style="color:#A895FF">POS</b></td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 16px;font-size:24px;line-height:1.2">${title}</h1>${body}</td></tr>
<tr><td style="padding:20px 32px;background:#211634;color:#cfc3e6;font-size:13px">KioskPOS by O'javana · <a href="mailto:info@kioskpos.ch" style="color:#FFF7DE">info@kioskpos.ch</a></td></tr>
</table></td></tr></table></body></html>`;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: 'Méthode non autorisée' });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { error: 'Données illisibles.' }); }
  if (b.website) return send(res, 200, { ok: true }); // piège à robots

  const f = {
    type: clean(b.type, 40), restaurant: clean(b.restaurant, 100), prenom: clean(b.prenom, 60), nom: clean(b.nom, 60),
    phone: clean(b.phone, 20), email: clean(b.email, 120).toLowerCase(), address: clean(b.address, 160), message: clean(b.message, 600),
    date: clean(b.date, 10), time: clean(b.time, 5), source: clean(b.source, 120) || 'Direct ou inconnu',
  };
  // Origine détaillée de la visite (js/source.js) : liens UTM, clic de pub, site précédent, page d'arrivée.
  const o = b.origine && typeof b.origine === 'object' ? b.origine : {};
  const originRows = [
    ['utm_source', clean(o.utm_source, 100)], ['utm_medium', clean(o.utm_medium, 100)], ['utm_campaign', clean(o.utm_campaign, 100)],
    ['utm_content', clean(o.utm_content, 100)], ['utm_term', clean(o.utm_term, 100)],
    ['Clic Google Ads (gclid)', clean(o.gclid, 3)], ['Clic Facebook/Instagram (fbclid)', clean(o.fbclid, 3)],
    ['Clic TikTok (ttclid)', clean(o.ttclid, 3)],
    ['Site précédent', clean(o.referrer, 200)], ['Page d\'arrivée', clean(o.landing, 200)],
    ['Visite d\'origine', fmtSeen(clean(o.seen, 30))],
  ].filter(([, v]) => v);
  const errors = {};
  if (!TYPES.includes(f.type)) errors.type = 'Choisissez un type d\'établissement.';
  if (f.restaurant.length < 2) errors.restaurant = 'Indiquez le nom de l\'établissement.';
  if (f.prenom.length < 2) errors.prenom = 'Indiquez votre prénom.';
  if (f.nom.length < 2) errors.nom = 'Indiquez votre nom.';
  if (!PHONE_RE.test(f.phone)) errors.phone = 'Numéro de téléphone invalide.';
  if (!EMAIL_RE.test(f.email)) errors.email = 'Adresse e-mail invalide.';
  if (f.address.length < 6) errors.address = 'Indiquez l\'adresse de l\'établissement.';
  if (!DATE_RE.test(f.date) || !TIME_RE.test(f.time)) errors.slot = 'Choisissez un créneau.';
  if (Object.keys(errors).length) return send(res, 422, { error: 'Vérifiez le formulaire.', fields: errors });

  try {
    // Temps de trajet jusqu'au client, puis : le créneau est-il toujours libre ?
    const trip = await travelTime(f.address);
    if (trip.tooFar) return send(res, 422, { error: 'Cette adresse est trop loin pour une démo sur place.', fields: { address: 'Trop loin pour une démo sur place.' } });
    const { plans, trips } = await dayPlans([f.date], f.address);
    const plan = (plans[f.date] || {})[f.time];
    if (!plan) return send(res, 409, { error: 'Ce créneau vient d\'être pris. Choisissez-en un autre.' });

    const [h, m] = f.time.split(':').map(Number);
    const demoStart = h * 60 + m, goStart = demoStart - plan.inMin, demoEnd = demoStart + CONFIG.demo, backEnd = demoEnd + plan.outMin;
    const who = `${f.prenom} ${f.nom}`;
    const label = (a) => a ? `${a.summary.replace(/^Démo KioskPOS · /, '') || 'rendez-vous'} (${a.place})` : 'la maison (Boudry)';
    const route = (from, to) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=driving`;
    const details = [
      `Établissement : ${f.restaurant} (${f.type})`, `Adresse : ${f.address}`, `Contact : ${who}`,
      `Téléphone : ${f.phone}`, `E-mail : ${f.email}`, f.message ? `Message : ${f.message}` : null,
      `Trajet aller : ${plan.inMin} min depuis ${label(plan.from)}${trip.source === 'défaut' ? ' (adresse non trouvée, durée par défaut, à vérifier)' : ''}`,
      `Itinéraire aller : ${route(plan.fromPlace, f.address)}`,
      `Trajet ensuite : ${plan.outMin} min vers ${label(plan.to)}`,
      `Itinéraire ensuite : ${route(f.address, plan.toPlace)}`,
      '', 'Réservé sur kioskpos.ch', `Source : ${f.source}`,
      ...originRows.map(([k, v]) => `  ${k} : ${v}`),
    ].filter(x => x !== null).join('\n');
    const ev = (start, end, summary, color, extra) => gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events', {
      method: 'POST',
      body: JSON.stringify({ summary, location: f.address, description: details, colorId: color, start: { dateTime: localDateTime(f.date, start), timeZone: TZ }, end: { dateTime: localDateTime(f.date, end), timeZone: TZ }, ...extra }),
    });
    const tripProps = (kind) => ({ extendedProperties: { private: { kioskTrip: kind } } });
    const demo = await ev(demoStart, demoEnd, `Démo KioskPOS · ${f.restaurant}`, '9', { reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 60 }] } });
    const nextName = plan.to ? plan.to.summary.replace(/^Démo KioskPOS · /, '') : '';
    await Promise.all([
      ev(goStart, demoStart, `Trajet aller (${plan.inMin} min) · ${f.restaurant}`, '8', { reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 15 }] }, ...tripProps('aller') }),
      plan.to
        ? ev(demoEnd, backEnd, `Trajet (${plan.outMin} min) · ${f.restaurant} → ${nextName}`, '8', { reminders: { useDefault: false }, ...tripProps('suite') })
        : ev(demoEnd, backEnd, `Trajet retour (${plan.outMin} min) · ${f.restaurant}`, '8', { reminders: { useDefault: false }, ...tripProps('retour') }),
    ]);
    // Les anciens trajets du site entre le rendez-vous précédent et le suivant (ex. retour à la maison après
    // la démo précédente, aller depuis la maison vers la démo suivante) passent maintenant par cette démo.
    const stale = trips.filter(t => t.start >= plan.gapFrom && t.end <= plan.gapTo);
    await Promise.all(stale.map(t => gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events/' + encodeURIComponent(t.id), { method: 'DELETE' })
      .catch(e => console.error('Suppression trajet', t.id, e.message))));

    const when = `${frDate(f.date)} à ${f.time.replace(':', 'h')}`;
    const rows = [['Date', when], ['Durée', `${CONFIG.demo} minutes`], ['Lieu', f.address], ['Établissement', `${f.restaurant} (${f.type})`]]
      .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:6px 0;font-weight:700">${esc(v)}</td></tr>`).join('');
    await Promise.all([
      sendEmail(f.email, `Votre démo KioskPOS : ${when}`, mailLayout(`Merci ${esc(f.prenom)}, votre démo est réservée.`,
        `<p style="margin:0 0 20px;font-size:16px;line-height:1.5">Nous venons chez vous avec la borne pour vous la montrer sur votre propre carte.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;margin-bottom:24px">${rows}</table>
<p style="margin:0 0 8px;font-size:15px;line-height:1.5">Besoin de changer l'heure ? Répondez simplement à cet e-mail.</p>`)),
      process.env.NOTIFY_EMAIL ? sendEmail(process.env.NOTIFY_EMAIL, `Nouvelle démo : ${f.restaurant}, ${when}`, mailLayout('Nouvelle démo réservée',
        `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px">${rows}
<tr><td style="padding:6px 12px 6px 0;color:#4a3d63">Contact</td><td style="padding:6px 0;font-weight:700">${esc(who)} · ${esc(f.phone)} · ${esc(f.email)}</td></tr>
${f.message ? `<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;vertical-align:top">Message</td><td style="padding:6px 0">${esc(f.message)}</td></tr>` : ''}
<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;vertical-align:top">Source</td><td style="padding:6px 0;font-weight:700">${esc(f.source)}</td></tr>
${originRows.map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#4a3d63;font-size:13px;vertical-align:top">${esc(k)}</td><td style="padding:2px 0;font-size:13px;word-break:break-all">${esc(v)}</td></tr>`).join('')}</table>`), f.email) : null,
    ]);

    send(res, 200, { ok: true, date: f.date, time: f.time, when, eventId: demo.id });
  } catch (e) {
    console.error(e);
    send(res, e.code === 'not_configured' ? 503 : 500, { error: e.code === 'not_configured' ? 'La réservation en ligne n\'est pas encore activée.' : 'La réservation n\'a pas pu être enregistrée. Réessayez ou écrivez à info@kioskpos.ch.' });
  }
};
