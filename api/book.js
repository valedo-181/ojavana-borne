// POST /api/book  →  réserve une démo dans Google Agenda : trajet aller (depuis le rendez-vous précédent du jour,
// sinon la maison) + 45 min de démo + trajet vers le rendez-vous suivant (sinon retour à la maison),
// puis envoie un e-mail de confirmation au client et une alerte à KioskPOS (si Resend est configuré).
const { CONFIG, TYPES, TZ, DATE_RE, localDateTime, dayPlans, travelTime, gcal, send, readJson, esc } = require('./_lib');
const { L, lang } = require('./_i18n');
const { clean, sendEmail, mailLayout, originRows } = require('./_mail');
const { TITRE_RE, textes, habiller, expediteur } = require('./_caisse');

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const EMAIL_RE = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/;
const PHONE_RE = /^[+0-9 ().\/-]{8,20}$/;

function longDate(d, locale) {
  const [y, m, day] = d.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, day))).replace(',', '');
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return send(res, 405, { error: L.fr.err.method });
  let b;
  try { b = await readJson(req); } catch (e) { return send(res, 400, { error: L.fr.err.data }); }
  if (b.website) return send(res, 200, { ok: true }); // piège à robots

  const caisse = b.produit === 'CaissePOS', produit = caisse ? 'CaissePOS' : 'KioskPOS'; // réservation venue du site CaissePOS
  const lg = lang(b.lang), X = caisse ? textes(lg) : L[lg], E = X.err; // langue du client
  const f = {
    type: clean(b.type, 40), restaurant: clean(b.restaurant, 100), prenom: clean(b.prenom, 60), nom: clean(b.nom, 60),
    phone: clean(b.phone, 20), email: clean(b.email, 120).toLowerCase(), address: clean(b.address, 160), message: clean(b.message, 600),
    date: clean(b.date, 10), time: clean(b.time, 5), source: clean(b.source, 120) || 'Direct ou inconnu',
  };
  const origin = originRows(b.origine);
  const errors = {};
  if (caisse ? f.type.length < 2 : !TYPES.includes(f.type)) errors.type = E.type;
  if (f.restaurant.length < 2) errors.restaurant = E.restaurant;
  if (f.prenom.length < 2) errors.prenom = E.prenom;
  if (f.nom.length < 2) errors.nom = E.nom;
  if (!PHONE_RE.test(f.phone)) errors.phone = E.phone;
  if (!EMAIL_RE.test(f.email)) errors.email = E.email;
  if (f.address.length < 6) errors.address = E.address;
  if (!DATE_RE.test(f.date) || !TIME_RE.test(f.time)) errors.slot = E.slot;
  if (Object.keys(errors).length) return send(res, 422, { error: E.check, fields: errors });

  try {
    // Temps de trajet jusqu'au client, puis : le créneau est-il toujours libre ?
    const trip = await travelTime(f.address);
    if (trip.tooFar) return send(res, 422, { error: E.far, fields: { address: E.farField } });
    const { plans, trips } = await dayPlans([f.date], f.address);
    const plan = (plans[f.date] || {})[f.time];
    if (!plan) return send(res, 409, { error: E.taken });

    const [h, m] = f.time.split(':').map(Number);
    const demoStart = h * 60 + m, goStart = demoStart - plan.inMin, demoEnd = demoStart + CONFIG.demo, backEnd = demoEnd + plan.outMin;
    const who = `${f.prenom} ${f.nom}`;
    const label = (a) => a ? `${a.summary.replace(TITRE_RE, '') || 'rendez-vous'} (${a.place})` : 'la maison (Boudry)';
    const route = (from, to) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent(to)}&travelmode=driving`;
    const details = [
      `Établissement : ${f.restaurant} (${f.type})`, `Adresse : ${f.address}`, `Contact : ${who}`,
      `Téléphone : ${f.phone}`, `E-mail : ${f.email}`, `Langue : ${X.nom}`, f.message ? `Message : ${f.message}` : null,
      `Trajet aller : ${plan.inMin} min depuis ${label(plan.from)}${trip.source === 'défaut' ? ' (adresse non trouvée, durée par défaut, à vérifier)' : ''}`,
      `Itinéraire aller : ${route(plan.fromPlace, f.address)}`,
      `Trajet ensuite : ${plan.outMin} min vers ${label(plan.to)}`,
      `Itinéraire ensuite : ${route(f.address, plan.toPlace)}`,
      '', `Réservé sur ${caisse ? 'caissepos.ch' : 'kioskpos.ch'}`, `Source : ${f.source}`,
      ...origin.map(([k, v]) => `  ${k} : ${v}`),
    ].filter(x => x !== null).join('\n');
    const ev = (start, end, summary, color, extra) => gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events', {
      method: 'POST',
      body: JSON.stringify({ summary, location: f.address, description: details, colorId: color, start: { dateTime: localDateTime(f.date, start), timeZone: TZ }, end: { dateTime: localDateTime(f.date, end), timeZone: TZ }, ...extra }),
    });
    const tripProps = (kind) => ({ extendedProperties: { private: { kioskTrip: kind } } });
    const demo = await ev(demoStart, demoEnd, `Démo ${produit} · ${f.restaurant}`, '9', { reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 60 }] } });
    const nextName = plan.to ? plan.to.summary.replace(TITRE_RE, '') : '';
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

    const whenIn = (x) => `${longDate(f.date, x.locale)}${x.at}${x.h(f.time)}`;
    const rowsIn = (x) => [[x.mail.date, whenIn(x)], [x.mail.duree, x.mail.minutes(CONFIG.demo)], [x.mail.lieu, f.address], [x.mail.etab, `${f.restaurant} (${caisse && x === X && clean(b.typeClient, 40) || x.type(f.type)})`]]
      .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;white-space:nowrap;vertical-align:top">${k}</td><td style="padding:6px 0;font-weight:700">${esc(v)}</td></tr>`).join('');
    const when = whenIn(X), whenFr = whenIn(L.fr); // au client dans sa langue, à KioskPOS en français
    const habit = caisse ? habiller : (h) => h;
    await Promise.all([
      sendEmail(f.email, X.mail.subject(when), habit(mailLayout(X.mail.title(esc(f.prenom)),
        `<p style="margin:0 0 20px;font-size:16px;line-height:1.5">${X.mail.intro}</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px;margin-bottom:24px">${rowsIn(X)}</table>
<p style="margin:0 0 8px;font-size:15px;line-height:1.5">${X.mail.change}</p>`, lg)), undefined, undefined, caisse ? expediteur() : undefined),
      process.env.NOTIFY_EMAIL ? sendEmail(process.env.NOTIFY_EMAIL, `Nouvelle démo${caisse ? ' CaissePOS' : ''} : ${f.restaurant}, ${whenFr}`, habit(mailLayout(`Nouvelle démo${caisse ? ' CaissePOS' : ''} réservée`,
        `<table role="presentation" cellpadding="0" cellspacing="0" style="font-size:15px">${rowsIn(L.fr)}
<tr><td style="padding:6px 12px 6px 0;color:#4a3d63">Contact</td><td style="padding:6px 0;font-weight:700">${esc(who)} · ${esc(f.phone)} · ${esc(f.email)}</td></tr>
<tr><td style="padding:6px 12px 6px 0;color:#4a3d63">Langue</td><td style="padding:6px 0;font-weight:700">${X.nom}</td></tr>
${f.message ? `<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;vertical-align:top">Message</td><td style="padding:6px 0">${esc(f.message)}</td></tr>` : ''}
<tr><td style="padding:6px 12px 6px 0;color:#4a3d63;vertical-align:top">Source</td><td style="padding:6px 0;font-weight:700">${esc(f.source)}</td></tr>
${origin.map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#4a3d63;font-size:13px;vertical-align:top">${esc(k)}</td><td style="padding:2px 0;font-size:13px;word-break:break-all">${esc(v)}</td></tr>`).join('')}</table>`)), f.email) : null,
    ]);

    send(res, 200, { ok: true, date: f.date, time: f.time, when, eventId: demo.id, ...(caisse ? { produit } : {}) });
  } catch (e) {
    console.error(e);
    send(res, e.code === 'not_configured' ? 503 : 500, { error: e.code === 'not_configured' ? E.off : E.failed });
  }
};
