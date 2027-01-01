// Outils partagés pour la réservation des démos KioskPOS.
// Les fichiers qui commencent par "_" dans /api ne sont pas des routes publiques sur Vercel.
const crypto = require('crypto');

const TZ = 'Europe/Zurich';
const CONFIG = {
  calendarId: process.env.CALENDAR_ID || 'helloconnector26@gmail.com',
  holidayCalendarId: 'fr.ch#holiday@group.v.calendar.google.com',
  dayStart: 8 * 60,        // 08:00 : début de la démo au plus tôt (le trajet aller peut partir avant)
  dayEnd: 18 * 60,         // 18:00 : fin de la démo au plus tard (le trajet retour peut finir après)
  travel: 45,              // trajet par défaut si l'adresse du client est introuvable
  base: process.env.BASE_ADDRESS || 'Rue Louis-Favre 12, 2017 Boudry, Suisse', // départ et retour
  travelMargin: 10,        // minutes ajoutées au trajet (parking, imprévus)
  travelMin: 15,           // trajet minimum bloqué
  travelMax: 240,          // hors de Suisse : refus au-delà de 4 h de trajet (une adresse suisse n'est jamais refusée)
  travelCap: 345,          // trajet bloqué au plus : avec une démo entre 8 h et 18 h, tout reste dans la même journée
  demo: 45,                // démo chez le client
  step: 30,                // un créneau toutes les 30 minutes
  openDays: [1, 2, 3, 4, 5, 6], // lundi à samedi (0 = dimanche)
  openHolidays: ['2027-01-02'], // jours fériés où l'on fait quand même des démos (2 janvier : férié dans Vaud, pas à Neuchâtel)
  minLeadHours: 18,        // pas de réservation à moins de 18 h
  maxDaysAhead: 30,
};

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

// Jours fériés suisses (calendrier public de Google)
async function holidays(fromDate, toDate) {
  try {
    const q = new URLSearchParams({ timeMin: zurich(fromDate, 0).toISOString(), timeMax: zurich(addDays(toDate, 1), 0).toISOString(), singleEvents: 'true', maxResults: '100' });
    const j = await gcal('/calendars/' + encodeURIComponent(CONFIG.holidayCalendarId) + '/events?' + q);
    // Ferme la journée seulement pour un vrai jour férié (pas une « journée d'observance ») à Neuchâtel ou Vaud.
    return new Set((j.items || []).filter(e => e.start && e.start.date && /^Jour férié/.test(e.description || '') && /Neuchâtel|Vaud/.test(e.description || '')).map(e => e.start.date));
  } catch (e) { return new Set(); }
}

