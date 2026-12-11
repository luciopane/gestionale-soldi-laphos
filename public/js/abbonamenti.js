// Abbonamenti: spese o entrate ricorrenti mostrate prima dei movimenti.
// Non si rinnovano da soli: il pulsante "Registra pagamento" chiede una data
// (default oggi) e, alla conferma, crea il movimento corrispondente.
// Gli abbonamenti disattivati sono sbiaditi; quelli attivi il cui ultimo
// pagamento è più vecchio dell'intervallo di rinnovo vengono evidenziati.
window.Lapos = window.Lapos || {};

(function () {
  const esc = (s) => Lapos.ui.escapeHtml(s);
  const el = (id) => document.getElementById(id);

  let abbonamenti = [];
  let tagEditor = null;
  let rinnovoCorrente = null;

  const UNITA_SINGOLARE = { giorni: 'giorno', settimane: 'settimana', mesi: 'mese', anni: 'anno' };

  function labelPeriodo(a) {
    if (a.intervallo_numero === 1) {
      return a.intervallo_unita === 'settimane' ? 'ogni settimana' : `ogni ${UNITA_SINGOLARE[a.intervallo_unita]}`;
    }
    return `ogni ${a.intervallo_numero} ${a.intervallo_unita}`;
  }

  function daEvidenziare(a) {
    return a.attivo && a.scaduto;
  }

  // Prima gli attivi da rinnovare, poi gli altri attivi, infine i disattivati.
  function ordina(lista) {
    const peso = (a) => (daEvidenziare(a) ? 0 : a.attivo ? 1 : 2);
    return [...lista].sort((x, y) => peso(x) - peso(y) || x.nome.localeCompare(y.nome, 'it', { sensitivity: 'base' }));
  }

  function renderTags(tags) {
    if (!tags.length) return '';
    return `<div class="tags-cell abb-tags">${tags
      .map((nome) => `<span class="tag-chip-view">${Lapos.constants.iconaTag(Lapos.state.tagInfo(nome))} ${esc(nome)}</span>`)
      .join('')}</div>`;
  }

  function renderCard(a) {
    const classi = ['abb-card'];
    if (!a.attivo) classi.push('disattivo');
    if (daEvidenziare(a)) classi.push('scaduto');

    const importoClass = Lapos.constants.TIPO_IMPORTO_CLASS[a.tipo_nome] || '';
    const badgeClass = Lapos.constants.TIPO_BADGE_CLASS[a.tipo_nome] || '';
    const segno = a.tipo_nome === 'spesa' ? '−' : '+';

    let stato = '';
    if (!a.attivo) stato = '<span class="abb-stato abb-stato-off">Disattivato</span>';
    else if (daEvidenziare(a)) stato = '<span class="abb-stato abb-stato-scaduto">⚠ Da rinnovare</span>';

    return `
      <article class="${classi.join(' ')}" data-id="${a.id}">
        <div class="abb-top">
          <h3 class="abb-nome">${esc(a.nome)}</h3>
          ${stato}
        </div>
        <div class="abb-importo ${importoClass}">
          ${segno} ${Lapos.ui.formatEuro(a.importo)}
          <span class="abb-periodo">${labelPeriodo(a)}</span>
        </div>
        <div class="abb-meta">
          <span class="badge-tipo ${badgeClass}">${Lapos.constants.labelTipo(a.tipo_nome)}</span>
          <span>${Lapos.constants.iconaMetodo(a.metodo_nome)} ${esc(a.metodo_nome)}</span>
        </div>
        <dl class="abb-date">
          <div><dt>Ultimo pagamento</dt><dd>${a.ultimo_pagamento ? Lapos.ui.formatDataIt(a.ultimo_pagamento) : 'mai'}</dd></div>
          <div><dt>Prossimo rinnovo</dt><dd>${a.prossimo_rinnovo ? Lapos.ui.formatDataIt(a.prossimo_rinnovo) : '—'}</dd></div>
        </dl>
        ${renderTags(a.tags)}
        <div class="abb-azioni">
          <button type="button" class="btn btn-primary btn-sm" data-action="rinnova" data-id="${a.id}">↻ Registra pagamento</button>
          <span class="abb-azioni-dx">
            <button type="button" class="riga-azione-btn edit" data-action="edit" data-id="${a.id}" title="Modifica">✎</button>
            <button type="button" class="riga-azione-btn delete" data-action="delete" data-id="${a.id}" title="Elimina">🗑</button>
          </span>
        </div>
      </article>`;
  }

  function render() {
    const lista = el('abb-lista');
    const attivi = abbonamenti.filter((a) => a.attivo).length;
    el('abb-conteggio').textContent = abbonamenti.length ? `${attivi} attivi su ${abbonamenti.length}` : '';

    if (!abbonamenti.length) {
      lista.innerHTML = '<p class="abb-vuoto">Nessun abbonamento. Aggiungine uno con "Nuovo abbonamento".</p>';
      return;
    }
    lista.innerHTML = ordina(abbonamenti).map(renderCard).join('');
  }

  async function carica() {
    try {
      abbonamenti = await Lapos.api.getAbbonamenti();
      render();
    } catch (err) {
      el('abb-lista').innerHTML = '<p class="abb-vuoto">Errore nel caricamento degli abbonamenti.</p>';
      Lapos.ui.toast(err.message || 'Errore nel caricamento degli abbonamenti.', 'error');
    }
  }

  // ---------- form abbonamento ----------

  function popolaSelectForm() {
    const { tipiPagamento, metodi } = Lapos.state.ref;
    const tipi = tipiPagamento.filter((t) => t.nome === 'spesa' || t.nome === 'entrata');
    el('abb-tipo').innerHTML = tipi.map((t) => `<option value="${t.id}">${Lapos.constants.labelTipo(t.nome)}</option>`).join('');
    el('abb-metodo').innerHTML = metodi
      .map((m) => `<option value="${m.id}">${Lapos.constants.iconaMetodo(m.nome)} ${esc(m.nome)}</option>`)
      .join('');
  }

  function mostraErrori(errori) {
    const box = el('abb-form-errors');
    if (!errori || !errori.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = errori.map((e) => `<span>• ${esc(e)}</span>`).join('<br>');
  }

  function apriForm(abbonamento) {
    el('form-abbonamento').reset();
    mostraErrori(null);
    el('abb-form-titolo').textContent = abbonamento ? 'Modifica abbonamento' : 'Nuovo abbonamento';
    el('abb-id').value = abbonamento ? abbonamento.id : '';

    if (abbonamento) {
      el('abb-nome').value = abbonamento.nome;
      el('abb-importo').value = abbonamento.importo;
      el('abb-tipo').value = abbonamento.tipo_id;
      el('abb-metodo').value = abbonamento.metodo_id;
      el('abb-intervallo-numero').value = abbonamento.intervallo_numero;
      el('abb-intervallo-unita').value = abbonamento.intervallo_unita;
      el('abb-ultimo').value = abbonamento.ultimo_pagamento || '';
      el('abb-attivo').checked = abbonamento.attivo;
      tagEditor.set(abbonamento.tags);
    } else {
      const spesa = Lapos.state.ref.tipiPagamento.find((t) => t.nome === 'spesa');
      if (spesa) el('abb-tipo').value = spesa.id;
      el('abb-intervallo-numero').value = 1;
      el('abb-intervallo-unita').value = 'mesi';
      el('abb-attivo').checked = true;
      tagEditor.set([]);
    }

    Lapos.ui.apriOverlay('overlay-abbonamento');
    el('abb-nome').focus();
  }

  function chiudiForm() {
    Lapos.ui.chiudiOverlay('overlay-abbonamento');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const id = el('abb-id').value;
    const payload = {
      nome: el('abb-nome').value.trim(),
      importo: Number(el('abb-importo').value),
      tipo: Number(el('abb-tipo').value),
      metodo: Number(el('abb-metodo').value),
      intervallo_numero: Number(el('abb-intervallo-numero').value),
      intervallo_unita: el('abb-intervallo-unita').value,
      ultimo_pagamento: el('abb-ultimo').value || null,
      attivo: el('abb-attivo').checked,
      tags: tagEditor.get(),
    };

    const btn = el('btn-salva-abb');
    btn.disabled = true;
    try {
      if (id) await Lapos.api.aggiornaAbbonamento(id, payload);
      else await Lapos.api.creaAbbonamento(payload);
      Lapos.ui.toast(id ? 'Abbonamento aggiornato.' : 'Abbonamento creato.');
      chiudiForm();
      carica();
    } catch (err) {
      mostraErrori(err.errors || [err.message]);
    } finally {
      btn.disabled = false;
    }
  }

  // ---------- registrazione pagamento ----------

  function apriRinnovo(abbonamento) {
    rinnovoCorrente = abbonamento;
    const tipo = abbonamento.tipo_nome === 'entrata' ? "un'entrata" : "un'uscita";
    el('rinnovo-titolo').textContent = `Registra pagamento · ${abbonamento.nome}`;
    el('rinnovo-testo').innerHTML =
      `Verrà creato ${tipo} di <strong>${Lapos.ui.formatEuro(abbonamento.importo)}</strong> ` +
      `su ${Lapos.constants.iconaMetodo(abbonamento.metodo_nome)} ${esc(abbonamento.metodo_nome)}.`;
    el('rinnovo-data').value = Lapos.ui.oggiIso();
    Lapos.ui.apriOverlay('overlay-rinnovo');
    el('rinnovo-data').focus();
  }

  function chiudiRinnovo() {
    rinnovoCorrente = null;
    Lapos.ui.chiudiOverlay('overlay-rinnovo');
  }

  async function handleRinnovo(e) {
    e.preventDefault();
    if (!rinnovoCorrente) return;
    const data = el('rinnovo-data').value;
    if (!data) return;

    const btn = el('btn-rinnovo-conferma');
    btn.disabled = true;
    try {
      await Lapos.api.rinnovaAbbonamento(rinnovoCorrente.id, { data, ora: Lapos.ui.oraAdesso() });
      Lapos.ui.toast(`Pagamento di "${rinnovoCorrente.nome}" registrato.`);
      chiudiRinnovo();
      // Il nuovo movimento cambia saldi, grafico ed elenco movimenti.
      Lapos.dashboard.refreshAll();
    } catch (err) {
      Lapos.ui.toast(err.message, 'error');
    } finally {
      btn.disabled = false;
    }
  }

  // ---------- wiring ----------

  function wire() {
    popolaSelectForm();

    tagEditor = Lapos.tagEditor.crea({
      wrap: el('abb-tag-input'),
      chips: el('abb-tag-chips'),
      search: el('abb-tag-search'),
      suggestions: el('abb-tag-suggestions'),
    });

    el('btn-nuovo-abbonamento').addEventListener('click', () => apriForm(null));
    el('btn-chiudi-abb').addEventListener('click', chiudiForm);
    el('btn-annulla-abb').addEventListener('click', chiudiForm);
    el('form-abbonamento').addEventListener('submit', handleSubmit);

    el('btn-rinnovo-annulla').addEventListener('click', chiudiRinnovo);
    el('form-rinnovo').addEventListener('submit', handleRinnovo);

    el('abb-lista').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const abbonamento = abbonamenti.find((a) => a.id === Number(btn.dataset.id));
      if (!abbonamento) return;

      if (btn.dataset.action === 'rinnova') return apriRinnovo(abbonamento);
      if (btn.dataset.action === 'edit') return apriForm(abbonamento);

      const ok = await Lapos.ui.conferma(
        `Eliminare l'abbonamento "${abbonamento.nome}"? I movimenti già registrati restano invariati.`
      );
      if (!ok) return;
      try {
        await Lapos.api.eliminaAbbonamento(abbonamento.id);
        Lapos.ui.toast('Abbonamento eliminato.');
        carica();
      } catch (err) {
        Lapos.ui.toast(err.message, 'error');
      }
    });
  }

  Lapos.abbonamenti = { carica, wire, chiudiForm, chiudiRinnovo };
})();
