// CRUD dei movimenti (pagamenti): elenco con filtri per periodo/tipo/metodo/
// tag/ricerca testuale, creazione, modifica ed eliminazione, tag inclusi.

const express = require('express');
const db = require('../db/db');
const { validateMovimento } = require('../utils/validate');
const { centsToEuro, euroToCents } = require('../utils/money');
const { getCambioEuro } = require('../utils/exchange');

const router = express.Router();

const SELECT_BASE = `
  SELECT
    p.id, p.causale, p.importo, p.data, p.ora, p.cambio_euro,
    p.tipo AS tipo_id, tp.nome AS tipo_nome,
    p.metodo AS metodo_id, m.nome AS metodo_nome,
    p.metodo_destinazione AS metodo_destinazione_id, md.nome AS metodo_destinazione_nome,
    p.valuta AS valuta_id, v.nome AS valuta_nome, v.sigla AS valuta_sigla,
    (SELECT GROUP_CONCAT(tg.nome_tag, '||') FROM tag_pagamenti tg WHERE tg.id_pagamento = p.id) AS tags_raw
  FROM pagamenti p
  JOIN tipi_pagamento tp ON tp.id = p.tipo
  JOIN metodi m ON m.id = p.metodo
  LEFT JOIN metodi md ON md.id = p.metodo_destinazione
  JOIN valute v ON v.id = p.valuta
`;

// Converte la riga grezza in un oggetto pronto per il frontend: l'importo
// (salvato in centesimi) diventa euro, si calcola anche il controvalore in
// euro per le valute estere (usando il cambio salvato sul movimento) e si
// trasforma la stringa concatenata dei tag in un array.
function mapRow(row) {
  const { tags_raw, importo, ...rest } = row;
  const importoEuro = centsToEuro(importo);
  const isEuro = row.valuta_sigla === 'EUR';
  const cambio = row.cambio_euro && row.cambio_euro > 0 ? row.cambio_euro : 1;
  return {
    ...rest,
    importo: importoEuro,
    importo_eur: isEuro ? importoEuro : importoEuro / cambio,
    tags: tags_raw ? tags_raw.split('||').filter(Boolean) : [],
  };
}

// Verifica gli id di riferimento (tipo/metodo/valuta) e i tag citati.
// Restituisce la riga della valuta (serve al chiamante per sapere se è EUR
// e, se non lo è, la sigla da passare a Frankfurter).
// Per i trasferimenti verifica anche il metodo di destinazione; per le altre
// tipologie lo azzera, così sul database resta valorizzato solo dove ha senso.
function validateRiferimenti(value, errors) {
  const tipoRow = db.get('SELECT id, nome FROM tipi_pagamento WHERE id = ?', [value.tipo]);
  if (!tipoRow) {
    errors.push('Tipologia inesistente.');
  }
  if (!db.get('SELECT id FROM metodi WHERE id = ?', [value.metodo])) {
    errors.push('Metodo di pagamento inesistente.');
  }

  if (tipoRow && tipoRow.nome === 'trasferimento') {
    if (!value.metodo_destinazione) {
      errors.push('Per un trasferimento indica il metodo di destinazione.');
    } else if (value.metodo_destinazione === value.metodo) {
      errors.push('Il metodo di origine e quello di destinazione devono essere diversi.');
    } else if (!db.get('SELECT id FROM metodi WHERE id = ?', [value.metodo_destinazione])) {
      errors.push('Metodo di destinazione inesistente.');
    }
  } else {
    value.metodo_destinazione = null;
  }
  const valutaRow = db.get('SELECT id, sigla FROM valute WHERE id = ?', [value.valuta]);
  if (!valutaRow) errors.push('Valuta inesistente.');

  const tagsSconosciuti = value.tags.filter((t) => !db.get('SELECT nome FROM tag WHERE nome = ?', [t]));
  if (tagsSconosciuti.length) {
    errors.push(`Tag non esistenti: ${tagsSconosciuti.join(', ')}. Creali prima dal campo tag.`);
  }

  return valutaRow;
}

// Cambio da salvare sul movimento: 1 se la valuta è EUR, quello già salvato
// se la valuta non cambia rispetto al movimento esistente (nessuna nuova
// chiamata a Frankfurter), altrimenti un cambio fresco recuperato da
// Frankfurter sulla data del movimento. Restituisce { cambioEuro } oppure
// { erroreHttp, errors } se la chiamata esterna fallisce.
async function risolviCambio(valutaRow, value, movimentoEsistente) {
  if (valutaRow.sigla === 'EUR') return { cambioEuro: 1 };

  if (movimentoEsistente && movimentoEsistente.valuta === value.valuta) {
    const riuso = movimentoEsistente.cambio_euro;
    return { cambioEuro: riuso && riuso > 0 ? riuso : 1 };
  }

  try {
    const cambioEuro = await getCambioEuro(valutaRow.sigla, value.data);
    return { cambioEuro };
  } catch (err) {
    return { erroreHttp: 502, errors: [err.message] };
  }
}

