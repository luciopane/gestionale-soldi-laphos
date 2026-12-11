// Form modale di inserimento/modifica movimento: select anagrafiche, campo
// cambio condizionato dalla valuta ed editor dei tag (vedi tag-editor.js).
window.Lapos = window.Lapos || {};

(function () {
  let tagEditor = null;
  let euroValutaId = null;
  // Valuta e cambio già salvati sul movimento in modifica (null per un
  // movimento nuovo): servono solo per decidere cosa mostrare nel box
  // informativo del cambio, la richiesta vera e propria la fa il server.
  let valutaOriginaleId = null;
  let cambioOriginale = null;

  function popolaSelect(elId, opzioni, testo) {
    const el = document.getElementById(elId);
    el.innerHTML = opzioni.map((o) => `<option value="${o.id}">${testo(o)}</option>`).join('');
  }

  function popolaSelectForm() {
    const { tipiPagamento, metodi, valute } = Lapos.state.ref;
    popolaSelect('mov-tipo', tipiPagamento, (t) => Lapos.constants.labelTipo(t.nome));
    popolaSelect('mov-metodo', metodi, (m) => `${Lapos.constants.iconaMetodo(m.nome)} ${m.nome}`);
    popolaSelect('mov-metodo-destinazione', metodi, (m) => `${Lapos.constants.iconaMetodo(m.nome)} ${m.nome}`);
    popolaSelect('mov-valuta', valute, (v) => `${v.nome} (${v.sigla})`);
    const euro = valute.find((v) => v.sigla === 'EUR');
    euroValutaId = euro ? euro.id : null;

    document.getElementById('mov-valuta').addEventListener('change', aggiornaInfoCambio);
    document.getElementById('mov-tipo').addEventListener('change', aggiornaCampiTrasferimento);
    document.getElementById('mov-metodo').addEventListener('change', aggiornaCampiTrasferimento);
  }

  function isTrasferimentoSelezionato() {
    const tipoId = Number(document.getElementById('mov-tipo').value);
    const tipo = Lapos.state.ref.tipiPagamento.find((t) => t.id === tipoId);
    return !!tipo && tipo.nome === 'trasferimento';
  }

  // Un trasferimento sposta denaro da un metodo a un altro: si mostra il
  // secondo select (destinazione) e il primo diventa "Da metodo". Se la
  // destinazione coincide con l'origine si propone il primo metodo diverso.
  function aggiornaCampiTrasferimento() {
    const trasferimento = isTrasferimentoSelezionato();
    const selDest = document.getElementById('mov-metodo-destinazione');
    document.getElementById('wrap-metodo-destinazione').hidden = !trasferimento;
    document.getElementById('label-mov-metodo').textContent = trasferimento ? 'Da metodo' : 'Metodo';
    selDest.required = trasferimento;
    if (!trasferimento) return;

    const origine = document.getElementById('mov-metodo').value;
    if (selDest.value === origine) {
      const altro = Array.from(selDest.options).find((o) => o.value !== origine);
      if (altro) selDest.value = altro.value;
    }
  }

  // Il cambio non è mai un campo modificabile: qui si mostra solo un testo
  // informativo su cosa succederà al salvataggio (nuova richiesta a
  // Frankfurter, oppure riuso del cambio già presente se la valuta non è
  // cambiata rispetto al movimento aperto in modifica).
  function aggiornaInfoCambio() {
    const valutaId = Number(document.getElementById('mov-valuta').value);
    const wrap = document.getElementById('wrap-cambio');
    const info = document.getElementById('info-cambio');
    const isEuro = valutaId === euroValutaId;
    wrap.hidden = isEuro;
    if (isEuro) return;

    const valuta = Lapos.state.ref.valute.find((v) => v.id === valutaId);
    const sigla = valuta ? valuta.sigla : '';

    if (valutaOriginaleId === valutaId && cambioOriginale) {
      info.textContent = `1 EUR = ${cambioOriginale} ${sigla} — cambio già applicato a questo movimento, non verrà richiesto di nuovo.`;
    } else {
      info.textContent = `Il cambio EUR/${sigla} verrà recuperato automaticamente al salvataggio (fonte: Frankfurter, tasso alla data del movimento).`;
    }
  }

  function mostraErrori(errori) {
    const el = document.getElementById('form-errors');
    if (!errori || !errori.length) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML = errori.map((e) => `<span>• ${e}</span>`).join('<br>');
  }

  // ---------- apertura / chiusura form ----------

  function resetForm() {
    const form = document.getElementById('form-movimento');
    form.reset();
    document.getElementById('mov-id').value = '';
    document.getElementById('mov-data').value = Lapos.ui.oggiIso();
    document.getElementById('mov-ora').value = Lapos.ui.oraAdesso();
    if (euroValutaId) document.getElementById('mov-valuta').value = euroValutaId;
    tagEditor.set([]);
    valutaOriginaleId = null;
    cambioOriginale = null;
    mostraErrori(null);
    aggiornaInfoCambio();
    aggiornaCampiTrasferimento();
  }

  function apriNuovo() {
    resetForm();
    document.getElementById('form-titolo').textContent = 'Nuovo movimento';
    Lapos.ui.apriOverlay('overlay-form');
    document.getElementById('mov-causale').focus();
  }

  function apriModifica(movimento) {
    resetForm();
    document.getElementById('form-titolo').textContent = 'Modifica movimento';
    document.getElementById('mov-id').value = movimento.id;
    document.getElementById('mov-causale').value = movimento.causale;
    document.getElementById('mov-importo').value = movimento.importo;
    document.getElementById('mov-tipo').value = movimento.tipo_id;
    document.getElementById('mov-metodo').value = movimento.metodo_id;
    if (movimento.metodo_destinazione_id) {
      document.getElementById('mov-metodo-destinazione').value = movimento.metodo_destinazione_id;
    }
    document.getElementById('mov-valuta').value = movimento.valuta_id;
    document.getElementById('mov-data').value = movimento.data;
    document.getElementById('mov-ora').value = movimento.ora;
    tagEditor.set(movimento.tags);
    valutaOriginaleId = movimento.valuta_id;
    cambioOriginale = movimento.cambio_euro;
    aggiornaInfoCambio();
    aggiornaCampiTrasferimento();
    Lapos.ui.apriOverlay('overlay-form');
    document.getElementById('mov-causale').focus();
  }

  function chiudi() {
    Lapos.ui.chiudiOverlay('overlay-form');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const id = document.getElementById('mov-id').value;
    const valutaId = Number(document.getElementById('mov-valuta').value);
    const payload = {
      causale: document.getElementById('mov-causale').value.trim(),
      importo: Number(document.getElementById('mov-importo').value),
      tipo: Number(document.getElementById('mov-tipo').value),
      metodo: Number(document.getElementById('mov-metodo').value),
      metodo_destinazione: isTrasferimentoSelezionato()
        ? Number(document.getElementById('mov-metodo-destinazione').value)
        : null,
      valuta: valutaId,
      data: document.getElementById('mov-data').value,
      ora: document.getElementById('mov-ora').value,
      tags: tagEditor.get(),
    };

    const btnSalva = document.getElementById('btn-salva-form');
    const testoOriginale = btnSalva.textContent;
    btnSalva.disabled = true;
    // Se la valuta non è EUR il server potrebbe dover interrogare Frankfurter:
    // un feedback esplicito evita che il ritardo di rete sembri un blocco.
    btnSalva.textContent = valutaId !== euroValutaId ? 'Recupero cambio…' : 'Salvataggio…';
    try {
      if (id) await Lapos.api.aggiornaMovimento(id, payload);
      else await Lapos.api.creaMovimento(payload);

      Lapos.ui.toast(id ? 'Movimento aggiornato.' : 'Movimento creato.');
      chiudi();
      Lapos.dashboard.refreshAll();
    } catch (err) {
      mostraErrori(err.errors || [err.message]);
    } finally {
      btnSalva.disabled = false;
      btnSalva.textContent = testoOriginale;
    }
  }

  function wireForm() {
    document.getElementById('btn-nuovo').addEventListener('click', apriNuovo);
    document.getElementById('btn-chiudi-form').addEventListener('click', chiudi);
    document.getElementById('btn-annulla-form').addEventListener('click', chiudi);
    document.getElementById('form-movimento').addEventListener('submit', handleSubmit);
    tagEditor = Lapos.tagEditor.crea({
      wrap: document.getElementById('tag-input'),
      chips: document.getElementById('tag-chips'),
      search: document.getElementById('tag-search'),
      suggestions: document.getElementById('tag-suggestions'),
    });
  }

  Lapos.modal = { popolaSelectForm, wireForm, apriNuovo, apriModifica, chiudi };
})();
