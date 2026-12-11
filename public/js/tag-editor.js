// Editor dei tag riutilizzabile (form movimento e form abbonamento): chip dei
// tag scelti, autocomplete sull'anagrafica e creazione di nuovi tag "al volo".
// Nel campo, Tab sceglie il primo suggerimento.
window.Lapos = window.Lapos || {};

(function () {
  const esc = (s) => Lapos.ui.escapeHtml(s);

  // elementi = { wrap, chips, search, suggestions }
  function crea({ wrap, chips, search, suggestions }) {
    let selezionati = [];

    function renderChips() {
      chips.innerHTML = selezionati
        .map((nome) => {
          const icona = Lapos.constants.iconaTag(Lapos.state.tagInfo(nome));
          return `
        <span class="tag-chip" data-nome="${esc(nome)}">
          ${icona} ${esc(nome)}
          <button type="button" data-rimuovi="${esc(nome)}" aria-label="Rimuovi tag ${esc(nome)}">✕</button>
        </span>`;
        })
        .join('');
    }

    function chiudiSuggerimenti() {
      suggestions.hidden = true;
      suggestions.innerHTML = '';
    }

    function apriFormNuovoTag(nome) {
      const { tipiTag } = Lapos.state.ref;
      suggestions.hidden = false;
      suggestions.innerHTML = `
        <div class="tag-suggestion-create-form">
          <p>Crea il tag "<strong>${esc(nome)}</strong>"</p>
          <select class="js-nuovo-tag-tipo">
            <option value="">(nessuna categoria)</option>
            ${tipiTag.map((t) => `<option value="${esc(t.nome)}">${esc(t.nome)}</option>`).join('')}
            <option value="__nuovo__">+ Nuova categoria…</option>
          </select>
          <input type="text" class="js-nuovo-tag-tipo-custom" placeholder="Nome nuova categoria" hidden />
          <div class="form-actions">
            <button type="button" class="btn btn-ghost js-annulla-nuovo-tag">Annulla</button>
            <button type="button" class="btn btn-primary js-conferma-nuovo-tag">Crea e aggiungi</button>
          </div>
        </div>`;

      const selTipo = suggestions.querySelector('.js-nuovo-tag-tipo');
      const inputCustom = suggestions.querySelector('.js-nuovo-tag-tipo-custom');
      selTipo.addEventListener('change', () => {
        inputCustom.hidden = selTipo.value !== '__nuovo__';
      });
      suggestions.querySelector('.js-annulla-nuovo-tag').addEventListener('click', chiudiSuggerimenti);
      suggestions.querySelector('.js-conferma-nuovo-tag').addEventListener('click', async () => {
        const tipo = selTipo.value === '__nuovo__' ? inputCustom.value.trim() || null : selTipo.value || null;
        try {
          await Lapos.api.creaTag(nome, tipo);
          Lapos.state.ref.tags.push({ nome, tipo });
          if (tipo && !Lapos.state.ref.tipiTag.some((t) => t.nome === tipo)) Lapos.state.ref.tipiTag.push({ nome: tipo });
          aggiungi(nome);
          Lapos.ui.toast(`Tag "${nome}" creato.`);
        } catch (err) {
          Lapos.ui.toast(err.message, 'error');
        }
      });
    }

    function renderSuggerimenti(query) {
      const q = query.trim().toLowerCase();
      if (!q) return chiudiSuggerimenti();

      const disponibili = Lapos.state.ref.tags.filter(
        (t) => !selezionati.includes(t.nome) && t.nome.toLowerCase().includes(q)
      );
      const esisteEsatto = Lapos.state.ref.tags.some((t) => t.nome.toLowerCase() === q);

      const righe = disponibili
        .map(
          (t) =>
            `<div class="tag-suggestion-item" data-nome="${esc(t.nome)}">${Lapos.constants.iconaTag(t)} ${esc(t.nome)}${t.tipo ? `<span class="tipo">${esc(t.tipo)}</span>` : ''}</div>`
        )
        .join('');
      const creaRiga = esisteEsatto
        ? ''
        : `<div class="tag-suggestion-item tag-suggestion-create" data-crea="${esc(query.trim())}">+ Crea tag "${esc(query.trim())}"</div>`;

      if (!righe && !creaRiga) return chiudiSuggerimenti();

      suggestions.hidden = false;
      suggestions.innerHTML = righe + creaRiga;
    }

    function aggiungi(nome) {
      if (!selezionati.includes(nome)) selezionati.push(nome);
      renderChips();
      search.value = '';
      chiudiSuggerimenti();
      search.focus();
    }

    function rimuovi(nome) {
      selezionati = selezionati.filter((t) => t !== nome);
      renderChips();
    }

    search.addEventListener('input', () => renderSuggerimenti(search.value));
    search.addEventListener('focus', () => {
      if (search.value.trim()) renderSuggerimenti(search.value);
    });
    search.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const q = search.value.trim();
        if (!q) return;
        const match = Lapos.state.ref.tags.find((t) => t.nome.toLowerCase() === q.toLowerCase());
        if (match) aggiungi(match.nome);
        else apriFormNuovoTag(q);
      } else if (e.key === 'Tab' && !e.shiftKey) {
        // Tab sceglie il primo suggerimento visibile; se non ce ne sono il
        // focus passa normalmente al campo successivo.
        const primo = suggestions.hidden ? null : suggestions.querySelector('.tag-suggestion-item');
        if (!primo) return;
        e.preventDefault();
        if (primo.dataset.nome) aggiungi(primo.dataset.nome);
        else if (primo.dataset.crea) apriFormNuovoTag(primo.dataset.crea);
      } else if (e.key === 'Escape') {
        if (!suggestions.hidden) {
          // chiude solo i suggerimenti, non la modale che contiene il campo
          e.stopPropagation();
          chiudiSuggerimenti();
        }
      }
    });

    suggestions.addEventListener('click', (e) => {
      const suggerito = e.target.closest('[data-nome]');
      const creaBtn = e.target.closest('[data-crea]');
      if (suggerito) aggiungi(suggerito.dataset.nome);
      else if (creaBtn) apriFormNuovoTag(creaBtn.dataset.crea);
    });

    chips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-rimuovi]');
      if (btn) rimuovi(btn.dataset.rimuovi);
    });

    wrap.addEventListener('focusout', () => {
      // chiude i suggerimenti solo se il focus esce del tutto dal widget tag
      requestAnimationFrame(() => {
        if (!wrap.contains(document.activeElement) && !suggestions.contains(document.activeElement)) {
          chiudiSuggerimenti();
        }
      });
    });

    return {
      get() {
        return [...selezionati];
      },
      set(lista) {
        selezionati = [...(lista || [])];
        search.value = '';
        renderChips();
        chiudiSuggerimenti();
      },
    };
  }

  Lapos.tagEditor = { crea };
})();
