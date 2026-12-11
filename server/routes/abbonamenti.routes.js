// CRUD degli abbonamenti (spese o entrate ricorrenti) e registrazione manuale
// di un rinnovo. Gli abbonamenti non si rinnovano mai da soli: ogni pagamento
// nasce da POST /:id/rinnova, che crea un movimento con i dati
// dell'abbonamento e aggiorna la data di ultimo pagamento.

const express = require('express');
const dayjs = require('dayjs');
const db = require('../db/db');
const { validateAbbonamento, isValidDate, isValidTime } = require('../utils/validate');
const { centsToEuro, euroToCents } = require('../utils/money');

const router = express.Router();

const SELECT_BASE = `
  SELECT
    a.id, a.nome, a.importo, a.intervallo_numero, a.intervallo_unita, a.ultimo_pagamento, a.attivo,
    a.tipo AS tipo_id, tp.nome AS tipo_nome,
    a.metodo AS metodo_id, m.nome AS metodo_nome,
    (SELECT GROUP_CONCAT(t.nome_tag, '||') FROM tag_abbonamenti t WHERE t.id_abbonamento = a.id) AS tags_raw
  FROM abbonamenti a
  JOIN tipi_pagamento tp ON tp.id = a.tipo
  JOIN metodi m ON m.id = a.metodo
`;

const UNITA_DAYJS = { giorni: 'day', settimane: 'week', mesi: 'month', anni: 'year' };

// Solo spese ed entrate hanno senso come abbonamento.
const TIPI_AMMESSI = ['spesa', 'entrata'];

// prossimo_rinnovo = ultimo pagamento + intervallo. "scaduto" quando oggi è
// oltre quella data, cioè quando dall'ultimo pagamento è passato più
// dell'intervallo di rinnovo (indipendentemente dal flag attivo: è il
// frontend a decidere di evidenziare solo gli abbonamenti attivi).
function mapRow(row) {
  const { tags_raw, importo, attivo, ...rest } = row;
  const prossimo = row.ultimo_pagamento
    ? dayjs(row.ultimo_pagamento).add(row.intervallo_numero, UNITA_DAYJS[row.intervallo_unita] || 'month').format('YYYY-MM-DD')
    : null;
  const oggi = dayjs().format('YYYY-MM-DD');
  return {
    ...rest,
    importo: centsToEuro(importo),
    attivo: !!attivo,
    prossimo_rinnovo: prossimo,
    scaduto: !!prossimo && oggi > prossimo,
    tags: tags_raw ? tags_raw.split('||').filter(Boolean) : [],
  };
}

function leggi(id) {
  const row = db.get(`${SELECT_BASE} WHERE a.id = ?`, [id]);
  return row ? mapRow(row) : null;
}

function validateRiferimenti(value, errors) {
  const tipoRow = db.get('SELECT nome FROM tipi_pagamento WHERE id = ?', [value.tipo]);
  if (!tipoRow || !TIPI_AMMESSI.includes(tipoRow.nome)) errors.push("Un abbonamento può essere solo un'entrata o un'uscita.");
  if (!db.get('SELECT id FROM metodi WHERE id = ?', [value.metodo])) errors.push('Metodo di pagamento inesistente.');

  const tagsSconosciuti = value.tags.filter((t) => !db.get('SELECT nome FROM tag WHERE nome = ?', [t]));
  if (tagsSconosciuti.length) {
    errors.push(`Tag non esistenti: ${tagsSconosciuti.join(', ')}. Creali prima dal campo tag.`);
  }
}

function salvaTags(run, id, tags) {
  run('DELETE FROM tag_abbonamenti WHERE id_abbonamento = ?', [id]);
  for (const nome of tags) {
    run('INSERT INTO tag_abbonamenti (id_abbonamento, nome_tag) VALUES (?, ?)', [id, nome]);
  }
}

router.get('/', (req, res) => {
  const rows = db.all(`${SELECT_BASE} ORDER BY a.attivo DESC, a.nome COLLATE NOCASE`);
  res.json(rows.map(mapRow));
});

