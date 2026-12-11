// Stato applicativo condiviso e costanti di presentazione (etichette, colori,
// icone) legate alle tabelle anagrafiche del database.
window.Lapos = window.Lapos || {};

(function () {
  Lapos.state = {
    ref: { metodi: [], tipiPagamento: [], valute: [], tags: [], tipiTag: [] },
    movimenti: [],
    filtri: { from: '', to: '', tipo: '', metodo: '', q: '' },
    presetAttivo: 'tutto',

    // L'elenco movimenti restituisce i tag come semplici nomi: qui si
    // recupera la loro categoria (tipo) dall'anagrafica già caricata, per
    // poterci scegliere sopra un'icona coerente.
    tagInfo(nome) {
      return Lapos.state.ref.tags.find((t) => t.nome === nome) || { nome, tipo: null };
    },
  };

  // I "nome" delle tipologie in tabella tipi_pagamento sono in minuscolo
  // (spesa / entrata / capitale iniziale): qui la sola mappatura per la UI.
  Lapos.constants = {
    TIPO_LABEL: {
      spesa: 'Uscita',
      entrata: 'Entrata',
      'capitale iniziale': 'Capitale iniziale',
      trasferimento: 'Trasferimento',
    },
    TIPO_BADGE_CLASS: {
      spesa: 'badge-uscita',
      entrata: 'badge-entrata',
      'capitale iniziale': 'badge-capitale',
      trasferimento: 'badge-trasferimento',
    },
    TIPO_IMPORTO_CLASS: {
      spesa: 'importo-uscita',
      entrata: 'importo-entrata',
      'capitale iniziale': 'importo-capitale',
      trasferimento: 'importo-trasferimento',
    },
    METODO_ICONE: {
      Contanti: '💵',
      Intesa: '🏦',
      PayPal: '🅿️',
      Revolut: '💳',
      Altro: '✦',
    },

    // Icona di un tag in base al suo nome (parola chiave) e, in mancanza di
    // un match specifico, alla sua categoria (tag.tipo, es. "Luogo"). I tag
    // sono testo libero deciso dall'utente: qui si cerca di indovinare
    // un'icona sensata, non una mappa esaustiva.
    TAG_ICONE_PAROLA_CHIAVE: [
      { match: /cibo|ristorante|pizza|bar\b|caffè|cena|pranzo|colazione|supermercato|spesa alimentare/i, icona: '🍕' },
      { match: /viaggio|vacanz|volo|aereo|hotel|albergo/i, icona: '✈️' },
      { match: /trasport|benzina|treno|autobus|\bbus\b|taxi|metro|\bauto\b|macchina/i, icona: '🚌' },
      { match: /\bcasa\b|affitto|mutuo|bolletta|bollette|utenz/i, icona: '🏠' },
      { match: /lavoro|stipendio|ufficio/i, icona: '💼' },
      { match: /salute|farmac|medic|dottore|dentista/i, icona: '💊' },
      { match: /regal|compleanno/i, icona: '🎁' },
      { match: /sport|palestra|calcio/i, icona: '⚽' },
      { match: /music|concert/i, icona: '🎵' },
      { match: /comics|fumett/i, icona: '📖' },
      { match: /libr|scuola|universit|corso/i, icona: '📚' },
      { match: /film|cinema|netflix|streaming|gioco|videogioc/i, icona: '🎮' },
      { match: /animal|gatto|cane|veterinari/i, icona: '🐾' },
      { match: /abbigliament|vestit|scarpe|shopping/i, icona: '🛍️' },
    ],

    // Fallback in base alla categoria del tag (tabella tipi_tag) quando il
    // nome non suggerisce nulla di più specifico.
    TAG_ICONE_TIPO: {
      Luogo: '📍',
      Evento: '🎉',
      Categoria: '🏷️',
    },

    iconaMetodo(nome) {
      return Lapos.constants.METODO_ICONE[nome] || '✦';
    },

    labelTipo(nome) {
      return Lapos.constants.TIPO_LABEL[nome] || nome;
    },

    // tag = { nome, tipo }
    iconaTag(tag) {
      const nome = (tag && tag.nome) || '';
      const perParola = Lapos.constants.TAG_ICONE_PAROLA_CHIAVE.find((r) => r.match.test(nome));
      if (perParola) return perParola.icona;
      if (tag && tag.tipo && Lapos.constants.TAG_ICONE_TIPO[tag.tipo]) return Lapos.constants.TAG_ICONE_TIPO[tag.tipo];
      return '✦';
    },
  };
})();
