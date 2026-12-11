// Validazione dei dati in ingresso per la creazione/modifica di un movimento.

function isValidDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function isValidTime(str) {
  return typeof str === 'string' && /^([01]\d|2[0-3]):([0-5]\d)$/.test(str);
}

// tipo=partial: valida solo i campi effettivamente presenti nel body (per il PUT).
function validateMovimento(body, { partial = false } = {}) {
  const errors = [];
  const out = {};
  const present = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const need = (key) => !partial || present(key);

  if (need('causale')) {
    const causale = typeof body.causale === 'string' ? body.causale.trim() : '';
    if (!causale) errors.push('La causale è obbligatoria.');
    out.causale = causale;
  }

  if (need('importo')) {
    const importo = Number(body.importo);
    if (!Number.isFinite(importo) || importo <= 0) errors.push("L'importo deve essere un numero maggiore di zero.");
    out.importo = importo;
  }

  if (need('tipo')) {
    const tipo = Number(body.tipo);
    // L'esistenza della tipologia viene verificata sul database dalla route.
    if (!Number.isInteger(tipo) || tipo <= 0) errors.push('Tipologia non valida.');
    out.tipo = tipo;
  }

  if (need('valuta')) {
    const valuta = Number(body.valuta);
    if (!Number.isInteger(valuta) || valuta <= 0) errors.push('Valuta non valida.');
    out.valuta = valuta;
  }

  if (need('metodo')) {
    const metodo = Number(body.metodo);
    if (!Number.isInteger(metodo) || metodo <= 0) errors.push('Metodo di pagamento non valido.');
    out.metodo = metodo;
  }

  // Metodo che riceve l'importo: obbligatorio solo per i trasferimenti, ma la
  // tipologia si conosce solo dopo averla letta dal database, quindi qui si
  // controlla solo il formato e il resto lo fa la route.
  if (need('metodo_destinazione')) {
    const raw = body.metodo_destinazione;
    if (raw === undefined || raw === null || raw === '') {
      out.metodo_destinazione = null;
    } else {
      const metodoDest = Number(raw);
      if (!Number.isInteger(metodoDest) || metodoDest <= 0) errors.push('Metodo di destinazione non valido.');
      out.metodo_destinazione = metodoDest;
    }
  }

  if (need('data')) {
    if (!isValidDate(body.data)) errors.push('Data non valida (formato atteso AAAA-MM-GG).');
    out.data = body.data;
  }

  if (need('ora')) {
    if (!isValidTime(body.ora)) errors.push('Ora non valida (formato atteso HH:MM).');
    out.ora = body.ora;
  }

  // Il cambio EUR/valuta estera non è un campo inseribile dall'utente: viene
  // recuperato automaticamente dal server (vedi server/utils/exchange.js),
  // quindi qui non viene né letto né validato.

  if (need('tags')) {
    out.tags = normalizzaTags(body.tags, errors);
  }

  return { errors, value: out };
}

// Lista di tag senza duplicati né stringhe vuote.
function normalizzaTags(raw, errors) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    errors.push('Il campo tags deve essere una lista di stringhe.');
    return [];
  }
  return [...new Set(raw.map((t) => String(t).trim()).filter(Boolean))];
}

const UNITA_INTERVALLO = ['giorni', 'settimane', 'mesi', 'anni'];

// Validazione di un abbonamento. L'esistenza di tipo/metodo/tag viene
// verificata sul database dalla route.
function validateAbbonamento(body) {
  const errors = [];
  const out = {};

  out.nome = typeof body.nome === 'string' ? body.nome.trim() : '';
  if (!out.nome) errors.push('Il nome è obbligatorio.');

  out.importo = Number(body.importo);
  if (!Number.isFinite(out.importo) || out.importo <= 0) errors.push("L'importo deve essere un numero maggiore di zero.");

  out.tipo = Number(body.tipo);
  if (!Number.isInteger(out.tipo) || out.tipo <= 0) errors.push('Tipologia non valida.');

  out.metodo = Number(body.metodo);
  if (!Number.isInteger(out.metodo) || out.metodo <= 0) errors.push('Metodo di pagamento non valido.');

  out.intervallo_numero = Number(body.intervallo_numero);
  if (!Number.isInteger(out.intervallo_numero) || out.intervallo_numero < 1 || out.intervallo_numero > 999) {
    errors.push("L'intervallo di rinnovo deve essere un numero intero tra 1 e 999.");
  }

  out.intervallo_unita = body.intervallo_unita;
  if (!UNITA_INTERVALLO.includes(out.intervallo_unita)) {
    errors.push(`Unità dell'intervallo non valida (ammesse: ${UNITA_INTERVALLO.join(', ')}).`);
  }

  const ultimo = body.ultimo_pagamento;
  if (ultimo === undefined || ultimo === null || ultimo === '') {
    out.ultimo_pagamento = null;
  } else if (!isValidDate(ultimo)) {
    errors.push('Data di ultimo pagamento non valida (formato atteso AAAA-MM-GG).');
  } else {
    out.ultimo_pagamento = ultimo;
  }

  out.attivo = body.attivo === undefined ? true : body.attivo === true || body.attivo === 1 || body.attivo === 'true';

  out.tags = normalizzaTags(body.tags, errors);

  return { errors, value: out };
}

module.exports = { validateMovimento, validateAbbonamento, isValidDate, isValidTime, UNITA_INTERVALLO };
