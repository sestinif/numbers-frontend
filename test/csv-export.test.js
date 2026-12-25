const test = require('node:test');
const assert = require('node:assert');
const C = require('../csv-export.js');

const lines = csv => csv.slice(1).split('\r\n');

test('spese: BOM, date leggibili, virgole e virgolette nella descrizione', () => {
    const csv = C.expensesCsv([
        { date: '2026-12-03T00:00:00.000Z', description: 'Hotel "Città", Forlì', category: 'Trasporti', amount: '120.00' },
        { date: '2025-01-03', description: '=SOMMA(A1)', category: null, amount: 5 }
    ], 'EUR');
    assert.strictEqual(csv.charCodeAt(0), 0xFEFF);
    assert.deepStrictEqual(lines(csv), [
        'Data,Descrizione,Categoria,Importo',
        '03/12/2026,"Hotel ""Città"", Forlì",Trasporti,120.00',
        "03/01/2025,'=SOMMA(A1),-,5.00",
        ''
    ]);
});

test('spese in dollari: cifra scritta e cambio', () => {
    const csv = C.expensesCsv([{ date: '2026-12-03', description: 'Dominio', category: 'Software', amount: '22.00', currency: 'EUR', amount_original: '20.00', fx_rate: '1.100000', fx_rate_date: '2026-12-02T00:00:00.000Z', fx_source: 'ECB via Frankfurter' }], 'USD');
    assert.deepStrictEqual(lines(csv).slice(0, 2), [
        'Data,Descrizione,Categoria,Importo USD,Valuta scritta,Cifra scritta,Cambio,Data del cambio,Fonte del cambio',
        '03/12/2026,Dominio,Software,22.00,EUR,20.00,1.100000,02/12/2026,ECB via Frankfurter'
    ]);
});

test('fatture: cliente con la virgola, pagata e giorno del pagamento', () => {
    const ctx = { nameOf: i => i.customer_id === 1 ? 'D\'Angelo, Rossi & C.' : 'Cliente eliminato', isPaid: i => i.paid === true };
    const list = [
        { invoice_number: '12', date: '2026-12-01T00:00:00.000Z', customer_id: 1, currency: 'EUR', total: '1850.00', paid: true, paid_date: '2026-12-20' },
        { invoice_number: '11', date: '2026-11-01T00:00:00.000Z', customer_id: null, currency: 'USD', total: '100.00', paid: false, paid_date: null }
    ];
    assert.deepStrictEqual(lines(C.invoicesCsv(list, 'EUR', ctx)), [
        'Numero Fattura,Data,Cliente,Valuta,Importo,Pagata,Data del pagamento',
        '12,01/12/2026,"D\'Angelo, Rossi & C.",EUR,1850.00,sì,20/12/2026',
        '11,01/11/2026,Cliente eliminato,USD,100.00,no,',
        ''
    ]);
    assert.strictEqual(lines(C.invoicesCsv([{ ...list[0], base_total: '2035.00', fx_rate: '1.1' }], 'USD', ctx))[1],
        '12,01/12/2026,"D\'Angelo, Rossi & C.",EUR,1850.00,2035.00,1.1,,,sì,20/12/2026');
});