router.post('/', (req, res) => {
  const { errors, value } = validateAbbonamento(req.body);
  if (!errors.length) validateRiferimenti(value, errors);
  if (errors.length) return res.status(400).json({ errors });

  const id = db.transaction(({ insert, run }) => {
    const newId = insert(
      `INSERT INTO abbonamenti (nome, importo, tipo, metodo, intervallo_numero, intervallo_unita, ultimo_pagamento, attivo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [value.nome, euroToCents(value.importo), value.tipo, value.metodo, value.intervallo_numero,
        value.intervallo_unita, value.ultimo_pagamento, value.attivo ? 1 : 0]
    );
    salvaTags(run, newId, value.tags);
    return newId;
  });

  res.status(201).json(leggi(id));
});

router.put('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!db.get('SELECT id FROM abbonamenti WHERE id = ?', [id])) {
    return res.status(404).json({ errors: ['Abbonamento non trovato.'] });
  }

  const { errors, value } = validateAbbonamento(req.body);
  if (!errors.length) validateRiferimenti(value, errors);
  if (errors.length) return res.status(400).json({ errors });

  db.transaction(({ run }) => {
    run(
      `UPDATE abbonamenti SET nome=?, importo=?, tipo=?, metodo=?, intervallo_numero=?, intervallo_unita=?,
       ultimo_pagamento=?, attivo=? WHERE id=?`,
      [value.nome, euroToCents(value.importo), value.tipo, value.metodo, value.intervallo_numero,
        value.intervallo_unita, value.ultimo_pagamento, value.attivo ? 1 : 0, id]
    );
    salvaTags(run, id, value.tags);
  });

  res.json(leggi(id));
});

router.delete('/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!db.get('SELECT id FROM abbonamenti WHERE id = ?', [id])) {
    return res.status(404).json({ errors: ['Abbonamento non trovato.'] });
  }

  // I movimenti già registrati con questo abbonamento restano invariati.
  db.transaction(({ run }) => {
    run('DELETE FROM tag_abbonamenti WHERE id_abbonamento = ?', [id]);
    run('DELETE FROM abbonamenti WHERE id = ?', [id]);
  });

  res.status(204).end();
});

// Registra un pagamento dell'abbonamento alla data indicata: crea un
// movimento (in euro) con nome, importo, tipologia, metodo e tag
// dell'abbonamento, e porta avanti la data di ultimo pagamento. Se la data
// scelta è precedente all'ultimo pagamento già noto (es. si registra un
// arretrato), l'ultimo pagamento non viene spostato indietro.
router.post('/:id/rinnova', (req, res) => {
  const id = Number(req.params.id);
  const row = db.get(`${SELECT_BASE} WHERE a.id = ?`, [id]);
  if (!row) return res.status(404).json({ errors: ['Abbonamento non trovato.'] });

  const data = req.body && req.body.data;
  if (!isValidDate(data)) return res.status(400).json({ errors: ['Data non valida (formato atteso AAAA-MM-GG).'] });
  const ora = req.body && isValidTime(req.body.ora) ? req.body.ora : dayjs().format('HH:mm');

  const euro = db.get("SELECT id FROM valute WHERE sigla = 'EUR'");
  if (!euro) return res.status(500).json({ errors: ['Valuta EUR non trovata nel database.'] });

  const tags = mapRow(row).tags;
  const nuovoUltimo = !row.ultimo_pagamento || data > row.ultimo_pagamento ? data : row.ultimo_pagamento;

  const pagamentoId = db.transaction(({ insert, run }) => {
    const newId = insert(
      `INSERT INTO pagamenti (causale, importo, tipo, valuta, cambio_euro, data, ora, metodo, metodo_destinazione)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, NULL)`,
      [row.nome, row.importo, row.tipo_id, euro.id, data, ora, row.metodo_id]
    );
    for (const nome of tags) {
      run('INSERT INTO tag_pagamenti (id_pagamento, nome_tag) VALUES (?, ?)', [newId, nome]);
    }
    run('UPDATE abbonamenti SET ultimo_pagamento = ? WHERE id = ?', [nuovoUltimo, id]);
    return newId;
  });

  res.status(201).json({ abbonamento: leggi(id), pagamento_id: pagamentoId });
});

module.exports = router;
