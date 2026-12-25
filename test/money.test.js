const test = require('node:test');
const assert = require('node:assert');
const M = require('../money.js');

test('la moneta base è USD solo se l\'azienda lo dice, altrimenti EUR', () => {
    assert.strictEqual(M.baseCurrency({ base_currency: 'USD' }), 'USD');
    assert.strictEqual(M.baseCurrency({ base_currency: 'usd' }), 'USD');
    assert.strictEqual(M.baseCurrency({ base_currency: 'EUR' }), 'EUR');
    assert.strictEqual(M.baseCurrency({}), 'EUR');
    assert.strictEqual(M.baseCurrency(undefined), 'EUR');
});

test('il simbolo segue la valuta; una valuta ignota ripiega sull\'euro come prima', () => {
    assert.strictEqual(M.symbolOf('USD'), '$');
    assert.strictEqual(M.symbolOf('EUR'), '€');
    assert.strictEqual(M.symbolOf('GBP'), '£');
    assert.strictEqual(M.symbolOf('XXX'), '€');
});

test('written: Scaling (EUR) si legge come prima', () => {
    assert.deepStrictEqual(M.written({ amount: '26.70', currency: 'USD', amount_original: '30.00' }, 'EUR'), { cur: 'USD', value: 30 });
    assert.deepStrictEqual(M.written({ amount: '20.00', currency: 'EUR', amount_original: null }, 'EUR'), { cur: 'EUR', value: 20 });
    assert.deepStrictEqual(M.written({ amount: '20.00' }, 'EUR'), { cur: 'EUR', value: 20 });
});

test('written: Oakstone (USD) mostra gli euro scritti, e i dollari come sono', () => {
    assert.deepStrictEqual(M.written({ amount: '110.00', currency: 'EUR', amount_original: '100.00' }, 'USD'), { cur: 'EUR', value: 100 });
    assert.deepStrictEqual(M.written({ amount: '100.00', currency: 'USD', amount_original: null }, 'USD'), { cur: 'USD', value: 100 });
    assert.deepStrictEqual(M.written({ amount: '100.00' }, 'USD'), { cur: 'USD', value: 100 });
});

test('written: senza la cifra scritta, quella che c\'è è nella moneta base', () => {
    // Le voci «Rimborso fatturato» nascono dal server segnate EUR anche in un'azienda in dollari: 80 $, non 80 €.
    assert.deepStrictEqual(M.written({ amount: '80.00', currency: 'EUR', amount_original: null }, 'USD'), { cur: 'USD', value: 80 });
});

const eur = (total, others = []) => ({ cur: 'EUR', total, others });

test('azienda in euro: una fattura in dollari resta in dollari', () => {
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00', currency: 'USD', base_total: '90.00' }, 'EUR'), { cur: 'USD', value: 100 });
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00', currency: 'usd' }, 'EUR'), { cur: 'USD', value: 100 });
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00' }, 'EUR'), { cur: 'EUR', value: 100 });
});

test('azienda in dollari: una fattura in euro conta col cambio salvato; senza cambio resta in euro', () => {
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00', currency: 'EUR', base_total: '110.00' }, 'USD'), { cur: 'USD', value: 110 });
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00', currency: 'USD', base_total: null }, 'USD'), { cur: 'USD', value: 100 });
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00' }, 'USD'), { cur: 'USD', value: 100 });
    assert.deepStrictEqual(M.invoiceAmount({ total: '100.00', currency: 'EUR', base_total: null }, 'USD'), { cur: 'EUR', value: 100 });
});

test('totals: 1.000 € e 1.000 $ non fanno mai 2.000', () => {
    const t = M.totals([{ cur: 'EUR', value: 1000 }, { cur: 'USD', value: 1000 }], 'EUR');
    assert.deepStrictEqual(t, eur(1000, [{ cur: 'USD', total: 1000 }]));
    assert.deepStrictEqual(M.totals([{ cur: 'USD', value: 5 }], 'EUR'), eur(0, [{ cur: 'USD', total: 5 }]));
    assert.deepStrictEqual(M.totals([], 'EUR'), eur(0));
    assert.deepStrictEqual(M.totals([{ cur: 'EUR', value: 0.1 }, { cur: 'EUR', value: 0.2 }], 'EUR'), eur(0.3));
    assert.deepStrictEqual(M.totals([{ cur: 'USD', value: 5 }, { cur: 'USD', value: -5 }], 'EUR'), eur(0), 'una moneta a zero non si mostra');
});

