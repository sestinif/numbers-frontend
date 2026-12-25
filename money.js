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
    // se la valuta scritta è un'altra, la cifra scritta sta in `amount_original`. Senza, l'unica cifra che c'è è quella
    // nella base, e si dice così: le voci «Rimborso fatturato» nascono dal server segnate EUR anche per chi lavora in dollari.
    function written(item, base) {
        const cur = String(item && item.currency || base).toUpperCase();
        const original = item && item.amount_original != null ? parseFloat(item.amount_original) : null;
        return cur !== base && original != null ? { cur, value: original } : { cur: base, value: parseFloat(item.amount) };
    }

    // ----- I totali -----
    // Dollari ed euro non si sommano mai alla pari (Federico, 26/12/2026: «dollari sono dollari, euro sono euro»).
    // Una cifra che entra in un totale dice in che moneta è: { cur, value }.

    // Una fattura. In un'azienda in euro resta nella sua moneta: il server non le salva un cambio.
    // Nelle altre conta nella moneta base col cambio salvato quel giorno (base_total); se manca, resta nella sua.
    function invoiceAmount(inv, base) {
        const cur = String(inv && inv.currency || base).toUpperCase();
        if (cur !== base && base !== 'EUR' && inv.base_total != null) return { cur: base, value: parseFloat(inv.base_total) };
        return { cur, value: parseFloat(inv && inv.total || 0) };
    }

    // Quanto pesa al mese una regola ricorrente. Come le fatture: in euro ogni regola resta nella sua moneta; altrove
    // vale l'ultima voce che ha generato (già convertita al cambio del suo giorno) e, senza voci, la cifra scritta.
    function ruleMonthly(rule, expenses, base) {
        const months = rule && rule.frequency === 'yearly' ? 12 : 1;
        const cur = String(rule && rule.currency || base).toUpperCase();
        let latest = null;
        if (cur !== base && base !== 'EUR') {
            for (const e of expenses || []) {
                if (e.auto_source !== 'rule:' + rule.id) continue;
                const day = String(e.expense_date || e.date || '');
                if (!latest || day > latest.day) latest = { day, amount: parseFloat(e.amount) };
            }
        }
        return latest ? { cur: base, value: latest.amount / months } : { cur, value: parseFloat(rule && rule.amount || 0) / months };
    }

    // Somma tenendo separate le monete: { cur, total, others: [{ cur, total }] }. `total` è nella moneta base,
    // in `others` c'è un totale per ogni altra moneta. In centesimi, così 0,10 + 0,20 fa 0,30.
    function totals(amounts, base) {
        return combine(amounts, base, list => list.reduce((s, v) => s + v, 0));
    }

    // Come totals, ma la media delle cifre di ogni moneta.
    function averages(amounts, base) {
        return combine(amounts, base, list => list.length ? list.reduce((s, v) => s + v, 0) / list.length : 0);
    }

    function combine(amounts, base, of) {
        const byCur = new Map([[base, []]]);
        for (const a of amounts) {
            if (!byCur.has(a.cur)) byCur.set(a.cur, []);
            byCur.get(a.cur).push(a.value * 100);
        }
        const all = Array.from(byCur, ([cur, list]) => ({ cur, total: Math.round(of(list)) / 100 }));
        return { cur: base, total: all[0].total, others: all.slice(1).filter(o => o.total !== 0).sort((a, b) => a.cur.localeCompare(b.cur)) };
    }

    // Un totale come lista di cifre, per sommarlo ad altri.
    const amountsOf = t => [{ cur: t.cur, value: t.total }].concat(t.others.map(o => ({ cur: o.cur, value: o.total })));

    // Per ordinare dal più grande: conta la cifra più alta che si legge, in qualunque moneta sia. È solo un ordine:
    // con i dollari sempre in fondo, chi fattura 22.700 $ finirebbe sotto chi fattura 2.000 €.
    function compareTotals(a, b) {
        const figures = t => amountsOf(t).map(x => x.value).sort((x, y) => y - x);
        const fa = figures(a), fb = figures(b);
        return fb[0] - fa[0] || (fb[1] || 0) - (fa[1] || 0);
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

    return { parseAmount, complianceEnabled, SYMBOLS, baseCurrency, symbolOf, written, invoiceAmount, ruleMonthly, totals, averages, amountsOf, compareTotals };
});
