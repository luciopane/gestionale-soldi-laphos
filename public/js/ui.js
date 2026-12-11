// Helper di interfaccia generici: notifiche toast, dialogo di conferma,
// apertura/chiusura modali e formattazione di valute/date in stile italiano.
window.Lapos = window.Lapos || {};

(function () {
  const fmtEuro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

  function toast(messaggio, tipo = 'success') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `toast${tipo === 'error' ? ' error' : ''}`;
    el.textContent = messaggio;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4200);
  }

  function apriOverlay(id) {
    document.getElementById(id).hidden = false;
  }
  function chiudiOverlay(id) {
    document.getElementById(id).hidden = true;
  }

  // Dialogo di conferma riutilizzabile (es. eliminazione di un movimento).
  function conferma(testo) {
    return new Promise((resolve) => {
      document.getElementById('confirm-testo').textContent = testo;
      apriOverlay('overlay-confirm');

      const btnSi = document.getElementById('btn-confirm-si');
      const btnNo = document.getElementById('btn-confirm-no');

      const cleanup = (esito) => {
        chiudiOverlay('overlay-confirm');
        btnSi.removeEventListener('click', onSi);
        btnNo.removeEventListener('click', onNo);
        resolve(esito);
      };
      const onSi = () => cleanup(true);
      const onNo = () => cleanup(false);

      btnSi.addEventListener('click', onSi);
      btnNo.addEventListener('click', onNo);
    });
  }

  function formatEuro(valore) {
    return fmtEuro.format(valore || 0);
  }

  // 'YYYY-MM-DD' -> 'GG/MM/AAAA'
  function formatDataIt(dataIso) {
    if (!dataIso) return '—';
    const [y, m, d] = dataIso.split('-');
    return `${d}/${m}/${y}`;
  }

  function oggiIso() {
    const now = new Date();
    const tz = now.getTimezoneOffset() * 60000;
    return new Date(now - tz).toISOString().slice(0, 10);
  }

  function oraAdesso() {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  Lapos.ui = { toast, apriOverlay, chiudiOverlay, conferma, formatEuro, formatDataIt, oggiIso, oraAdesso, escapeHtml };
})();
