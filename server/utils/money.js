// pagamenti.importo è salvato in centesimi (intero) per evitare i problemi di
// arrotondamento dei numeri in virgola mobile. Questa è l'unica conversione
// da/verso gli euro usati nelle API e nella UI: tutto il resto del codice
// (validazione, calcoli sui saldi, frontend) ragiona sempre in euro.

function centsToEuro(cents) {
  return Math.round(cents) / 100;
}

function euroToCents(euro) {
  return Math.round(euro * 100);
}

module.exports = { centsToEuro, euroToCents };
