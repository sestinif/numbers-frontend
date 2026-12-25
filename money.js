// Numbers — moneta base dell'azienda.
// Ogni azienda scrive spese e totali nella sua moneta base (Scaling Catalyst in EUR, Oakstone Thirteen in USD).
// Funzioni pure: niente stato globale, così non si porta dietro nulla dell'altra azienda.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.Money = api;
})(typeof self !== 'undefined' ? self : this, function () {

    const SYMBOLS = { EUR: '€', USD: '$', GBP: '£', CHF: 'Fr' };

    // 'EUR' | 'USD'. Un'azienda senza moneta base (dati di prima) è in euro.
    function baseCurrency(company) {
        return String(company && company.base_currency || '').toUpperCase() === 'USD' ? 'USD' : 'EUR';
    }

    function symbolOf(cur) {
        return SYMBOLS[String(cur || '').toUpperCase()] || SYMBOLS.EUR;
    }

    // Una spesa (o una regola) nella valuta in cui è stata scritta. `amount` è nella moneta base:
    // se la valuta scritta è un'altra, la cifra scritta sta in `amount_original`.
    function written(item, base) {
        const cur = String(item && item.currency || base).toUpperCase();
        const original = item && item.amount_original != null ? parseFloat(item.amount_original) : null;
        return { cur, value: cur !== base && original != null ? original : parseFloat(item.amount) };
    }

    // Il totale di una fattura nella moneta base, per le somme di Dashboard, Clienti e Report.
    // Per le aziende in euro le somme restano quelle di sempre (il totale scritto, senza conversioni);
    // per le altre una fattura in un'altra valuta conta col suo base_total (cambio salvato al momento).
    function invoiceInBase(inv, base) {
        const total = parseFloat(inv && inv.total || 0);
        if (base === 'EUR') return total;
        const cur = String(inv && inv.currency || base).toUpperCase();
        if (cur === base) return total;
        return inv.base_total != null ? parseFloat(inv.base_total) : total;
    }

    // Quanto pesa una regola ricorrente nella moneta base, per il totale mensile.
    // In euro resta la cifra della regola (invariato). Altrove una regola in un'altra valuta conta con
    // l'ultima voce che ha generato (già convertita al cambio del suo giorno); senza voci, la cifra scritta.
    function ruleAmountInBase(rule, expenses, base) {
        const amount = parseFloat(rule && rule.amount || 0);
        if (base === 'EUR') return amount;
        const cur = String(rule && rule.currency || base).toUpperCase();
        if (cur === base) return amount;
        const key = 'rule:' + rule.id;
        let latest = null;
        for (const e of expenses || []) {
            if (e.auto_source !== key) continue;
            const day = String(e.expense_date || e.date || '');
            if (!latest || day > latest.day) latest = { day, amount: parseFloat(e.amount) };
        }
        return latest ? latest.amount : amount;
    }

    // Una cifra scritta a mano, in italiano o in inglese: «1.234,56», «1,234.56», «1234,5». Vuoto = null.
    // «10.000» da solo vuol dire diecimila per noi e dieci per gli inglesi: non si indovina, si chiede di riscriverlo.
    function parseAmount(text) {
        const raw = String(text == null ? '' : text).trim();
        const s = raw.replace(/\s/g, '').replace(/^\u2212/, '-');
        if (!s) return { value: null };
        const m = /^(-?)[€$£]?(\d+(?:\.\d{3})*|\d+(?:,\d{3})*)(?:([.,])(\d{1,2}))?[€$£]?$/.exec(s);
        if (!m) return { error: `«${raw}» non è un importo.` };
        const [, sign, whole, dot, decimals] = m;
        const groups = whole.split(/[.,]/);
        const sep = groups.length > 1 ? whole[groups[0].length] : '';
        if (sep && (!/^[1-9]\d{0,2}$/.test(groups[0]) || sep === dot)) return { error: `«${raw}» non è un importo.` };
        if (groups.length === 2 && !dot) {
            const it = Number(groups.join('')).toLocaleString('it-IT', { minimumFractionDigits: 2, useGrouping: 'always' });
            return { error: `«${raw}» si può leggere in due modi: scrivi ${groups.join('')} oppure ${it}.` };
        }
        return { value: Number(sign + groups.join('') + '.' + (decimals || '0')) };
    }

    // Dati fiscali, storico e Activity: solo dove il server dice esplicitamente di sì (Oakstone e le aziende nuove).
    // Senza il campo (server vecchio) o con false (Scaling Catalyst) restano nascosti.
    function complianceEnabled(company) {
        return !!company && company.compliance_enabled === true;
    }

    return { parseAmount, complianceEnabled, SYMBOLS, baseCurrency, symbolOf, written, invoiceInBase, ruleAmountInBase };
});
