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
