// Statistiche per la homepage: saldo per conto/metodo (contanti incluso) e
// andamento entrate/uscite giorno per giorno per il grafico dell'ultimo mese.
// I trasferimenti spostano denaro tra due metodi: incidono sui saldi dei
// singoli conti (ma non sul totale) e non compaiono nel grafico.

const express = require('express');
const dayjs = require('dayjs');
const db = require('../db/db');
const { isValidDate } = require('../utils/validate');

const router = express.Router();

// Espressione SQL riutilizzata: importo del movimento (salvato in centesimi)
// convertito in euro.
const IMPORTO_EUR = `(CASE WHEN v.sigla = 'EUR' THEN p.importo / 100.0 ELSE (p.importo / 100.0) / COALESCE(NULLIF(p.cambio_euro, 0), 1) END)`;

router.get('/saldi', (req, res) => {
  // Ogni movimento pesa sul proprio metodo (negativo per spese e
  // trasferimenti in uscita); i trasferimenti contano inoltre in positivo sul
  // metodo di destinazione.
  const conti = db.all(`
    WITH variazioni AS (
      SELECT p.metodo AS metodo_id,
        (CASE WHEN tp.nome IN ('spesa', 'trasferimento') THEN -1 ELSE 1 END) * ${IMPORTO_EUR} AS importo
      FROM pagamenti p
      JOIN tipi_pagamento tp ON tp.id = p.tipo
      JOIN valute v ON v.id = p.valuta
      UNION ALL
      SELECT p.metodo_destinazione AS metodo_id, ${IMPORTO_EUR} AS importo
      FROM pagamenti p
      JOIN tipi_pagamento tp ON tp.id = p.tipo
      JOIN valute v ON v.id = p.valuta
      WHERE tp.nome = 'trasferimento' AND p.metodo_destinazione IS NOT NULL
    )
    SELECT m.id AS metodo_id, m.nome AS metodo_nome, COALESCE(SUM(va.importo), 0) AS saldo
    FROM metodi m
    LEFT JOIN variazioni va ON va.metodo_id = m.id
    GROUP BY m.id, m.nome
    ORDER BY m.id
  `);
  const totale = conti.reduce((sum, r) => sum + r.saldo, 0);
  res.json({ conti, totale });
});

router.get('/andamento', (req, res) => {
  const giorni = Math.min(Math.max(Number(req.query.giorni) || 30, 1), 366);
  const to = isValidDate(req.query.to) ? dayjs(req.query.to) : dayjs();
  const from = isValidDate(req.query.from) ? dayjs(req.query.from) : to.subtract(giorni - 1, 'day');

  const rows = db.all(
    `
    SELECT p.data,
      COALESCE(SUM(CASE WHEN tp.nome IN ('entrata', 'capitale iniziale') THEN ${IMPORTO_EUR} ELSE 0 END), 0) AS entrate,
      COALESCE(SUM(CASE WHEN tp.nome = 'spesa' THEN ${IMPORTO_EUR} ELSE 0 END), 0) AS uscite
    FROM pagamenti p
    JOIN tipi_pagamento tp ON tp.id = p.tipo
    JOIN valute v ON v.id = p.valuta
    WHERE p.data BETWEEN ? AND ? AND tp.nome <> 'trasferimento'
    GROUP BY p.data
  `,
    [from.format('YYYY-MM-DD'), to.format('YYYY-MM-DD')]
  );

  const byDate = new Map(rows.map((r) => [r.data, r]));
  const days = [];
  let cursor = from;
  while (cursor.isBefore(to, 'day') || cursor.isSame(to, 'day')) {
    const key = cursor.format('YYYY-MM-DD');
    const found = byDate.get(key);
    days.push({ data: key, entrate: found ? found.entrate : 0, uscite: found ? found.uscite : 0 });
    cursor = cursor.add(1, 'day');
  }

  res.json({ from: from.format('YYYY-MM-DD'), to: to.format('YYYY-MM-DD'), giorni: days });
});

module.exports = router;
