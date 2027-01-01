// Réservations venues du site CaissePOS (www.caissepos.ch) : même agenda, mêmes règles et même service,
// mais le client reçoit des e-mails CaissePOS qui parlent de la caisse. Le reste de KioskPOS n'utilise pas ce fichier.
const { L } = require('./_i18n');

const TITRE_RE = /^Démo (?:KioskPOS|CaissePOS) · /; // titre d'une démo dans l'agenda, quel que soit le produit
const M = {
  fr: {
    site: 'https://www.caissepos.ch', intro: 'Nous venons chez vous avec la caisse pour vous la montrer en vrai.',
    pre: (r, h) => `On arrive chez ${r} à ${h} avec la caisse. À tout à l'heure !`, come: r => `Nous arrivons chez ${r} avec la caisse CaissePOS pour vous la montrer en vrai.`,
  },
  es: {
    site: 'https://www.caissepos.ch/es', intro: 'Vamos a su local con la caja para que la vea funcionar de verdad.',
    pre: (r, h) => `Llegamos a ${r} a las ${h} con la caja. ¡Hasta luego!`, come: r => `Vamos a ${r} con la caja CaissePOS para que la vea funcionar de verdad.`,
  },
  it: {
    site: 'https://www.caissepos.ch/it', intro: 'Veniamo da voi con la cassa per mostrarvela dal vivo.',
    pre: (r, h) => `Arriviamo da ${r} alle ${h} con la cassa. A più tardi!`, come: r => `Arriviamo da ${r} con la cassa CaissePOS per mostrarvela dal vivo.`,
  },
  tr: {
    site: 'https://www.caissepos.ch/tr', intro: 'Kasayı size canlı göstermek için iş yerinize geliyoruz.',
    pre: (r, h) => `Saat ${h}: kasayla birlikte geliyoruz (${r}). Görüşmek üzere!`, come: r => `CaissePOS kasasını size canlı göstermek için geliyoruz. Yer: ${r}.`,
  },
};
const nom = f => (...a) => f(...a).replace('KioskPOS', 'CaissePOS');
// Les textes de KioskPOS dans la langue du client, avec ceux qui parlent du produit remplacés
const textes = lg => {
  const x = L[lg], m = M[lg];
  return { ...x, site: m.site, type: t => t,
    mail: { ...x.mail, subject: nom(x.mail.subject), intro: m.intro },
    rappel: { ...x.rappel, subject: nom(x.rappel.subject), pre: m.pre, come: m.come, btn: x.rappel.btn.replace('KioskPOS', 'CaissePOS'), by: 'CaissePOS' } };
};

// Mise en page des e-mails : logo, pied et couleurs de CaissePOS
const COULEURS = { 'background:#211634': 'background:#2845E0', 'color:#211634': 'color:#1A2150', '#FFEEBD': '#F5F3EC', '#FFFDF6': '#FFFFFF', '#FFF7DE': '#FFFFFF', '#7556FF': '#2845E0', '#A895FF': '#FFD23C', '#cfc3e6': '#DCE2FF', '#4a3d63': '#50577A', '#FFF8E2': '#F5F6FD', '#f3e3b0': '#DEE1EE', '#5a3fd9': '#2845E0' };
function habiller(html) {
  let h = html
    .replace(/background:#7556FF;color:#fff;font-weight:800;margin-right:10px">K<\/span>Kiosk<b/, 'background:#FFFFFF;color:#2845E0;font-weight:800;margin-right:10px">C</span>Caisse<b')
    .replace(/KioskPOS by O'javana · <a href="mailto:info@kioskpos\.ch" style="color:#FFF7DE">info@kioskpos\.ch<\/a>/, 'CaissePOS · <a href="https://www.caissepos.ch" style="color:#FFF7DE">caissepos.ch</a>')
    .replace(/ style="color:#FFF7DE">kioskpos\.ch<\/a> · <a href="mailto:info@kioskpos\.ch" style="color:#FFF7DE">info@kioskpos\.ch<\/a>/, ' style="color:#FFF7DE">caissepos.ch</a>');
  for (const [a, b] of Object.entries(COULEURS)) h = h.split(a).join(b);
  return h;
}
// Expéditeur : même adresse vérifiée que KioskPOS, au nom de CaissePOS
const expediteur = () => 'CaissePOS <' + ((process.env.MAIL_FROM || '').match(/<([^<>]+)>/) || [0, 'info@kioskpos.ch'])[1] + '>';

module.exports = { TITRE_RE, textes, habiller, expediteur };
