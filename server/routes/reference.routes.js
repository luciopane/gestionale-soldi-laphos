// Dati di riferimento (tabelle "anagrafiche"): metodi di pagamento, tipologie
// di movimento, valute, tag e tipi di tag. Servono a popolare le select e
// l'autocomplete dei tag nel form di inserimento/modifica.

const express = require('express');
const db = require('../db/db');

const router = express.Router();

router.get('/metodi', (req, res) => {
  res.json(db.all('SELECT id, nome FROM metodi ORDER BY id'));
});

router.get('/tipi-pagamento', (req, res) => {
  res.json(db.all('SELECT id, nome FROM tipi_pagamento ORDER BY id'));
});

router.get('/valute', (req, res) => {
  res.json(db.all('SELECT id, nome, sigla FROM valute ORDER BY id'));
});

router.get('/tipi-tag', (req, res) => {
  res.json(db.all('SELECT nome FROM tipi_tag ORDER BY nome'));
});

router.get('/tags', (req, res) => {
  res.json(db.all('SELECT nome, tipo FROM tag ORDER BY nome'));
});

// Crea un nuovo tag (o un nuovo tipo di tag "al volo") da usare subito nel
// form di un movimento.
router.post('/tags', (req, res) => {
  const nome = typeof req.body.nome === 'string' ? req.body.nome.trim() : '';
  const tipo = typeof req.body.tipo === 'string' && req.body.tipo.trim() ? req.body.tipo.trim() : null;

  if (!nome) return res.status(400).json({ errors: ['Il nome del tag è obbligatorio.'] });

  const esistente = db.get('SELECT nome FROM tag WHERE nome = ?', [nome]);
  if (esistente) return res.status(409).json({ errors: ['Esiste già un tag con questo nome.'] });

  if (tipo && !db.get('SELECT nome FROM tipi_tag WHERE nome = ?', [tipo])) {
    db.run('INSERT INTO tipi_tag (nome) VALUES (?)', [tipo]);
  }

  db.run('INSERT INTO tag (nome, tipo) VALUES (?, ?)', [nome, tipo]);
  res.status(201).json({ nome, tipo });
});

module.exports = router;
