const test = require('node:test');
const assert = require('node:assert');
const R = require('../invoice-reminders.js');

const Money = require('../money.js');
const amounts = base => ({ base, amountOf: i => Money.invoiceAmount(i, base) });
const names = { 1: 'Aurora', 2: 'Blue Harbor', 3: 'Castello', 4: 'Delta', 5: "D'Aprile" };
const nameOf = i => names[i.customer_id] || null;
const inv = (id, date, customer, total, extra = {}) => Object.assign({ id, date: date + 'T00:00:00.000Z', customer_id: customer, total: String(total), currency: 'EUR' }, extra);
const run = (invoices, skips = [], month = '2026-12') => R.plan({ invoices, skips, month, nameOf, ...amounts('EUR') });

test('il mese prima, anche a gennaio', () => {
    assert.strictEqual(R.previousMonth('2026-12'), '2026-11');
    assert.strictEqual(R.previousMonth('2027-01'), '2026-12');
});

test('da fare: chi è stato fatturato negli ultimi 3 mesi chiusi e questo mese no', () => {
    const p = run([inv(1, '2026-11-02', 1, 4200), inv(2, '2026-11-09', 2, 6400), inv(3, '2026-12-03', 1, 4200),
        inv(4, '2026-10-05', 3, 900), inv(5, '2026-09-30', 4, 300), inv(6, '2026-08-31', 5, 700)]);
    assert.deepStrictEqual(p.lookback, ['2026-09', '2026-10', '2026-11']);
    assert.deepStrictEqual(p.todo.map(e => e.name), ['Blue Harbor', 'Castello', 'Delta']);
    assert.deepStrictEqual(p.done.map(e => e.name), ['Aurora']);
    assert.strictEqual(p.todo[0].lastInvoiceId, 2);
    // D'Aprile è di agosto: fuori dai 3 mesi
    assert.ok(!p.todo.concat(p.done).some(e => e.customer_id === 5));
});

test('il riferimento è l\'ultimo mese fatturato del cliente, non la somma dei 3 mesi', () => {
    const p = run([inv(1, '2026-09-03', 3, 800), inv(2, '2026-10-03', 3, 900), inv(3, '2026-10-20', 3, 100), inv(4, '2026-12-01', 1, 50)]);
    const c = p.todo[0];
    assert.strictEqual(c.last.month, '2026-10');
    assert.strictEqual(c.last.sum.total, 1000);
    assert.strictEqual(c.last.invoices, 2);
    assert.strictEqual(c.lastInvoiceId, 3);
    assert.strictEqual(p.forecast.expected.total, 1050);
});

test('a gennaio la finestra scavalca l\'anno', () => {
    const p = run([inv(1, '2026-10-05', 3, 900)], [], '2027-01');
    assert.deepStrictEqual(p.lookback, ['2026-10', '2026-11', '2026-12']);
    assert.strictEqual(p.todo.length, 1);
});

test('appena la fattura del mese esiste, il suggerimento sparisce', () => {
    const base = [inv(1, '2026-11-02', 2, 6400)];
    assert.strictEqual(run(base).todo.length, 1);
    assert.strictEqual(run(base.concat(inv(2, '2026-12-07', 2, 100))).todo.length, 0);
});

test('previsione: già fatturato + per chi manca la cifra del mese scorso', () => {
    const p = run([inv(1, '2026-11-02', 1, 4200), inv(2, '2026-11-09', 2, 6400), inv(3, '2026-11-20', 2, 0.1),
        inv(4, '2026-12-03', 1, 4000), inv(5, '2026-12-05', 4, 1850)]);
    assert.strictEqual(p.forecast.invoiced.total, 5850);          // anche il cliente nuovo di dicembre conta
    assert.strictEqual(p.forecast.missing.total, 6400.1);         // Blue Harbor: due fatture a novembre, sommate in centesimi
    assert.strictEqual(p.forecast.expected.total, 12250.1);
    assert.strictEqual(p.todo[0].last.invoices, 2);
});

test('valute: i totali usano la moneta base, la cifra scritta resta per valuta', () => {
    const p = R.plan({
        invoices: [inv(1, '2026-11-02', 1, 1000, { currency: 'EUR', base_total: 1100 }), inv(2, '2026-11-04', 1, 500, { currency: 'USD' })],
        skips: [], month: '2026-12', nameOf, ...amounts('USD')
    });
    assert.strictEqual(p.todo[0].last.sum.total, 1600);
    assert.deepStrictEqual(p.todo[0].last.written, [{ currency: 'USD', total: 500 }, { currency: 'EUR', total: 1000 }]);
    assert.strictEqual(p.forecast.expected.total, 1600);
});

