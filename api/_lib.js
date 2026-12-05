// Outils partagés pour la réservation des démos KioskPOS.
// Les fichiers qui commencent par "_" dans /api ne sont pas des routes publiques sur Vercel.
const crypto = require('crypto');

const TZ = 'Europe/Zurich';
const CONFIG = {
  calendarId: process.env.CALENDAR_ID || 'helloconnector26@gmail.com',
  holidayCalendarId: 'fr.ch#holiday@group.v.calendar.google.com',
  dayStart: 9 * 60,        // 09:00 : début du trajet aller au plus tôt
  dayEnd: 18 * 60,         // 18:00 : fin du trajet retour au plus tard
  travel: 45,              // trajet aller et retour
  demo: 45,                // démo chez le client
  step: 30,                // un créneau toutes les 30 minutes
  openDays: [1, 2, 3, 4, 5, 6], // lundi à samedi (0 = dimanche)
  minLeadHours: 18,        // pas de réservation à moins de 18 h
  maxDaysAhead: 30,
};
const BLOCK = CONFIG.travel + CONFIG.demo + CONFIG.travel; // 135 min

const TYPES = ['Fast-food', 'Snack / kebab', 'Burger', 'Pizzeria', 'Café / boulangerie', 'Restaurant', 'Autre'];

// --- Fuseau horaire -------------------------------------------------------
// Décalage (en minutes) de Europe/Zurich par rapport à UTC à un instant donné.
function tzOffset(date) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(date).reduce((a, x) => (a[x.type] = x.value, a), {});
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return (asUTC - date.getTime()) / 60000;
}
// "2026-12-08" + minutes depuis minuit (heure de Zurich) -> Date (instant UTC)
function zurich(dateStr, minutes) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, 0, minutes);
  let t = guess - tzOffset(new Date(guess)) * 60000;
  t = guess - tzOffset(new Date(t)) * 60000; // second passage pour les changements d'heure
  return new Date(t);
}
function hhmm(min) { return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }
function localDateTime(dateStr, min) { return dateStr + 'T' + hhmm(min) + ':00'; }
function weekday(dateStr) { const [y, m, d] = dateStr.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); }
function todayZurich() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date()); }
function addDays(dateStr, n) { const [y, m, d] = dateStr.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); }
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// --- Google (compte de service, sans dépendance) ---------------------------
let cachedToken = null;
function b64url(x) { return Buffer.from(x).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'); }
function serviceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT;
  if (!raw) throw Object.assign(new Error('GOOGLE_SERVICE_ACCOUNT manquant'), { code: 'not_configured' });
  const sa = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
  return { email: sa.client_email, key: sa.private_key };
}
async function googleToken() {
  if (cachedToken && cachedToken.exp > Date.now() + 60000) return cachedToken.token;
  const sa = serviceAccount();
  const now = Math.floor(Date.now() / 1000);
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: sa.email, scope: 'https://www.googleapis.com/auth/calendar', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(sa.key);
  const jwt = head + '.' + claim + '.' + b64url(sig);
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=' + jwt });
  const j = await r.json();
  if (!r.ok) throw new Error('Jeton Google refusé : ' + JSON.stringify(j));
  cachedToken = { token: j.access_token, exp: Date.now() + j.expires_in * 1000 };
  return cachedToken.token;
}
async function gcal(path, opts = {}) {
  const token = await googleToken();
  const r = await fetch('https://www.googleapis.com/calendar/v3' + path, { ...opts, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Google Agenda : ' + r.status + ' ' + JSON.stringify(j));
  return j;
}

// Périodes occupées entre deux instants
async function busyBetween(from, to) {
  const j = await gcal('/freeBusy', { method: 'POST', body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), timeZone: TZ, items: [{ id: CONFIG.calendarId }] }) });
  const cal = j.calendars && j.calendars[CONFIG.calendarId];
  if (!cal) throw new Error('Agenda introuvable');
  if (cal.errors && cal.errors.length) throw new Error('Agenda non partagé avec le compte de service : ' + JSON.stringify(cal.errors));
  return (cal.busy || []).map(b => [new Date(b.start).getTime(), new Date(b.end).getTime()]);
}
// Jours fériés suisses (calendrier public de Google)
async function holidays(fromDate, toDate) {
  try {
    const q = new URLSearchParams({ timeMin: zurich(fromDate, 0).toISOString(), timeMax: zurich(addDays(toDate, 1), 0).toISOString(), singleEvents: 'true', maxResults: '100' });
    const j = await gcal('/calendars/' + encodeURIComponent(CONFIG.holidayCalendarId) + '/events?' + q);
    // Ferme la journée seulement pour un vrai jour férié (pas une « journée d'observance ») à Neuchâtel ou Vaud.
    return new Set((j.items || []).filter(e => e.start && e.start.date && /^Jour férié/.test(e.description || '') && /Neuchâtel|Vaud/.test(e.description || '')).map(e => e.start.date));
  } catch (e) { return new Set(); }
}

// Créneaux libres pour une liste de jours : { "2026-12-08": ["09:45", ...] } (heure de début de la démo)
async function freeSlots(dates) {
  const sorted = dates.slice().sort();
  const from = zurich(sorted[0], 0), to = zurich(addDays(sorted[sorted.length - 1], 1), 0);
  const [busy, hol] = await Promise.all([busyBetween(from, to), holidays(sorted[0], sorted[sorted.length - 1])]);
  const minStart = Date.now() + CONFIG.minLeadHours * 3600000;
  const out = {};
  for (const d of sorted) {
    out[d] = [];
    if (!CONFIG.openDays.includes(weekday(d)) || hol.has(d)) continue;
    for (let s = CONFIG.dayStart; s + BLOCK <= CONFIG.dayEnd; s += CONFIG.step) {
      const a = zurich(d, s).getTime(), b = zurich(d, s + BLOCK).getTime();
      if (a < minStart) continue;
      if (busy.some(([x, y]) => x < b && y > a)) continue;
      out[d].push(hhmm(s + CONFIG.travel));
    }
  }
  return out;
}

// --- Petites aides HTTP ----------------------------------------------------
function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = []; let size = 0;
  for await (const c of req) { size += c.length; if (size > 20000) throw new Error('trop grand'); chunks.push(c); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

module.exports = { CONFIG, BLOCK, TYPES, TZ, DATE_RE, zurich, hhmm, localDateTime, todayZurich, addDays, weekday, gcal, busyBetween, freeSlots, send, readJson, esc };
