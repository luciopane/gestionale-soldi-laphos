BEGIN TRANSACTION;
CREATE TABLE IF NOT EXISTS "metodi" (
	"id"	INTEGER,
	"nome"	TEXT NOT NULL,
	"icona"	BLOB DEFAULT NULL,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "pagamenti" (
	"id"	INTEGER NOT NULL,
	"causale"	TEXT,
	"importo"	INTEGER NOT NULL DEFAULT 1, -- in centesimi (es. 1050 = 10,50 nella valuta indicata)
	"tipo"	INTEGER NOT NULL DEFAULT 1,
	"valuta"	INTEGER NOT NULL DEFAULT 1,
	"cambio_euro"	INTEGER DEFAULT 1,
	"data"	TEXT,
	"ora"	TEXT,
	"metodo"	INTEGER,
	"metodo_destinazione"	INTEGER DEFAULT NULL, -- solo per i trasferimenti: metodo che riceve l'importo
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "tag" (
	"nome"	TEXT NOT NULL,
	"tipo"	TEXT,
	PRIMARY KEY("nome")
);
CREATE TABLE IF NOT EXISTS "tag_pagamenti" (
	"id_pagamento"	INTEGER,
	"nome_tag"	TEXT,
	PRIMARY KEY("id_pagamento","nome_tag")
);
CREATE TABLE IF NOT EXISTS "tipi_pagamento" (
	"id"	INTEGER NOT NULL,
	"nome"	TEXT NOT NULL,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "tipi_tag" (
	"nome"	TEXT NOT NULL,
	PRIMARY KEY("nome")
);
CREATE TABLE IF NOT EXISTS "abbonamenti" (
	"id"	INTEGER,
	"nome"	TEXT NOT NULL,
	"importo"	INTEGER NOT NULL, -- in centesimi di euro
	"tipo"	INTEGER NOT NULL, -- tipi_pagamento: solo spesa o entrata
	"metodo"	INTEGER NOT NULL,
	"intervallo_numero"	INTEGER NOT NULL DEFAULT 1,
	"intervallo_unita"	TEXT NOT NULL DEFAULT 'mesi', -- giorni | settimane | mesi | anni
	"ultimo_pagamento"	TEXT DEFAULT NULL,
	"attivo"	INTEGER NOT NULL DEFAULT 1,
	PRIMARY KEY("id" AUTOINCREMENT)
);
CREATE TABLE IF NOT EXISTS "tag_abbonamenti" (
	"id_abbonamento"	INTEGER,
	"nome_tag"	TEXT,
	PRIMARY KEY("id_abbonamento","nome_tag")
);
CREATE TABLE IF NOT EXISTS "valute" (
	"id"	INTEGER NOT NULL,
	"nome"	TEXT NOT NULL,
	"sigla"	TEXT,
	PRIMARY KEY("id" AUTOINCREMENT)
);
INSERT INTO "metodi" VALUES (1,'Contanti',NULL);
INSERT INTO "metodi" VALUES (2,'Intesa',NULL);
INSERT INTO "metodi" VALUES (3,'PayPal',NULL);
INSERT INTO "metodi" VALUES (4,'Revolut',NULL);
INSERT INTO "metodi" VALUES (5,'Altro',NULL);
INSERT INTO "tipi_pagamento" VALUES (1,'spesa');
INSERT INTO "tipi_pagamento" VALUES (2,'entrata');
INSERT INTO "tipi_pagamento" VALUES (3,'capitale iniziale');
INSERT INTO "tipi_pagamento" VALUES (4,'trasferimento');
INSERT INTO "tipi_tag" VALUES ('Categoria');
INSERT INTO "tipi_tag" VALUES ('Evento');
INSERT INTO "tipi_tag" VALUES ('Luogo');
INSERT INTO "valute" VALUES (1,'Euro','EUR');
INSERT INTO "valute" VALUES (2,'Dollaro Americano','USD');
COMMIT;
