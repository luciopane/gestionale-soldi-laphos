// Cambio EUR -> valuta estera recuperato automaticamente da Frankfurter
// (https://frankfurter.dev/), servizio gratuito basato sui tassi di
// riferimento della BCE. L'utente non lo inserisce mai a mano: viene
// richiesto alla creazione/modifica di un movimento, usando il tasso
// storico alla data del movimento stesso.

const FRANKFURTER_BASE = 'https://api.frankfurter.dev/v1';
const TIMEOUT_MS = 8000;

// Cache di processo per le date passate: sono dati storici immutabili,
// sicuri da tenere in memoria per tutta la vita del server. Il tasso
// "latest" (usato per date odierne/future, prive di storico) non viene mai
// messo in cache perché cambia nel corso della giornata.
const cache = new Map();

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`risposta ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

// Numero di unità di `sigla` corrispondenti a 1 EUR alla data indicata
// (formato 'YYYY-MM-DD'). Lancia un errore con un messaggio adatto a essere
// mostrato all'utente in caso di problemi di rete o valuta non supportata.
async function getCambioEuro(sigla, dataIso) {
  const oggi = new Date().toISOString().slice(0, 10);
  const usaLatest = !dataIso || dataIso >= oggi;
  const cacheKey = `${sigla}_${dataIso}`;

  if (!usaLatest && cache.has(cacheKey)) return cache.get(cacheKey);

  const percorso = usaLatest ? 'latest' : dataIso;
  const url = `${FRANKFURTER_BASE}/${percorso}?base=EUR&symbols=${encodeURIComponent(sigla)}`;

  let data;
  try {
    data = await fetchJson(url);
  } catch (err) {
    throw new Error(
      `Impossibile ottenere il cambio EUR/${sigla} dal servizio Frankfurter (${err.message}). Controlla la connessione e riprova.`
    );
  }

  const tasso = data && data.rates && data.rates[sigla];
  if (!Number.isFinite(tasso)) {
    throw new Error(`Il servizio Frankfurter non ha restituito un cambio valido per ${sigla}.`);
  }

  if (!usaLatest) cache.set(cacheKey, tasso);
  return tasso;
}

module.exports = { getCambioEuro };
