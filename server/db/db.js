// Wrapper attorno a sql.js (SQLite compilato in WebAssembly).
// Si usa sql.js al posto di driver nativi (better-sqlite3 / sqlite3) perché non
// richiede compilazione nativa: il database viene tenuto in memoria e salvato
// su disco (./lapos.db) dopo ogni scrittura.

const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const DB_PATH = path.join(__dirname, 'lapos.db');
const SCHEMA_PATH = path.join(__dirname, 'lapos.db.sql');
const WASM_PATH = path.join(__dirname, '..', '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');

let db = null;

async function init() {
  if (db) return db;

  const SQL = await initSqlJs({ locateFile: () => WASM_PATH });

  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    // Primo avvio: nessun lapos.db presente, lo si crea dallo schema di riferimento.
    db = new SQL.Database();
    const schema = fs.readFileSync(SCHEMA_PATH, 'utf8');
    db.run(schema);
    persist();
  }

  migra();
  return db;
}

// Aggiornamenti dello schema per i database creati con una versione
// precedente di lapos.db.sql. Ogni passo è idempotente: viene applicato solo
// se manca, quindi è sicuro eseguirlo a ogni avvio.
function migra() {
  let modificato = false;

  const colonne = all('PRAGMA table_info(pagamenti)').map((c) => c.name);
  if (!colonne.includes('metodo_destinazione')) {
    db.run('ALTER TABLE pagamenti ADD COLUMN metodo_destinazione INTEGER DEFAULT NULL;');
    modificato = true;
  }

  if (!get("SELECT id FROM tipi_pagamento WHERE nome = 'trasferimento'")) {
    db.run("INSERT INTO tipi_pagamento (nome) VALUES ('trasferimento');");
    modificato = true;
  }

  // Abbonamenti (spese/entrate ricorrenti rinnovate a mano dall'utente).
  if (!get("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'abbonamenti'")) {
    db.run(`CREATE TABLE IF NOT EXISTS "abbonamenti" (
      "id" INTEGER,
      "nome" TEXT NOT NULL,
      "importo" INTEGER NOT NULL,
      "tipo" INTEGER NOT NULL,
      "metodo" INTEGER NOT NULL,
      "intervallo_numero" INTEGER NOT NULL DEFAULT 1,
      "intervallo_unita" TEXT NOT NULL DEFAULT 'mesi',
      "ultimo_pagamento" TEXT DEFAULT NULL,
      "attivo" INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY("id" AUTOINCREMENT)
    );`);
    modificato = true;
  }
  if (!get("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'tag_abbonamenti'")) {
    db.run(`CREATE TABLE IF NOT EXISTS "tag_abbonamenti" (
      "id_abbonamento" INTEGER,
      "nome_tag" TEXT,
      PRIMARY KEY("id_abbonamento", "nome_tag")
    );`);
    modificato = true;
  }

  if (modificato) persist();
}

function getDb() {
  if (!db) throw new Error('Database non inizializzato: chiamare init() all\'avvio del server.');
  return db;
}

function persist() {
  const data = getDb().export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

// Restituisce tutte le righe come array di oggetti { colonna: valore }.
function all(sql, params = []) {
  const stmt = getDb().prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

// Restituisce la prima riga (o null).
function get(sql, params = []) {
  const rows = all(sql, params);
  return rows.length ? rows[0] : null;
}

// Esegue una scrittura (UPDATE/DELETE) e salva subito su disco.
function run(sql, params = []) {
  const stmt = getDb().prepare(sql);
  stmt.bind(params);
  stmt.step();
  const changes = getDb().getRowsModified();
  stmt.free();
  persist();
  return { changes };
}

// Esegue un INSERT, salva su disco e restituisce l'id generato.
function insert(sql, params = []) {
  const stmt = getDb().prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  const id = getDb().exec('SELECT last_insert_rowid() AS id')[0].values[0][0];
  persist();
  return id;
}

// Esegue più operazioni di scrittura come un'unica transazione e un solo
// salvataggio su disco finale (usata per creare/aggiornare un movimento
// insieme ai suoi tag).
function transaction(fn) {
  const database = getDb();
  database.run('BEGIN TRANSACTION;');
  try {
    const result = fn({ all, get, run: runNoPersist, insert: insertNoPersist });
    database.run('COMMIT;');
    persist();
    return result;
  } catch (err) {
    database.run('ROLLBACK;');
    throw err;
  }
}

function runNoPersist(sql, params = []) {
  const stmt = getDb().prepare(sql);
  stmt.bind(params);
  stmt.step();
  const changes = getDb().getRowsModified();
  stmt.free();
  return { changes };
}

function insertNoPersist(sql, params = []) {
  const stmt = getDb().prepare(sql);
  stmt.bind(params);
  stmt.step();
  stmt.free();
  return getDb().exec('SELECT last_insert_rowid() AS id')[0].values[0][0];
}

module.exports = { init, getDb, all, get, run, insert, transaction, persist };