// --- Temps de trajet ---------------------------------------------------------
// Google Maps (Routes API) si GOOGLE_MAPS_API_KEY est défini, sinon OpenStreetMap (gratuit, sans clé).
// Résultat : { minutes, km, source } ; minutes = trajet arrondi aux 5 min, marge comprise.
const travelCache = new Map();
const geoCache = new Map();
const UA = { 'User-Agent': 'KioskPOS-reservation/1.0 (info@kioskpos.ch)', 'Accept-Language': 'fr' };
// Adresse clairement hors de Suisse : code postal à 5 chiffres, ou « , France » à la fin.
// (« Rue de France 10, 2400 Le Locle » est bien en Suisse.)
function isForeign(a) { return /\b\d{5}\b|,\s*france\s*$/i.test(String(a || '')); }
function normAddr(a) { return String(a || '').trim().replace(/\s+/g, ' ').toLowerCase(); }
async function withTimeout(url, opts = {}, ms = 6000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...opts, signal: c.signal }); } finally { clearTimeout(t); }
}
async function googleRoute(from, to) {
  const place = a => ({ address: isForeign(a) || /\b(suisse|schweiz|svizzera|switzerland)\s*$/i.test(a) ? a : a + ', Suisse' });
  const r = await withTimeout('https://routes.googleapis.com/directions/v2:computeRoutes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': process.env.GOOGLE_MAPS_API_KEY, 'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters' },
    body: JSON.stringify({ origin: place(from), destination: place(to), travelMode: 'DRIVE', routingPreference: 'TRAFFIC_UNAWARE', regionCode: 'CH', languageCode: 'fr' }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Google Maps : ' + r.status + ' ' + JSON.stringify(j));
  const route = j.routes && j.routes[0];
  if (!route || !route.duration) return null; // adresse introuvable
  return { seconds: parseInt(route.duration, 10), meters: route.distanceMeters || 0 };
}
// La Suisse d'abord : cherchée en Suisse et en France à la fois, une rue sans ville (« Rue de la Paix 10 »)
// ou même une adresse complète (« Rue de la Gare 3, 1950 Sion ») pouvait être trouvée à l'autre bout de la France,
// et le client était refusé comme « trop loin ».
const NEAR_BORDER = { viewbox: '5.6,48.0,7.7,45.7', bounded: '1' }; // France voisine (Pontarlier, Annemasse…)
async function geocode(address) {
  const key = normAddr(address);
  if (geoCache.has(key)) return geoCache.get(key);
  const tries = [address];
  const npa = String(address).match(/\b\d{4,5}\b.*$/); // repli : NPA + localité
  if (npa && npa[0] !== address) tries.push(npa[0]);
  const areas = isForeign(address) ? [{ countrycodes: 'fr' }] : [{ countrycodes: 'ch,li' }, { countrycodes: 'fr', ...NEAR_BORDER }];
  let hit = null;
  search: for (const area of areas) for (const q of tries) {
    const u = 'https://nominatim.openstreetmap.org/search?' + new URLSearchParams({ q, format: 'json', limit: '1', ...area });
    const r = await withTimeout(u, { headers: UA });
    const j = r.ok ? await r.json() : [];
    if (j[0]) { hit = { lat: +j[0].lat, lon: +j[0].lon }; break search; }
  }
  geoCache.set(key, hit);
  return hit;
}
async function osmRoute(from, to) {
  const [a, b] = await Promise.all([geocode(from), geocode(to)]);
  if (!a || !b) return null;
  const r = await withTimeout(`https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`, { headers: UA });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.routes || !j.routes[0]) throw new Error('OSRM : ' + r.status);
  return { seconds: j.routes[0].duration, meters: j.routes[0].distance };
}
function toBlock(seconds) {
  const raw = seconds / 60 * 1.1 + CONFIG.travelMargin; // +10 % pour la circulation
  return Math.min(CONFIG.travelCap, Math.max(CONFIG.travelMin, Math.ceil(raw / 5) * 5));
}
// Trajet entre deux adresses (en minutes, marge comprise). On considère l'aller et le retour identiques,
// ce qui divise par deux les appels au calcul d'itinéraire.
async function travelBetween(from, to) {
  const a = normAddr(from), b = normAddr(to);
  if (!a || !b) return { minutes: CONFIG.travel, km: null, source: 'défaut' };
  if (a === b) return { minutes: CONFIG.travelMin, km: 0, source: 'même adresse' };
  const key = a < b ? a + '|' + b : b + '|' + a;
  if (travelCache.has(key)) return travelCache.get(key);
  let out;
  try {
    const useGoogle = !!process.env.GOOGLE_MAPS_API_KEY;
    const r = useGoogle ? await googleRoute(from, to) : await osmRoute(from, to);
    out = r ? { minutes: toBlock(r.seconds), km: Math.round(r.meters / 100) / 10, source: useGoogle ? 'Google Maps' : 'OpenStreetMap' }
            : { minutes: CONFIG.travel, km: null, source: 'défaut', notFound: true };
  } catch (e) {
    console.error('Trajet', e.message);
    return { minutes: CONFIG.travel, km: null, source: 'défaut' }; // panne : pas mis en cache
  }
  travelCache.set(key, out);
  return out;
}
// Trajet depuis la maison (sert aussi à refuser les adresses étrangères trop lointaines).
async function travelTime(address) {
  if (!normAddr(address)) return { minutes: CONFIG.travel, km: null, source: 'défaut' };
  const out = { ...(await travelBetween(CONFIG.base, address)) };
  if (isForeign(address) && out.minutes > CONFIG.travelMax) out.tooFar = true;
  return out;
}

// --- Rendez-vous de l'agenda -------------------------------------------------
// Les trajets créés par ce site ("Trajet …" + "Réservé sur kioskpos.ch") ne comptent pas comme des rendez-vous :
// ils sont recalculés à chaque réservation, depuis le rendez-vous précédent et vers le suivant.
const TRIP_RE = /^Trajet\b/;
function isSiteTrip(e) {
  const p = e.extendedProperties && e.extendedProperties.private;
  return !!(p && p.kioskTrip) || (TRIP_RE.test(e.summary || '') && /(?:kiosk|caisse)pos\.ch/i.test(e.description || ''));
}
// Un lieu utilisable pour un trajet (pas un lien de visio).
function placeOf(location) {
  const l = String(location || '').trim();
  if (!l || /https?:\/\/|meet\.google|zoom\.us|teams\.microsoft|^(zoom|teams|google meet|t[ée]l[ée]phone|visio)\b/i.test(l)) return '';
  return l;
}
// Événements de l'agenda entre deux instants :
// appts = rendez-vous minutés { id, start, end, place, summary }, trips = trajets créés par le site,
// allDay = jours bloqués par un événement « journée entière » marqué occupé.
async function calendarEvents(from, to) {
  const appts = [], trips = [], allDay = new Set();
  let pageToken = '';
  for (let page = 0; page < 10; page++) {
    const q = new URLSearchParams({ timeMin: from.toISOString(), timeMax: to.toISOString(), singleEvents: 'true', orderBy: 'startTime', maxResults: '250', timeZone: TZ });
    if (pageToken) q.set('pageToken', pageToken);
    const j = await gcal('/calendars/' + encodeURIComponent(CONFIG.calendarId) + '/events?' + q);
    for (const e of j.items || []) {
      if (e.status === 'cancelled' || e.transparency === 'transparent' || !e.start) continue;
      const me = (e.attendees || []).find(a => a.self);
      if (me && me.responseStatus === 'declined') continue;
      if (e.start.date) { // journée entière
        for (let d = e.start.date; d < (e.end && e.end.date || addDays(e.start.date, 1)); d = addDays(d, 1)) allDay.add(d);
        continue;
      }
      const ev = { id: e.id, start: new Date(e.start.dateTime).getTime(), end: new Date(e.end.dateTime).getTime(), place: placeOf(e.location), summary: e.summary || '' };
      (isSiteTrip(e) ? trips : appts).push(ev);
    }
    pageToken = j.nextPageToken;
    if (!pageToken) break;
  }
  return { appts, trips, allDay };
}

