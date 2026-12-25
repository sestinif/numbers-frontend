// Numbers — i file CSV di fatture e spese. Stesse righe e colonne di sempre, scritte in modo che Excel le apra giuste:
// accenti (BOM), virgole e virgolette nei nomi, date gg/mm/aaaa. Le celle le scrive pack-5472-ui.js, come per il Form 5472.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./pack-5472-ui.js'), require('./money.js'));
    else root.CsvExport = factory(root.Pack5472Ui, root.Money);
})(typeof self !== 'undefined' ? self : this, function (Pack, Money) {

    const FX_HEADERS = ['Cambio', 'Data del cambio', 'Fonte del cambio'];
    const amount = n => parseFloat(n).toFixed(2);
    const fxCells = x => [x.fx_rate, Pack.dayIt(x.fx_rate_date), x.fx_source];

    function file(rows) { return '\uFEFF' + rows.map(Pack.csvLine).join('\r\n') + '\r\n'; }

    // Fuori dall'euro il file porta anche la cifra scritta e il cambio usato, utili per il registro.
    function expensesCsv(expenses, base) {
        const withFx = base !== 'EUR';
        const rows = [['Data', 'Descrizione', 'Categoria', 'Importo' + (withFx ? ' ' + base : '')]
            .concat(withFx ? ['Valuta scritta', 'Cifra scritta', ...FX_HEADERS] : [])];
        for (const e of expenses) {
            const row = [Pack.dayIt(e.expense_date || e.date), e.description, e.category || '-', amount(e.amount)];
            if (withFx) {
                const w = Money.written(e, base);
                row.push(w.cur, amount(w.value), ...fxCells(e));
            }
            rows.push(row);
        }
        return file(rows);
    }

    // nameOf: il nome del cliente di una fattura; isPaid: se è pagata.
    function invoicesCsv(invoices, base, { nameOf, isPaid }) {
        const withFx = base !== 'EUR';
        const rows = [['Numero Fattura', 'Data', 'Cliente', 'Valuta', 'Importo']
            .concat(withFx ? ['Importo ' + base, ...FX_HEADERS] : [], ['Pagata', 'Data del pagamento'])];
        for (const i of invoices) {
            const row = [i.invoice_number || i.number, Pack.dayIt(i.invoice_date || i.date), nameOf(i), i.currency || base, amount(i.total)];
            // Senza un cambio salvato l'importo nella moneta base non si sa: la cella resta vuota.
            const inBase = Money.invoiceAmount(i, base);
            if (withFx) row.push(inBase.cur === base ? amount(inBase.value) : '', ...fxCells(i));
            row.push(isPaid(i) ? 'sì' : 'no', Pack.dayIt(i.paid_date));
            rows.push(row);
        }
        return file(rows);
    }

    return { expensesCsv, invoicesCsv };
});