router.get('/', (req, res) => {
  const { from, to, tipo, metodo, tag, q } = req.query;
  const clauses = [];
  const params = [];

  if (from) { clauses.push('p.data >= ?'); params.push(from); }
  if (to) { clauses.push('p.data <= ?'); params.push(to); }
  if (tipo) { clauses.push('p.tipo = ?'); params.push(Number(tipo)); }
  if (metodo) {
    // Un trasferimento riguarda sia il metodo di origine sia quello di destinazione.
    clauses.push('(p.metodo = ? OR p.metodo_destinazione = ?)');
    params.push(Number(metodo), Number(metodo));
  }
  if (q) { clauses.push('p.causale LIKE ?'); params.push(`%${q}%`); }
  if (tag) {
    clauses.push('p.id IN (SELECT id_pagamento FROM tag_pagamenti WHERE nome_tag = ?)');
    params.push(tag);
  }

  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const sql = `${SELECT_BASE} ${where} ORDER BY p.data DESC, p.ora DESC, p.id DESC`;
  res.json(db.all(sql, params).map(mapRow));
});

router.get('/:id', (req, res) => {
  const row = db.get(`${SELECT_BASE} WHERE p.id = ?`, [Number(req.params.id)]);
  if (!row) return res.status(404).json({ errors: ['Movimento non trovato.'] });
  res.json(mapRow(row));
});

router.post('/', async (req, res) => {
  const { errors, value } = validateMovimento(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const valutaRow = validateRiferimenti(value, errors);
  if (errors.length) return res.status(400).json({ errors });

  const cambio = await risolviCambio(valutaRow, value, null);
  if (cambio.errors) return res.status(cambio.erroreHttp).json({ errors: cambio.errors });

  const importoCents = euroToCents(value.importo);

  const id = db.transaction(({ insert, run }) => {
    const newId = insert(
      `INSERT INTO pagamenti (causale, importo, tipo, valuta, cambio_euro, data, ora, metodo, metodo_destinazione)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [value.causale, importoCents, value.tipo, value.valuta, cambio.cambioEuro, value.data, value.ora, value.metodo, value.metodo_destinazione]
    );
    for (const tagNome of value.tags) {
      run('INSERT INTO tag_pagamenti (id_pagamento, nome_tag) VALUES (?, ?)', [newId, tagNome]);
    }
    return newId;
  });

  res.status(201).json(mapRow(db.get(`${SELECT_BASE} WHERE p.id = ?`, [id])));
});

router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const movimentoEsistente = db.get('SELECT valuta, cambio_euro FROM pagamenti WHERE id = ?', [id]);
  if (!movimentoEsistente) {
    return res.status(404).json({ errors: ['Movimento non trovato.'] });
  }

  const { errors, value } = validateMovimento(req.body);
  if (errors.length) return res.status(400).json({ errors });

  const valutaRow = validateRiferimenti(value, errors);
  if (errors.length) return res.status(400).json({ errors });

  const cambio = await risolviCambio(valutaRow, value, movimentoEsistente);
  if (cambio.errors) return res.status(cambio.erroreHttp).json({ errors: cambio.errors });

  const importoCents = euroToCents(value.importo);

  db.transaction(({ run }) => {
    run(
      `UPDATE pagamenti SET causale=?, importo=?, tipo=?, valuta=?, cambio_euro=?, data=?, ora=?, metodo=?, metodo_destinazione=?
       WHERE id=?`,
      [value.causale, importoCents, value.tipo, value.valuta, cambio.cambioEuro, value.data, value.ora, value.metodo, value.metodo_destinazione, id]
    );
    run('DELETE FROM tag_pagamenti WHERE id_pagamento = ?', [id]);
    for (const tagNome of value.tags) {
      run('INSERT INTO tag_pagamenti (id_pagamento, nome_tag) VALUES (?, ?)', [id, tagNome]);
    }
  });

  res.json(mapRow(db.get(`${SELECT_BASE} WHERE p.id = ?`, [id])));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!db.get('SELECT id FROM pagamenti WHERE id = ?', [id])) {
    return res.status(404).json({ errors: ['Movimento non trovato.'] });
  }

  db.transaction(({ run }) => {
    run('DELETE FROM tag_pagamenti WHERE id_pagamento = ?', [id]);
    run('DELETE FROM pagamenti WHERE id = ?', [id]);
  });

  res.status(204).end();
});

module.exports = router;