// Cherche si une démo de `demo` minutes peut commencer à `start` (ms), compte tenu des rendez-vous du jour.
// travel(lieu) -> minutes entre ce lieu et le client. Départ : lieu du dernier rendez-vous du jour avant la démo,
// sinon la maison. Après : il faut pouvoir rejoindre le prochain rendez-vous du jour (ou rentrer).
// Renvoie null si impossible, sinon le plan des trajets.
function planSlot(start, dayFrom, dayTo, appts, travel) {
  const end = start + CONFIG.demo * 60000;
  const today = appts.filter(a => a.end > dayFrom && a.start < dayTo);
  if (today.some(a => a.start < end && a.end > start)) return null;
  const before = today.filter(a => a.end <= start), after = today.filter(a => a.start >= end);
  const prev = before.reduce((x, a) => (!x || a.end > x.end ? a : x), null);
  const next = after.reduce((x, a) => (!x || a.start < x.start ? a : x), null);
  // Lieu de départ : le dernier rendez-vous du jour qui a une adresse ; sinon la maison.
  const prevPlace = before.filter(a => a.place).reduce((x, a) => (!x || a.end > x.end ? a : x), null);
  const nextPlace = after.filter(a => a.place).reduce((x, a) => (!x || a.start < x.start ? a : x), null);
  const fromPlace = prevPlace ? prevPlace.place : CONFIG.base;
  const toPlace = nextPlace ? nextPlace.place : CONFIG.base;
  const inMin = travel(fromPlace), outMin = travel(toPlace);
  const leave = start - inMin * 60000, arrive = end + outMin * 60000;
  if (prev && prev.end > leave) return null;   // pas le temps de venir depuis le rendez-vous précédent
  if (next && next.start < arrive) return null; // pas le temps d'arriver au rendez-vous suivant
  return { start, end, leave, arrive, inMin, outMin, from: prevPlace, to: nextPlace, fromPlace, toPlace,
    // Fenêtre où les anciens trajets du site deviennent faux (ils relient les rendez-vous voisins sans passer ici).
    gapFrom: prevPlace ? prevPlace.end : dayFrom, gapTo: nextPlace ? nextPlace.start : dayTo };
}

// Calcule, pour chaque jour, les débuts de démo possibles chez `address`.
// Renvoie { "2026-12-08": { "10:00": plan, ... } } plus les trajets du site (pour la réservation).
async function dayPlans(dates, address) {
  const sorted = dates.slice().sort();
  const from = zurich(sorted[0], 0), to = zurich(addDays(sorted[sorted.length - 1], 1), 0);
  const [cal, hol] = await Promise.all([calendarEvents(from, to), holidays(sorted[0], sorted[sorted.length - 1])]);
  // Trajets nécessaires : maison et chaque lieu de rendez-vous de la période, vers le client.
  const places = [...new Set([CONFIG.base, ...cal.appts.map(a => a.place).filter(Boolean)])];
  const mins = new Map(await Promise.all(places.map(async p => [p, (await travelBetween(p, address)).minutes])));
  const travel = p => mins.get(p) ?? CONFIG.travel;
  const minStart = Date.now() + CONFIG.minLeadHours * 3600000;
  const first = Math.ceil(CONFIG.dayStart / CONFIG.step) * CONFIG.step; // démos à l'heure ou à la demie
  const out = {};
  for (const d of sorted) {
    out[d] = {};
    if (!CONFIG.openDays.includes(weekday(d)) || (hol.has(d) && !CONFIG.openHolidays.includes(d)) || cal.allDay.has(d)) continue;
    const dayFrom = zurich(d, 0).getTime(), dayTo = zurich(addDays(d, 1), 0).getTime();
    for (let t = first; t + CONFIG.demo <= CONFIG.dayEnd; t += CONFIG.step) {
      const plan = planSlot(zurich(d, t).getTime(), dayFrom, dayTo, cal.appts, travel);
      if (!plan || plan.leave < minStart) continue;
      out[d][hhmm(t)] = plan;
    }
  }
  return { plans: out, trips: cal.trips };
}
// Créneaux libres : { "2026-12-08": ["10:00", ...] } (heure de début de la démo)
async function freeSlots(dates, address) {
  const { plans } = await dayPlans(dates, address);
  const out = {};
  for (const d of Object.keys(plans)) out[d] = Object.keys(plans[d]);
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

module.exports = { CONFIG, travelTime, travelBetween, calendarEvents, planSlot, dayPlans, TYPES, TZ, DATE_RE, zurich, hhmm, localDateTime, todayZurich, addDays, weekday, gcal, holidays, freeSlots, send, readJson, esc };
