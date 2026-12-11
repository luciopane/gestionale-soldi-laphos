// Client HTTP verso le API di Lapos. Tutti i file js/*.js condividono lo
// stesso namespace globale `Lapos` (nessun bundler, semplici <script> in
// sequenza), ciascuno aggiunge la propria sezione.
window.Lapos = window.Lapos || {};

(function () {
  class ApiError extends Error {
    constructor(errors) {
      super(errors.join(' '));
      this.errors = errors;
    }
  }

  async function request(url, options = {}) {
    let res;
    try {
      res = await fetch(url, {
        headers: { 'Content-Type': 'application/json' },
        ...options,
      });
    } catch (err) {
      throw new ApiError(['Impossibile contattare il server. Controlla che sia in esecuzione.']);
    }

    const hasBody = res.status !== 204;
    const isJson = hasBody && (res.headers.get('content-type') || '').includes('application/json');
    const data = isJson ? await res.json().catch(() => null) : null;

    if (!res.ok) {
      const errors = (data && data.errors) || ['Si è verificato un errore imprevisto.'];
      throw new ApiError(errors);
    }
    return data;
  }

  function toQueryString(params) {
    const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
    const qs = new URLSearchParams(entries);
    const str = qs.toString();
    return str ? `?${str}` : '';
  }

  Lapos.api = {
    ApiError,

    getReference() {
      return Promise.all([
        request('/api/metodi'),
        request('/api/tipi-pagamento'),
        request('/api/valute'),
        request('/api/tags'),
        request('/api/tipi-tag'),
      ]).then(([metodi, tipiPagamento, valute, tags, tipiTag]) => ({
        metodi,
        tipiPagamento,
        valute,
        tags,
        tipiTag,
      }));
    },

    getMovimenti(params = {}) {
      return request(`/api/movimenti${toQueryString(params)}`);
    },

    creaMovimento(payload) {
      return request('/api/movimenti', { method: 'POST', body: JSON.stringify(payload) });
    },

    aggiornaMovimento(id, payload) {
      return request(`/api/movimenti/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    },

    eliminaMovimento(id) {
      return request(`/api/movimenti/${id}`, { method: 'DELETE' });
    },

    getAbbonamenti() {
      return request('/api/abbonamenti');
    },

    creaAbbonamento(payload) {
      return request('/api/abbonamenti', { method: 'POST', body: JSON.stringify(payload) });
    },

    aggiornaAbbonamento(id, payload) {
      return request(`/api/abbonamenti/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
    },

    eliminaAbbonamento(id) {
      return request(`/api/abbonamenti/${id}`, { method: 'DELETE' });
    },

    // Registra un pagamento dell'abbonamento: crea il movimento e aggiorna
    // la data di ultimo pagamento. payload = { data, ora }
    rinnovaAbbonamento(id, payload) {
      return request(`/api/abbonamenti/${id}/rinnova`, { method: 'POST', body: JSON.stringify(payload) });
    },

    creaTag(nome, tipo) {
      return request('/api/tags', { method: 'POST', body: JSON.stringify({ nome, tipo }) });
    },

    getSaldi() {
      return request('/api/stats/saldi');
    },

    getAndamento(params = {}) {
      return request(`/api/stats/andamento${toQueryString(params)}`);
    },
  };
})();
