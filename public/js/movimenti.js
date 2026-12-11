// Elenco movimenti: filtri per periodo/tipo/metodo/ricerca e rendering della
// tabella in homepage, ordinata dal più recente.
window.Lapos = window.Lapos || {};

(function () {
  function isoDate(d) {
    const tz = d.getTimezoneOffset() * 60000;
    return new Date(d - tz).toISOString().slice(0, 10);
  }

  const PRESETS = {
    mese() {
      const now = new Date();
      return { from: isoDate(new Date(now.getFullYear(), now.getMonth(), 1)), to: Lapos.ui.oggiIso() };
    },
    'mese-scorso'() {
      const now = new Date();
      return {
        from: isoDate(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: isoDate(new Date(now.getFullYear(), now.getMonth(), 0)),
      };
    },
    '30g'() {
      const from = new Date();
      from.setDate(from.getDate() - 29);
      return { from: isoDate(from), to: Lapos.ui.oggiIso() };
    },
    anno() {
      const now = new Date();
      return { from: isoDate(new Date(now.getFullYear(), 0, 1)), to: Lapos.ui.oggiIso() };
    },
    tutto() {
      return { from: '', to: '' };
    },
  };

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function popolaSelectFiltri() {
    const { tipiPagamento, metodi } = Lapos.state.ref;
    const selTipo = document.getElementById('filtro-tipo');
    const selMetodo = document.getElementById('filtro-metodo');

    tipiPagamento.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.id;
      opt.textContent = Lapos.constants.labelTipo(t.nome);
      selTipo.appendChild(opt);
    });
    metodi.forEach((m) => {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = m.nome;
      selMetodo.appendChild(opt);
    });
  }

  function applicaPreset(nome) {
    Lapos.state.presetAttivo = nome;
    document.querySelectorAll('#filters-presets .chip-btn').forEach((b) => b.classList.toggle('active', b.dataset.preset === nome));
    const { from, to } = PRESETS[nome]();
    Lapos.state.filtri.from = from;
    Lapos.state.filtri.to = to;
    document.getElementById('filtro-da').value = from;
    document.getElementById('filtro-a').value = to;
    carica();
  }

  function scollegaPreset() {
    Lapos.state.presetAttivo = null;
    document.querySelectorAll('#filters-presets .chip-btn').forEach((b) => b.classList.remove('active'));
  }

  function leggiFiltriDaForm() {
    Lapos.state.filtri.from = document.getElementById('filtro-da').value;
    Lapos.state.filtri.to = document.getElementById('filtro-a').value;
    Lapos.state.filtri.tipo = document.getElementById('filtro-tipo').value;
    Lapos.state.filtri.metodo = document.getElementById('filtro-metodo').value;
    Lapos.state.filtri.q = document.getElementById('filtro-ricerca').value.trim();
  }

  function wireFiltri() {
    document.getElementById('filters-presets').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-preset]');
      if (btn) applicaPreset(btn.dataset.preset);
    });

    ['filtro-da', 'filtro-a'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        scollegaPreset();
        leggiFiltriDaForm();
        carica();
      });
    });

    ['filtro-tipo', 'filtro-metodo'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        leggiFiltriDaForm();
        carica();
      });
    });

    let debounce;
    document.getElementById('filtro-ricerca').addEventListener('input', () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        leggiFiltriDaForm();
        carica();
      }, 280);
    });
  }

  function renderTagsCell(tags) {
    if (!tags.length) return '<span class="importo-secondario">—</span>';
    return `<div class="tags-cell">${tags
      .map((nome) => {
        const icona = Lapos.constants.iconaTag(Lapos.state.tagInfo(nome));
        return `<span class="tag-chip-view">${icona} ${escapeHtml(nome)}</span>`;
      })
      .join('')}</div>`;
  }

  // Per i trasferimenti si mostra il percorso origine → destinazione.
  function renderMetodoCell(m) {
    const origine = `${Lapos.constants.iconaMetodo(m.metodo_nome)} ${escapeHtml(m.metodo_nome)}`;
    if (m.tipo_nome !== 'trasferimento' || !m.metodo_destinazione_nome) return origine;
    return `${origine} → ${Lapos.constants.iconaMetodo(m.metodo_destinazione_nome)} ${escapeHtml(m.metodo_destinazione_nome)}`;
  }

  function render(movimenti) {
    const tbody = document.getElementById('tbody-movimenti');
    if (!movimenti.length) {
      tbody.innerHTML = '<tr class="riga-stato"><td colspan="8">Nessun movimento trovato per questo periodo o filtro.</td></tr>';
      return;
    }

    tbody.innerHTML = movimenti
      .map((m) => {
        const badgeClass = Lapos.constants.TIPO_BADGE_CLASS[m.tipo_nome] || '';
        const importoClass = Lapos.constants.TIPO_IMPORTO_CLASS[m.tipo_nome] || '';
        const segno = m.tipo_nome === 'spesa' ? '−' : m.tipo_nome === 'trasferimento' ? '⇄' : '+';
        const secondario = m.valuta_sigla !== 'EUR'
          ? `<span class="importo-secondario">${m.importo.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${m.valuta_sigla}</span>`
          : '';

        return `
        <tr data-id="${m.id}">
          <td>${Lapos.ui.formatDataIt(m.data)}</td>
          <td>${m.ora || '—'}</td>
          <td>${escapeHtml(m.causale)}</td>
          <td class="col-importo ${importoClass}">${segno} ${Lapos.ui.formatEuro(m.importo_eur)}${secondario}</td>
          <td><span class="badge-tipo ${badgeClass}">${Lapos.constants.labelTipo(m.tipo_nome)}</span></td>
          <td>${renderMetodoCell(m)}</td>
          <td>${renderTagsCell(m.tags)}</td>
          <td class="col-azioni">
            <button type="button" class="riga-azione-btn edit" data-action="edit" data-id="${m.id}" title="Modifica">✎</button>
            <button type="button" class="riga-azione-btn delete" data-action="delete" data-id="${m.id}" title="Elimina">🗑</button>
          </td>
        </tr>`;
      })
      .join('');
  }

  async function carica() {
    const tbody = document.getElementById('tbody-movimenti');
    tbody.innerHTML = '<tr class="riga-stato"><td colspan="8">Caricamento…</td></tr>';
    try {
      const movimenti = await Lapos.api.getMovimenti(Lapos.state.filtri);
      Lapos.state.movimenti = movimenti;
      render(movimenti);
    } catch (err) {
      tbody.innerHTML = '<tr class="riga-stato"><td colspan="8">Errore nel caricamento dei movimenti.</td></tr>';
      Lapos.ui.toast(err.message || 'Errore nel caricamento dei movimenti.', 'error');
    }
  }

  function wireAzioniTabella() {
    document.getElementById('tbody-movimenti').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);
      const movimento = Lapos.state.movimenti.find((m) => m.id === id);
      if (!movimento) return;

      if (btn.dataset.action === 'edit') {
        Lapos.modal.apriModifica(movimento);
        return;
      }

      const ok = await Lapos.ui.conferma(`Eliminare definitivamente il movimento "${movimento.causale}"?`);
      if (!ok) return;
      try {
        await Lapos.api.eliminaMovimento(id);
        Lapos.ui.toast('Movimento eliminato.');
        Lapos.dashboard.refreshAll();
      } catch (err) {
        Lapos.ui.toast(err.message, 'error');
      }
    });
  }

  Lapos.movimenti = { carica, popolaSelectFiltri, wireFiltri, wireAzioniTabella, applicaPreset };
})();