test('averages: la media è quella delle fatture di ogni moneta', () => {
    const t = M.averages([{ cur: 'EUR', value: 100 }, { cur: 'EUR', value: 300 }, { cur: 'USD', value: 50 }], 'EUR');
    assert.deepStrictEqual(t, eur(200, [{ cur: 'USD', total: 50 }]));
    assert.deepStrictEqual(M.averages([], 'EUR'), eur(0));
});

test('compareTotals: dal più grande, contando la cifra più alta che si legge', () => {
    const [small, big, usd, both] = [eur(200), eur(8400), eur(0, [{ cur: 'USD', total: 22700 }]), eur(8400, [{ cur: 'USD', total: 100 }])];
    assert.deepStrictEqual([small, big, usd, both].sort(M.compareTotals), [usd, both, big, small]);
});

test('ricorrenti: in euro una regola in dollari resta in dollari; le annuali pesano un dodicesimo', () => {
    const made = [{ auto_source: 'rule:1', amount: '9.00', date: '2026-10-05' }];
    assert.deepStrictEqual(M.ruleMonthly({ id: 1, amount: '29.00', currency: 'USD' }, made, 'EUR'), { cur: 'USD', value: 29 });
    assert.deepStrictEqual(M.ruleMonthly({ id: 2, amount: '120.00', frequency: 'yearly' }, [], 'EUR'), { cur: 'EUR', value: 10 });
});

test('ricorrenti: in dollari una regola in euro conta con l\'ultima voce già convertita', () => {
    const exp = [
        { auto_source: 'rule:1', amount: '10.50', date: '2026-09-05' },
        { auto_source: 'rule:1', amount: '11.00', date: '2026-10-05' },
        { auto_source: 'rule:2', amount: '99.00', date: '2026-10-05' }
    ];
    assert.deepStrictEqual(M.ruleMonthly({ id: 1, amount: '10.00', currency: 'EUR' }, exp, 'USD'), { cur: 'USD', value: 11 });
    assert.deepStrictEqual(M.ruleMonthly({ id: 1, amount: '10.00', currency: 'EUR' }, [], 'USD'), { cur: 'EUR', value: 10 }, 'mai convertita: resta in euro');
    assert.deepStrictEqual(M.ruleMonthly({ id: 3, amount: '20.00', currency: 'USD' }, exp, 'USD'), { cur: 'USD', value: 20 });
});

test('dati fiscali, storico e Activity: solo se il server dice true (Scaling e server vecchi restano fuori)', () => {
    assert.strictEqual(M.complianceEnabled({ compliance_enabled: true }), true);
    assert.strictEqual(M.complianceEnabled({ compliance_enabled: false }), false);
    assert.strictEqual(M.complianceEnabled({ id: 13 }), false);
    assert.strictEqual(M.complianceEnabled(undefined), false);
});

test('parseAmount legge le cifre scritte all\'italiana e all\'inglese', () => {
    const v = s => M.parseAmount(s).value;
    assert.strictEqual(v('10.000,00'), 10000);
    assert.strictEqual(v('1.234,56'), 1234.56);
    assert.strictEqual(v('1,234.56'), 1234.56);
    assert.strictEqual(v('1234,5'), 1234.5);
    assert.strictEqual(v('10000'), 10000);
    assert.strictEqual(v('1.234.567'), 1234567);
    assert.strictEqual(v(' $ 2 500,00 '), 2500);
    assert.strictEqual(v('-12,30'), -12.3);
    assert.strictEqual(v('0,5'), 0.5);
    assert.strictEqual(v(''), null);
    assert.strictEqual(v(null), null);
});

test('parseAmount non indovina: quello che si legge in due modi si riscrive', () => {
    assert.match(M.parseAmount('10.000').error, /scrivi 10000 oppure 10\.000,00/);
    assert.match(M.parseAmount('2,500').error, /scrivi 2500 oppure 2\.500,00/);
    for (const bad of ['1.234.56', '1234.567', '0.123', '12€50', 'mille', '1,2,3', '12-5']) {
        assert.match(M.parseAmount(bad).error || '', /non è un importo/, bad);
    }
});
