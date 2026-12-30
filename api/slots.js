// GET /api/slots?from=2026-12-08&days=7&address=...  →  créneaux de démo libres, heure de Zurich,
// en bloquant le temps de trajet réel jusqu'à l'adresse du client, depuis le rendez-vous précédent du jour
// (ou la maison) et jusqu'au rendez-vous suivant.
const { CONFIG, DATE_RE, todayZurich, addDays, freeSlots, travelTime, send } = require('./_lib');
const { L, lang } = require('./_i18n');

module.exports = async (req, res) => {
  let E = L.fr.err;
  if (req.method !== 'GET') return send(res, 405, { error: E.method });
  try {
    const url = new URL(req.url, 'http://x');
    E = L[lang(url.searchParams.get('lang'))].err;
    const today = todayZurich();
    let from = url.searchParams.get('from') || today;
    if (!DATE_RE.test(from) || from < addDays(today, -6)) from = today; // les jours passés reviennent vides
    const days = Math.min(14, Math.max(1, parseInt(url.searchParams.get('days') || '7', 10) || 7));
    const last = addDays(today, CONFIG.maxDaysAhead);
    const dates = [];
    for (let i = 0; i < days; i++) { const d = addDays(from, i); if (d <= last) dates.push(d); }
    const address = (url.searchParams.get('address') || '').slice(0, 160);
    const trip = await travelTime(address);
    if (trip.tooFar) return send(res, 422, { error: E.farMore, fields: { address: E.farField } });
    if (!dates.length) return send(res, 200, { slots: {}, last });
    const slots = await freeSlots(dates, address);
    send(res, 200, { slots, last, demo: CONFIG.demo });
  } catch (e) {
    console.error(e);
    send(res, e.code === 'not_configured' ? 503 : 500, { error: e.code === 'not_configured' ? E.off : E.slots });
  }
};
