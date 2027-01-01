// E-mails du site (Resend) : envoi, mise en page et origine de la visite. Utilisé par book.js et rappelez-moi.js.
const { TZ } = require('./_lib');

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);

async function sendEmail(to, subject, html, replyTo, idem, from) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { skipped: true };
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', ...(idem ? { 'Idempotency-Key': idem } : {}) },
    body: JSON.stringify({ from: from || process.env.MAIL_FROM || 'KioskPOS <info@kioskpos.ch>', to: [to], subject, html, reply_to: replyTo || process.env.MAIL_REPLY_TO || 'info@kioskpos.ch' }),
  });
  if (!r.ok) console.error('Resend', r.status, await r.text());
  return { ok: r.ok, status: r.status };
}

// Date ISO de la visite d'origine → « 20.12.2026 12:29 » (heure suisse).
function fmtSeen(iso) {
  const d = /^\d{4}-\d{2}-\d{2}T/.test(iso) ? new Date(iso) : null;
  if (!d || isNaN(d)) return '';
  return new Intl.DateTimeFormat('fr-CH', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: TZ }).format(d).replace(',', '');
}

function mailLayout(title, body, lg = 'fr') {
  return `<!doctype html><html lang="${lg}"><body style="margin:0;background:#FFEEBD;font-family:Arial,Helvetica,sans-serif;color:#211634">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFEEBD;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFDF6;border-radius:20px;overflow:hidden">
<tr><td style="background:#211634;padding:24px 32px;color:#FFF7DE;font-size:20px"><span style="display:inline-block;width:32px;height:32px;line-height:32px;text-align:center;border-radius:9px;background:#7556FF;color:#fff;font-weight:800;margin-right:10px">K</span>Kiosk<b style="color:#A895FF">POS</b></td></tr>
<tr><td style="padding:32px"><h1 style="margin:0 0 16px;font-size:24px;line-height:1.2">${title}</h1>${body}</td></tr>
<tr><td style="padding:20px 32px;background:#211634;color:#cfc3e6;font-size:13px">KioskPOS by O'javana · <a href="mailto:info@kioskpos.ch" style="color:#FFF7DE">info@kioskpos.ch</a></td></tr>
</table></td></tr></table></body></html>`;
}

// Origine détaillée de la visite (js/source.js) : liens UTM, clic de pub, site précédent, page d'arrivée.
function originRows(origine) {
  const o = origine && typeof origine === 'object' ? origine : {};
  return [
    ['utm_source', clean(o.utm_source, 100)], ['utm_medium', clean(o.utm_medium, 100)], ['utm_campaign', clean(o.utm_campaign, 100)],
    ['utm_content', clean(o.utm_content, 100)], ['utm_term', clean(o.utm_term, 100)],
    ['Clic Google Ads (gclid)', clean(o.gclid, 3)], ['Clic Facebook/Instagram (fbclid)', clean(o.fbclid, 3)],
    ['Clic TikTok (ttclid)', clean(o.ttclid, 3)],
    ['Site précédent', clean(o.referrer, 200)], ['Page d\'arrivée', clean(o.landing, 200)],
    ['Visite d\'origine', fmtSeen(clean(o.seen, 30))],
  ].filter(([, v]) => v);
}

module.exports = { clean, sendEmail, mailLayout, originRows };
