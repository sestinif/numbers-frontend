// Numbers — pagina «Wise»: come si raccontano i movimenti del conto e il registro col proprietario.
// Funzioni pure: niente stato globale, niente DOM.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WiseLedgerUi = api;
})(typeof self !== 'undefined' ? self : this, function () {

    const KIND = { bonifico: 'Bonifico', conversione: 'Conversione', commissione: 'Commissione', carta: 'Carta', altro: 'Altro' };

    function kindLabel(kind) { return KIND[kind] || kind || ''; }

    function dayIt(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
        return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
    }

    function rateIt(rate) {
        return Number(rate).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
    }

    // La riga piccola sotto l'importo: la cifra scritta sul conto e il cambio usato, con data e fonte.
    // Vuota se il conto è già nella moneta base e non c'è un cambio.
    function fxNote(m) {
        if (!m || m.fx_rate == null) return '';
        const source = m.fx_source === 'wise' ? 'cambio Wise' : 'cambio BCE';
        return `1 ${m.currency} = ${rateIt(m.fx_rate)} ${m.base_currency} · ${source}${m.fx_rate_date ? ' del ' + dayIt(m.fx_rate_date) : ''}`;
    }

    // Le classi che si possono scegliere per un movimento, nel verso giusto. Conversioni e commissioni: mai col proprietario.
    function optionsFor(m, classes) {
        const noOwner = m.kind === 'conversione' || m.kind === 'commissione';
        return (classes || []).filter(c => (!c.direction || c.direction === m.direction) && !(c.owner && noOwner));
    }

    // Come si chiama quello che vale per il movimento, e da dove viene.
    function effectiveNote(m) {
        const source = m && m.effective && m.effective.source;
        if (source === 'owner_name') return 'dal nome «Proprietario»';
        if (source === 'recipient') return m.account_label ? `dal beneficiario «${m.account_label}»` : 'dal beneficiario';
        if (source === 'kind') return 'riconosciuto da solo';
        return '';
    }

    function needsAttention(m) { return !(m && m.effective && m.effective.key); }

    return { kindLabel, dayIt, fxNote, optionsFor, effectiveNote, needsAttention };
});
