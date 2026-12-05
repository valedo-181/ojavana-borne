// GET /api/slots?from=2026-12-08&days=7  →  créneaux de démo libres, heure de Zurich
const { CONFIG, DATE_RE, todayZurich, addDays, freeSlots, send } = require('./_lib');

module.exports = async (req, res) => {
  if (req.method !== 'GET') return send(res, 405, { error: 'Méthode non autorisée' });
  try {
    const url = new URL(req.url, 'http://x');
    const today = todayZurich();
    let from = url.searchParams.get('from') || today;
    if (!DATE_RE.test(from) || from < addDays(today, -6)) from = today; // les jours passés reviennent vides
    const days = Math.min(14, Math.max(1, parseInt(url.searchParams.get('days') || '7', 10) || 7));
    const last = addDays(today, CONFIG.maxDaysAhead);
    const dates = [];
    for (let i = 0; i < days; i++) { const d = addDays(from, i); if (d <= last) dates.push(d); }
    if (!dates.length) return send(res, 200, { slots: {}, last });
    const slots = await freeSlots(dates);
    send(res, 200, { slots, last, demo: CONFIG.demo });
  } catch (e) {
    console.error(e);
    send(res, e.code === 'not_configured' ? 503 : 500, { error: e.code === 'not_configured' ? 'La réservation en ligne n\'est pas encore activée.' : 'Impossible de lire les disponibilités pour le moment.' });
  }
};
