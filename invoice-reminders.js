// Numbers — fatture da fare questo mese e previsione del fatturato del mese (7/12/2026).
// Solo funzioni pure sulle fatture dell'azienda aperta, come incassi.js: niente stato, niente dell'altra azienda.
//
// La regola, scritta anche in pagina:
//   - da fare = i clienti fatturati almeno una volta negli ultimi 3 mesi chiusi (per dicembre: settembre,
//     ottobre, novembre) che questo mese non hanno ancora una fattura; sparisce appena la fattura del mese c'è.
//   - previsione = quanto è già fatturato questo mese + per ogni cliente che manca, quanto gli si è fatturato
//     nel suo ultimo mese fatturato. Un cliente tolto dal suggerimento non entra nella previsione.
// Le monete restano separate (money.js): `amountOf` dice quanto vale una fattura e in che moneta, `base` è quella dell'azienda.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./money.js'));
    else root.InvoiceReminders = factory(root.Money);
})(typeof self !== 'undefined' ? self : this, function (Money) {

    const dayOf = value => String(value || '').slice(0, 10);
    const dateOf = inv => dayOf(inv && (inv.invoice_date || inv.date));
    const customerOf = inv => {
        const id = inv && (inv.customer_id != null ? inv.customer_id : inv.customerId);
        return id == null || id === '' ? null : Number(id);
    };
    const cents = n => Math.round((Number(n) || 0) * 100);
    const LOOKBACK_MONTHS = 3; // quanti mesi chiusi si guardano per dire che un cliente si fattura

    // 'YYYY-MM' → il mese prima.
    function previousMonth(month) {
        const [y, m] = month.split('-').map(Number);
        return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
    }

    // Il cliente è tolto per questo mese? «sempre» (month null) o proprio questo mese.
    function skipFor(skips, customerId, month) {
        const mine = (skips || []).filter(s => Number(s.customer_id) === customerId && (s.month == null || s.month === month));
        return mine.find(s => s.month == null) || mine[0] || null;
    }

    // { month, previous, lookback, todo, done, skipped, forecast }. lookback = i mesi guardati, dal più vecchio.
    //   todo/done/skipped: [{ customer_id, name, last: { month, sum (Money.totals), invoices, written: [{currency, total}] }, lastInvoiceId, skip }]
    //   last = il mese più recente della finestra in cui il cliente è stato fatturato.
    //   forecast: { invoiced, missing, expected } sono Money.totals; invoicedCount, todoCount.
    function plan({ invoices, skips, month, amountOf, base, nameOf }) {
        const previous = previousMonth(month);
        const lookback = [previous];
        while (lookback.length < LOOKBACK_MONTHS) lookback.unshift(previousMonth(lookback[0]));
        const inMonth = (invoices || []).filter(i => dateOf(i).slice(0, 7) === month);
        const inPrevious = (invoices || []).filter(i => lookback.includes(dateOf(i).slice(0, 7)));
        const billedNow = new Set(inMonth.map(customerOf).filter(id => id != null));

        const byCustomer = new Map();
        for (const inv of inPrevious) {
            const id = customerOf(inv);
            if (id == null) continue;
            if (!byCustomer.has(id)) byCustomer.set(id, []);
            byCustomer.get(id).push(inv);
        }

        const todo = [], done = [], skipped = [];
        for (const [id, list] of byCustomer) {
            const all = list.slice().sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || b.id - a.id);
            const lastMonth = dateOf(all[0]).slice(0, 7);
            const sorted = all.filter(i => dateOf(i).slice(0, 7) === lastMonth);
            const written = new Map();
            for (const i of sorted) {
                const cur = String(i.currency || '').toUpperCase() || null;
                written.set(cur, (written.get(cur) || 0) + cents(i.total));
            }
            const entry = {
                customer_id: id,
                name: (nameOf && nameOf(sorted[0])) || null,
                last: {
                    month: lastMonth,
                    sum: Money.totals(sorted.map(amountOf), base),
                    invoices: sorted.length,
                    written: Array.from(written, ([currency, c]) => ({ currency, total: c / 100 }))
                },
                lastInvoiceId: sorted[0].id,
                skip: skipFor(skips, id, month)
            };
            if (billedNow.has(id)) done.push(entry);
            else if (entry.skip) skipped.push(entry);
            else todo.push(entry);
        }
        // Anche chi è tolto «sempre» e il mese scorso non c'era: deve restare visibile, se no non si rimette più.
        for (const s of skips || []) {
            const id = Number(s.customer_id);
            if (byCustomer.has(id) || (s.month != null && s.month !== month)) continue;
            if (skipped.some(e => e.customer_id === id)) continue;
            skipped.push({ customer_id: id, name: (nameOf && nameOf({ customer_id: id })) || null, last: null, lastInvoiceId: null, skip: skipFor(skips, id, month) });
        }

        const byName = (a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'it');
        todo.sort((a, b) => Money.compareTotals(a.last.sum, b.last.sum) || byName(a, b));
        done.sort(byName);
        skipped.sort(byName);

        const invoiced = inMonth.map(amountOf);
        const missing = todo.flatMap(e => Money.amountsOf(e.last.sum));
        return {
            month, previous, lookback, todo, done, skipped,
            forecast: {
                invoiced: Money.totals(invoiced, base), missing: Money.totals(missing, base), expected: Money.totals(invoiced.concat(missing), base),
                invoicedCount: inMonth.length, todoCount: todo.length
            }
        };
    }

    // La riga sotto la cifra in Dashboard.
    function summaryNote(p) {
        const n = p.todo.length;
        if (n) return `${n} ${n === 1 ? 'fattura' : 'fatture'} da fare`;
        if (!p.done.length && !p.skipped.length) return 'niente da suggerire';
        return 'tutte fatte';
    }

    // Il colore dell'etichetta: ambra se manca qualcosa, verde se è tutto fatto, neutro se non c'è niente.
    function summaryTone(p) {
        return p.todo.length ? 'wait' : p.done.length ? 'ok' : 'idle';
    }

    return { LOOKBACK_MONTHS, previousMonth, skipFor, plan, summaryNote, summaryTone };
});
