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
INSERT INTO "pagamenti" VALUES (1,'Prova',130,1,1,1,'2026-01-01','10:00',1);
INSERT INTO "pagamenti" VALUES (2,'prova postman',1,1,2,NULL,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (3,'prova postman',1,1,2,NULL,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (4,'prova postman',1,1,2,NULL,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (5,'prova postman',1,1,2,NULL,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (6,'prova postman',1,1,2,NULL,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (7,'prova postman',1,1,2,1.1554,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (8,'prova postman',1,1,2,1.1554,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (9,'prova postman',1,1,2,1.1554,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (10,'prova postman',1,1,2,1.1554,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (11,'prova postman',1,1,2,1.1554,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (12,'prova postman',1,1,2,1.1554,'2026-08-12','10:00',2);
INSERT INTO "pagamenti" VALUES (13,'Provazio Postante',100,1,2,1.1554,'2026-08-13','11:01',2);
INSERT INTO "pagamenti" VALUES (14,'Provazio Postante',100,1,2,1.1553,'2026-08-13','11:01',2);
INSERT INTO "tag" VALUES ('Cibo','Categoria');
INSERT INTO "tag" VALUES ('Morbegno','Luogo');
INSERT INTO "tag" VALUES ('Lucca Comics','Evento');
INSERT INTO "tag" VALUES ('Cino','Luogo');
INSERT INTO "tag" VALUES ('Prova','Momogus');
INSERT INTO "tag_pagamenti" VALUES (1,'Cibo');
INSERT INTO "tag_pagamenti" VALUES (1,'Morbegno');
INSERT INTO "tag_pagamenti" VALUES (12,'Cino');
INSERT INTO "tag_pagamenti" VALUES (12,'Lucca Comics');
INSERT INTO "tag_pagamenti" VALUES (12,'Cibo');
INSERT INTO "tag_pagamenti" VALUES (13,'Cibo');
INSERT INTO "tag_pagamenti" VALUES (13,'Cino');
INSERT INTO "tag_pagamenti" VALUES (13,'Prova');
INSERT INTO "tag_pagamenti" VALUES (14,'Cibo');
INSERT INTO "tag_pagamenti" VALUES (14,'Prova');
INSERT INTO "tag_pagamenti" VALUES (14,'Cino');
INSERT INTO "tipi_pagamento" VALUES (1,'spesa');
INSERT INTO "tipi_pagamento" VALUES (2,'entrata');
INSERT INTO "tipi_pagamento" VALUES (3,'capitale iniziale');
INSERT INTO "tipi_pagamento" VALUES (4,'trasferimento');
INSERT INTO "tipi_tag" VALUES ('Categoria');
INSERT INTO "tipi_tag" VALUES ('Evento');
INSERT INTO "tipi_tag" VALUES ('Luogo');
INSERT INTO "tipi_tag" VALUES ('Momogus');
INSERT INTO "valute" VALUES (1,'Euro','EUR');
INSERT INTO "valute" VALUES (2,'Dollaro Americano','USD');
COMMIT;
