const test = require('node:test');
const assert = require('node:assert');
const U = require('../wise-ledger-ui.js');

const classes = [
    { key: 'owner_contribution', direction: 'in', owner: true },
    { key: 'owner_distribution', direction: 'out', owner: true },
    { key: 'client_income', direction: 'in', owner: false },
    { key: 'expense', direction: 'out', owner: false },
    { key: 'own_conversion', direction: null, owner: false },
];

test('le scelte dipendono dal verso del movimento; conversioni e commissioni mai col proprietario', () => {
    const keys = m => U.optionsFor(m, classes).map(c => c.key);
    assert.deepStrictEqual(keys({ direction: 'in', kind: 'bonifico' }), ['owner_contribution', 'client_income', 'own_conversion']);
    assert.deepStrictEqual(keys({ direction: 'out', kind: 'bonifico' }), ['owner_distribution', 'expense', 'own_conversion']);
    assert.deepStrictEqual(keys({ direction: 'in', kind: 'conversione' }), ['client_income', 'own_conversion']);
    assert.deepStrictEqual(keys({ direction: 'out', kind: 'commissione' }), ['expense', 'own_conversion']);
});

test('la nota del cambio dice quale cambio, di che giorno e di chi', () => {
    assert.strictEqual(U.fxNote({ fx_rate: null }), '');
    assert.strictEqual(U.fxNote({ currency: 'EUR', base_currency: 'USD', fx_rate: 1.082, fx_source: 'wise', fx_rate_date: '2026-03-06' }), '1 EUR = 1,082 USD · cambio Wise del 06/03/2026');
    assert.match(U.fxNote({ currency: 'EUR', base_currency: 'USD', fx_rate: 1.1, fx_source: 'ECB via Frankfurter', fx_rate_date: '2026-03-07' }), /cambio BCE del 07\/03\/2026/);
});

test('date, tipi e movimenti da guardare', () => {
    assert.strictEqual(U.dayIt('2026-03-02'), '02/03/2026');
    assert.strictEqual(U.dayIt(''), '');
    assert.strictEqual(U.kindLabel('conversione'), 'Conversione');
    assert.strictEqual(U.needsAttention({ effective: { key: null } }), true);
    assert.strictEqual(U.needsAttention({ effective: { key: 'expense' } }), false);
    assert.strictEqual(U.effectiveNote({ effective: { key: 'owner_contribution', source: 'owner_name' } }), 'dal nome «Proprietario»');
    assert.strictEqual(U.effectiveNote({ effective: { key: 'expense', source: 'manual' } }), '');
});
