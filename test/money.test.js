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

test('invoiceInBase: in euro le somme restano il totale scritto (invariato)', () => {
    assert.strictEqual(M.invoiceInBase({ total: '100.00', currency: 'USD', base_total: '90.00' }, 'EUR'), 100);
    assert.strictEqual(M.invoiceInBase({ total: '100.00' }, 'EUR'), 100);
});

test('invoiceInBase: in dollari una fattura in euro conta col suo base_total', () => {
    assert.strictEqual(M.invoiceInBase({ total: '100.00', currency: 'EUR', base_total: '110.00' }, 'USD'), 110);
    assert.strictEqual(M.invoiceInBase({ total: '100.00', currency: 'USD', base_total: null }, 'USD'), 100);
    assert.strictEqual(M.invoiceInBase({ total: '100.00' }, 'USD'), 100);
    assert.strictEqual(M.invoiceInBase({ total: '100.00', currency: 'EUR', base_total: null }, 'USD'), 100, 'senza cambio salvato resta il totale scritto');
});

test('ruleAmountInBase: in euro la cifra della regola, come prima', () => {
    assert.strictEqual(M.ruleAmountInBase({ id: 1, amount: '10.00', currency: 'USD' }, [{ auto_source: 'rule:1', amount: '9.00', date: '2026-10-05' }], 'EUR'), 10);
});

test('ruleAmountInBase: in dollari una regola in euro conta con l\'ultima voce già convertita', () => {
    const exp = [
        { auto_source: 'rule:1', amount: '10.50', date: '2026-09-05' },
        { auto_source: 'rule:1', amount: '11.00', date: '2026-10-05' },
        { auto_source: 'rule:2', amount: '99.00', date: '2026-10-05' }
    ];
    assert.strictEqual(M.ruleAmountInBase({ id: 1, amount: '10.00', currency: 'EUR' }, exp, 'USD'), 11);
    assert.strictEqual(M.ruleAmountInBase({ id: 1, amount: '10.00', currency: 'EUR' }, [], 'USD'), 10);
    assert.strictEqual(M.ruleAmountInBase({ id: 3, amount: '20.00', currency: 'USD' }, exp, 'USD'), 20);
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