test('azienda in euro: la previsione tiene separati euro e dollari', () => {
    const p = run([inv(1, '2026-11-02', 1, 4200), inv(2, '2026-11-09', 2, 6400, { currency: 'USD' }), inv(3, '2026-12-03', 3, 1000), inv(4, '2026-12-04', 3, 500, { currency: 'USD' })]);
    assert.deepStrictEqual(p.forecast.invoiced, { cur: 'EUR', total: 1000, others: [{ cur: 'USD', total: 500 }] });
    assert.deepStrictEqual(p.forecast.missing, { cur: 'EUR', total: 4200, others: [{ cur: 'USD', total: 6400 }] });
    assert.deepStrictEqual(p.forecast.expected, { cur: 'EUR', total: 5200, others: [{ cur: 'USD', total: 6900 }] });
});

test('tolto solo per questo mese: fuori dal suggerimento e dalla previsione, torna il mese dopo', () => {
    const invoices = [inv(1, '2026-11-02', 5, 700), inv(2, '2026-12-02', 5, 700)];
    const skips = [{ id: 9, customer_id: 5, month: '2026-12' }];
    const dec = run(invoices.slice(0, 1), skips);
    assert.strictEqual(dec.todo.length, 0);
    assert.deepStrictEqual(dec.skipped.map(e => e.name), ["D'Aprile"]);
    assert.strictEqual(dec.forecast.expected.total, 0);
    const jan = run(invoices, skips, '2027-01');
    assert.deepStrictEqual(jan.todo.map(e => e.name), ["D'Aprile"]);
});

test('tolto «sempre»: resta fuori ogni mese e resta visibile per rimetterlo, anche senza fatture recenti', () => {
    const skips = [{ id: 3, customer_id: 5, month: null }];
    const p = run([inv(1, '2026-11-02', 5, 700)], skips);
    assert.strictEqual(p.todo.length, 0);
    assert.strictEqual(p.skipped[0].skip.id, 3);
    const later = run([], skips, '2027-03');
    assert.deepStrictEqual(later.skipped.map(e => e.customer_id), [5]);
    assert.strictEqual(later.skipped[0].last, null);
});

test('un tolto che poi viene fatturato lo stesso: conta come fatto', () => {
    const p = run([inv(1, '2026-11-02', 5, 700), inv(2, '2026-12-04', 5, 700)], [{ id: 1, customer_id: 5, month: '2026-12' }]);
    assert.deepStrictEqual(p.done.map(e => e.customer_id), [5]);
    assert.strictEqual(p.skipped.length, 0);
});

test('i tolti di un mese passato non contano più', () => {
    const p = run([inv(1, '2026-11-02', 5, 700)], [{ id: 1, customer_id: 5, month: '2026-11' }]);
    assert.strictEqual(p.todo.length, 1);
    assert.strictEqual(p.skipped.length, 0);
});

test('azienda nuova o vuota: niente da suggerire, previsione zero', () => {
    const p = run([]);
    assert.deepStrictEqual([p.todo, p.done, p.skipped], [[], [], []]);
    assert.strictEqual(p.forecast.expected.total, 0);
    assert.strictEqual(R.summaryNote(p), 'niente da suggerire');
    assert.strictEqual(R.summaryTone(p), 'idle');
});

test('la riga in Dashboard', () => {
    assert.strictEqual(R.summaryNote(run([inv(1, '2026-11-02', 1, 1)])), '1 fattura da fare');
    assert.strictEqual(R.summaryNote(run([inv(1, '2026-11-02', 1, 1), inv(2, '2026-11-02', 2, 1)])), '2 fatture da fare');
    const all = run([inv(1, '2026-11-02', 1, 1), inv(2, '2026-12-02', 1, 1)]);
    assert.strictEqual(R.summaryNote(all), 'tutte fatte');
    assert.strictEqual(R.summaryTone(all), 'ok');
});

test('fatture senza cliente non rompono niente', () => {
    const p = run([inv(1, '2026-11-02', null, 100), inv(2, '2026-12-02', null, 50)]);
    assert.strictEqual(p.todo.length, 0);
    assert.strictEqual(p.forecast.invoiced.total, 50);
});
