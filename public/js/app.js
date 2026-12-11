// Bootstrap dell'applicazione: carica le anagrafiche, collega i vari moduli
// e orchestra il refresh di saldi/grafico/elenco dopo ogni operazione CRUD.
window.Lapos = window.Lapos || {};

(function () {
  function renderCardsConti(saldi) {
    const container = document.getElementById('cards-conti');
    const cardTotale = `
      <div class="card-conto totale">
        <div class="conto-nome">◆ Saldo totale</div>
        <div class="conto-saldo">${Lapos.ui.formatEuro(saldi.totale)}</div>
      </div>`;

    const cardsConti = saldi.conti
      .map((c) => {
        const stato = c.saldo > 0.0001 ? 'saldo-positivo' : c.saldo < -0.0001 ? 'saldo-negativo' : 'saldo-zero';
        return `
        <div class="card-conto ${stato}">
          <div class="conto-nome">${Lapos.constants.iconaMetodo(c.metodo_nome)} ${c.metodo_nome}</div>
          <div class="conto-saldo">${Lapos.ui.formatEuro(c.saldo)}</div>
        </div>`;
      })
      .join('');

    container.innerHTML = cardTotale + cardsConti;
  }

  async function refreshAll() {
    const [saldi, andamento] = await Promise.all([
      Lapos.api.getSaldi().catch((err) => {
        Lapos.ui.toast(err.message, 'error');
        return { conti: [], totale: 0 };
      }),
      Lapos.api.getAndamento({ giorni: 30 }).catch((err) => {
        Lapos.ui.toast(err.message, 'error');
        return { giorni: [] };
      }),
    ]);

    renderCardsConti(saldi);
    Lapos.charts.render(andamento);
    await Promise.all([Lapos.abbonamenti.carica(), Lapos.movimenti.carica()]);
  }

  // Chiusura delle modali cliccando sullo sfondo o con Esc. L'ordine conta:
  // con Esc si chiude la modale "più in alto" (la conferma può aprirsi sopra
  // le altre).
  const OVERLAYS = [
    { id: 'overlay-confirm', chiudi: () => document.getElementById('btn-confirm-no').click() },
    { id: 'overlay-rinnovo', chiudi: () => Lapos.abbonamenti.chiudiRinnovo() },
    { id: 'overlay-abbonamento', chiudi: () => Lapos.abbonamenti.chiudiForm() },
    { id: 'overlay-form', chiudi: () => Lapos.modal.chiudi() },
  ];

  function wireOverlayBackdrop() {
    OVERLAYS.forEach(({ id, chiudi }) => {
      document.getElementById(id).addEventListener('mousedown', (e) => {
        if (e.target.id === id) chiudi();
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const aperto = OVERLAYS.find(({ id }) => !document.getElementById(id).hidden);
      if (aperto) aperto.chiudi();
    });
  }

  async function init() {
    try {
      Lapos.state.ref = await Lapos.api.getReference();
    } catch (err) {
      Lapos.ui.toast('Impossibile caricare le anagrafiche dal server.', 'error');
      return;
    }

    Lapos.movimenti.popolaSelectFiltri();
    Lapos.modal.popolaSelectForm();
    Lapos.movimenti.wireFiltri();
    Lapos.movimenti.wireAzioniTabella();
    Lapos.modal.wireForm();
    Lapos.abbonamenti.wire();
    wireOverlayBackdrop();

    Lapos.dashboard = { refreshAll };
    await refreshAll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
