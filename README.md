# Lapos

App Node.js/Express per tracciare spese ed entrate personali, con pagine in HTML/CSS/JS vanilla e database locale SQLite.

![Panoramica: saldi per conto, andamento dell'ultimo mese e abbonamenti](docs/screenshots/panoramica.png)

![Elenco movimenti con filtri per periodo, tipologia, metodo e ricerca](docs/screenshots/movimenti.png)

<sub>Gli screenshot usano dati di esempio fittizi.</sub>

## Avvio

```bash
npm install
npm start
```

L'app è servita su [http://localhost:3000](http://localhost:3000). Si può cambiare porta con la variabile d'ambiente `PORT`.

## Database

Il database SQLite si trova in `server/db/lapos.db`. Non è versionato (vedi `.gitignore`) perché contiene i dati reali dell'utente. La struttura di riferimento è in `server/db/lapos.db.sql`: se `lapos.db` non esiste, viene creato automaticamente da quel file al primo avvio.

Il database è gestito con [`sql.js`](https://github.com/sql-js/sql.js).
Il file viene tenuto in memoria e riscritto su disco dopo ogni scrittura.

## Struttura del progetto

```
main.js                    Avvio del server Express
server/db/db.js            Wrapper su sql.js (query, transazioni, persistenza)
server/routes/             Endpoint REST (movimenti, anagrafiche, statistiche)
server/utils/validate.js   Validazione dei movimenti in ingresso
server/utils/money.js      Conversione importo centesimi <-> euro
server/utils/exchange.js   Cambio EUR/valuta estera via Frankfurter
public/                    Frontend statico (HTML/CSS/JS vanilla, nessun bundler)
```

## Funzionalità

- Homepage con elenco movimenti (dal più recente), grafico dell'andamento entrate/uscite dell'ultimo mese e saldo per conto (Contanti, Intesa, PayPal, Revolut, Altro) più saldo totale.
- Inserimento, modifica ed eliminazione dei movimenti. L'importo è salvato in centesimi nel database ma inserito/visualizzato sempre in euro (o nella valuta scelta).
- Per i movimenti in valuta diversa da EUR il cambio non si inserisce a mano: viene recuperato automaticamente da [Frankfurter](https://frankfurter.dev/) (tassi di riferimento BCE) usando la data del movimento. In modifica, se la valuta non cambia il cambio già salvato viene riusato senza richiamare l'API.
- Tag liberi sui movimenti, con icona automatica in base al nome/categoria e creazione di nuovi tag (ed eventualmente nuove categorie) direttamente dal form. Nel campo tag, Tab sceglie il primo suggerimento.
- Tipologia "trasferimento" per spostare denaro da un metodo all'altro (es. Intesa → Contanti): scala il saldo del metodo di origine e aumenta quello di destinazione, lasciando invariato il saldo totale, e non compare nel grafico dell'ultimo mese. Il filtro per metodo include i trasferimenti sia in uscita sia in entrata.
- Abbonamenti (sopra l'elenco movimenti): spese o entrate ricorrenti con nome, importo, metodo, tag, intervallo di rinnovo (giorni/settimane/mesi/anni), data di ultimo pagamento e flag attivo/disattivo. Non si rinnovano da soli: "Registra pagamento" chiede la data (default oggi) e alla conferma crea il movimento corrispondente e aggiorna l'ultimo pagamento (che non torna mai indietro se si registra un arretrato). Gli abbonamenti disattivati sono sbiaditi; quelli attivi con l'ultimo pagamento più vecchio dell'intervallo di rinnovo sono evidenziati come "Da rinnovare".
- Filtri per periodo (preset rapidi o intervallo di date personalizzato), tipologia, metodo e ricerca testuale sulla causale.
