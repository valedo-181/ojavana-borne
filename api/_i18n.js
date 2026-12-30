// Textes envoyés aux clients (messages du formulaire et e-mails) en français, espagnol, italien et turc.
// Les notifications à KioskPOS et l'agenda restent en français.
const TYPES_ES = { 'Fast-food': 'Fast-food', 'Snack / kebab': 'Snack / kebab', Burger: 'Hamburguesas', Pizzeria: 'Pizzería', 'Café / boulangerie': 'Café / panadería', Restaurant: 'Restaurante', Autre: 'Otro' };
const TYPES_IT = { 'Fast-food': 'Fast food', 'Snack / kebab': 'Snack bar / kebab', Burger: 'Hamburger', Pizzeria: 'Pizzeria', 'Café / boulangerie': 'Caffè / panetteria', Restaurant: 'Ristorante', Autre: 'Altro' };
const TYPES_TR = { 'Fast-food': 'Fast food', 'Snack / kebab': 'Büfe / kebap', Burger: 'Burger', Pizzeria: 'Pizza', 'Café / boulangerie': 'Kafe / fırın', Restaurant: 'Restoran', Autre: 'Diğer' };

const L = {
  fr: {
    nom: 'français', locale: 'fr-CH', site: 'https://kioskpos.ch', at: ' à ', h: t => t.replace(':', 'h'), type: t => t,
    err: {
      method: 'Méthode non autorisée', data: 'Données illisibles.', check: 'Vérifiez le formulaire.',
      type: 'Choisissez un type d\'établissement.', restaurant: 'Indiquez le nom de l\'établissement.', prenom: 'Indiquez votre prénom.', nom: 'Indiquez votre nom.',
      phone: 'Numéro de téléphone invalide.', email: 'Adresse e-mail invalide.', address: 'Indiquez l\'adresse de l\'établissement.', slot: 'Choisissez un créneau.',
      far: 'Cette adresse est trop loin pour une démo sur place.', farMore: 'Cette adresse est trop loin pour une démo sur place. Écrivez-nous à info@kioskpos.ch, on trouve une solution.', farField: 'Trop loin pour une démo sur place.',
      taken: 'Ce créneau vient d\'être pris. Choisissez-en un autre.', off: 'La réservation en ligne n\'est pas encore activée.',
      failed: 'La réservation n\'a pas pu être enregistrée. Réessayez ou écrivez à info@kioskpos.ch.', slots: 'Impossible de lire les disponibilités pour le moment.',
    },
    mail: {
      subject: w => `Votre démo KioskPOS : ${w}`, title: p => `Merci ${p}, votre démo est réservée.`,
      intro: 'Nous venons chez vous avec la borne pour vous la montrer en vrai.', change: 'Besoin de changer l\'heure ? Répondez simplement à cet e-mail.',
      date: 'Date', duree: 'Durée', lieu: 'Lieu', etab: 'Établissement', minutes: n => `${n} minutes`,
    },
    rappel: {
      subject: h => `Rappel : votre démo KioskPOS aujourd'hui à ${h}`, vous: 'vous', pre: (r, h) => `On arrive chez ${r} à ${h} avec la borne. À tout à l'heure !`,
      reply: (j, h) => `Démo du ${j} à ${h}`, tag: 'Rappel · dans 2 heures', hello: 'Bonjour', see: h => `on se voit à ${h}.`,
      come: r => `Nous arrivons chez ${r} avec la borne KioskPOS pour vous la montrer en vrai.`, quand: 'Quand', today: (j, h) => `Aujourd'hui, ${j} à ${h}`,
      duree: 'Durée', dureeV: n => `${n} minutes, chez vous`, adresse: 'Adresse', tips: 'Pour profiter de la démo',
      tip1: 'Si possible, prévoyez ces 45 minutes en dehors du coup de feu.', tip2: 'Posez toutes vos questions : caisse, paiements, installation, prix.',
      late: 'Un empêchement ou un retard ? Répondez simplement à cet e-mail, on s\'arrange.', btn: 'Prévenir KioskPOS', by: 'KioskPOS par O\'javana',
    },
  },
  es: {
    nom: 'espagnol', locale: 'es-ES', site: 'https://www.kioskpos.ch/es', at: ' a las ', h: t => t, type: t => TYPES_ES[t] || t,
    err: {
      method: 'Método no permitido', data: 'Datos ilegibles.', check: 'Revise el formulario.',
      type: 'Elija un tipo de local.', restaurant: 'Indique el nombre del local.', prenom: 'Indique su nombre.', nom: 'Indique su apellido.',
      phone: 'Número de teléfono no válido.', email: 'Dirección de e-mail no válida.', address: 'Indique la dirección del local.', slot: 'Elija una hora.',
      far: 'Esta dirección está demasiado lejos para una demo en su local.', farMore: 'Esta dirección está demasiado lejos para una demo en su local. Escríbanos a info@kioskpos.ch y buscamos una solución.', farField: 'Demasiado lejos para una demo en su local.',
      taken: 'Esa hora acaba de ocuparse. Elija otra.', off: 'La reserva en línea aún no está activada.',
      failed: 'No se ha podido registrar la reserva. Inténtelo de nuevo o escriba a info@kioskpos.ch.', slots: 'No se pueden leer las horas disponibles por el momento.',
    },
    mail: {
      subject: w => `Su demo KioskPOS: ${w}`, title: p => `Gracias, ${p}. Su demo está reservada.`,
      intro: 'Vamos a su local con el kiosco para que lo vea funcionar de verdad.', change: '¿Necesita cambiar la hora? Responda a este e-mail.',
      date: 'Fecha', duree: 'Duración', lieu: 'Lugar', etab: 'Local', minutes: n => `${n} minutos`,
    },
    rappel: {
      subject: h => `Recordatorio: su demo KioskPOS, hoy a las ${h}`, vous: 'su local', pre: (r, h) => `Llegamos a ${r} a las ${h} con el kiosco. ¡Hasta luego!`,
      reply: (j, h) => `Demo del ${j} a las ${h}`, tag: 'Recordatorio · en 2 horas', hello: 'Hola', see: h => `nos vemos a las ${h}.`,
      come: r => `Vamos a ${r} con el kiosco KioskPOS para que lo vea funcionar de verdad.`, quand: 'Cuándo', today: (j, h) => `Hoy, ${j} a las ${h}`,
      duree: 'Duración', dureeV: n => `${n} minutos, en su local`, adresse: 'Dirección', tips: 'Para aprovechar la demo',
      tip1: 'Si puede, reserve estos 45 minutos fuera de la hora punta.', tip2: 'Haga todas sus preguntas: caja, pagos, instalación, precios.',
      late: '¿Un imprevisto o un retraso? Responda a este e-mail y lo arreglamos.', btn: 'Avisar a KioskPOS', by: 'KioskPOS por O\'javana',
    },
  },
  it: {
    nom: 'italien', locale: 'it-CH', site: 'https://www.kioskpos.ch/it', at: ' alle ', h: t => t, type: t => TYPES_IT[t] || t,
    err: {
      method: 'Metodo non consentito', data: 'Dati illeggibili.', check: 'Controllate il modulo.',
      type: 'Scegliete un tipo di locale.', restaurant: 'Indicate il nome del locale.', prenom: 'Indicate il vostro nome.', nom: 'Indicate il vostro cognome.',
      phone: 'Numero di telefono non valido.', email: 'Indirizzo e-mail non valido.', address: 'Indicate l\'indirizzo del locale.', slot: 'Scegliete un orario.',
      far: 'Questo indirizzo è troppo lontano per una demo sul posto.', farMore: 'Questo indirizzo è troppo lontano per una demo sul posto. Scriveteci a info@kioskpos.ch, troviamo una soluzione.', farField: 'Troppo lontano per una demo sul posto.',
      taken: 'Questo orario è appena stato prenotato. Sceglietene un altro.', off: 'La prenotazione online non è ancora attiva.',
      failed: 'Non è stato possibile registrare la prenotazione. Riprovate o scrivete a info@kioskpos.ch.', slots: 'Al momento non è possibile leggere gli orari disponibili.',
    },
    mail: {
      subject: w => `La vostra demo KioskPOS: ${w}`, title: p => `Grazie ${p}, la vostra demo è prenotata.`,
      intro: 'Veniamo da voi con il totem per mostrarvelo dal vivo.', change: 'Dovete cambiare orario? Rispondete semplicemente a questa e-mail.',
      date: 'Data', duree: 'Durata', lieu: 'Luogo', etab: 'Locale', minutes: n => `${n} minuti`,
    },
    rappel: {
      subject: h => `Promemoria: la vostra demo KioskPOS, oggi alle ${h}`, vous: 'voi', pre: (r, h) => `Arriviamo da ${r} alle ${h} con il totem. A più tardi!`,
      reply: (j, h) => `Demo di ${j} alle ${h}`, tag: 'Promemoria · tra 2 ore', hello: 'Buongiorno', see: h => `ci vediamo alle ${h}.`,
      come: r => `Arriviamo da ${r} con il totem KioskPOS per mostrarvelo dal vivo.`, quand: 'Quando', today: (j, h) => `Oggi, ${j} alle ${h}`,
      duree: 'Durata', dureeV: n => `${n} minuti, da voi`, adresse: 'Indirizzo', tips: 'Per sfruttare al meglio la demo',
      tip1: 'Se possibile, tenete liberi questi 45 minuti fuori dall\'ora di punta.', tip2: 'Fate tutte le vostre domande: cassa, pagamenti, installazione, prezzi.',
      late: 'Un imprevisto o un ritardo? Rispondete a questa e-mail, troviamo una soluzione.', btn: 'Avvisare KioskPOS', by: 'KioskPOS di O\'javana',
    },
  },
  tr: {
    nom: 'turc', locale: 'tr-TR', site: 'https://www.kioskpos.ch/tr', at: ' saat ', h: t => t, type: t => TYPES_TR[t] || t,
    err: {
      method: 'İzin verilmeyen yöntem', data: 'Veriler okunamadı.', check: 'Formu kontrol edin.',
      type: 'İşletme türünü seçin.', restaurant: 'İşletmenin adını yazın.', prenom: 'Adınızı yazın.', nom: 'Soyadınızı yazın.',
      phone: 'Telefon numarası geçersiz.', email: 'E-posta adresi geçersiz.', address: 'İşletmenin adresini yazın.', slot: 'Bir saat seçin.',
      far: 'Bu adres yerinde demo için çok uzak.', farMore: 'Bu adres yerinde demo için çok uzak. info@kioskpos.ch adresine yazın, bir çözüm bulalım.', farField: 'Yerinde demo için çok uzak.',
      taken: 'Bu saat az önce doldu. Başka bir saat seçin.', off: 'Çevrimiçi randevu henüz açık değil.',
      failed: 'Randevu kaydedilemedi. Tekrar deneyin veya info@kioskpos.ch adresine yazın.', slots: 'Uygun saatler şu anda okunamıyor.',
    },
    mail: {
      subject: w => `KioskPOS demonuz: ${w}`, title: p => `Teşekkürler ${p}, demo randevunuz alındı.`,
      intro: 'Kiosku size canlı göstermek için iş yerinize geliyoruz.', change: 'Saati değiştirmek mi istiyorsunuz? Bu e-postayı yanıtlamanız yeterli.',
      date: 'Tarih', duree: 'Süre', lieu: 'Yer', etab: 'İşletme', minutes: n => `${n} dakika`,
    },
    rappel: {
      subject: h => `Hatırlatma: KioskPOS demonuz bugün saat ${h}`, vous: 'iş yeriniz', pre: (r, h) => `Saat ${h}: kioskla birlikte geliyoruz (${r}). Görüşmek üzere!`,
      reply: (j, h) => `Demo: ${j}, saat ${h}`, tag: 'Hatırlatma · 2 saat sonra', hello: 'Merhaba', see: h => `saat ${h} için randevumuz var.`,
      come: r => `KioskPOS kioskunu size canlı göstermek için geliyoruz. Yer: ${r}.`, quand: 'Ne zaman', today: (j, h) => `Bugün, ${j}, saat ${h}`,
      duree: 'Süre', dureeV: n => `${n} dakika, iş yerinizde`, adresse: 'Adres', tips: 'Demodan en iyi şekilde yararlanmak için',
      tip1: 'Mümkünse bu 45 dakikayı yoğun saatlerin dışında ayırın.', tip2: 'Tüm sorularınızı sorun: kasa, ödemeler, kurulum, fiyat.',
      late: 'Bir engel ya da gecikme mi var? Bu e-postayı yanıtlayın, birlikte ayarlayalım.', btn: 'KioskPOS\'a haber ver', by: 'KioskPOS, O\'javana',
    },
  },
};
const lang = v => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(L, v) ? v : 'fr');
const langFromName = n => Object.keys(L).find(k => L[k].nom === n) || 'fr'; // « Langue : turc » dans l'agenda → tr
module.exports = { L, lang, langFromName };
