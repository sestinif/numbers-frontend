const test = require('node:test');
const assert = require('node:assert');
const T = require('../table-view.js');

const sorted = (kind, list) => list.slice().sort((a, b) => T.compare(kind, a, b));

test('i nomi si ordinano come nomi, anche con dentro delle cifre', () => {
    assert.deepStrictEqual(sorted('text', ['Zoom 1 licenza', 'Canva 3 licenze', 'Adobe 5 licenze']), ['Adobe 5 licenze', 'Canva 3 licenze', 'Zoom 1 licenza']);
    assert.deepStrictEqual(sorted('text', ['Volo Roma-Milano 12', 'Hotel 28/11/2026', 'Hotel 3/1/2027']), ['Hotel 3/1/2027', 'Hotel 28/11/2026', 'Volo Roma-Milano 12']);
    assert.deepStrictEqual(sorted('text', ['Zeta', 'èlite', 'D\'Angelo']), ['D\'Angelo', 'èlite', 'Zeta']);
});

test('gli importi si ordinano per cifra, col punto delle migliaia e il segno', () => {
    assert.deepStrictEqual(sorted('num', ['€1.234,56', '€950,00', '-€5,00', '$12.000,00']), ['-€5,00', '€950,00', '€1.234,56', '$12.000,00']);
    assert.strictEqual(T.parseNumber('€1.234.567,00'), 1234567);
    assert.deepStrictEqual(sorted('num', ['10', '9', '100']), ['9', '10', '100']);
});

test('le date si ordinano per giorno; chi non ce l\'ha sta prima', () => {
    assert.deepStrictEqual(sorted('date', ['28/12/2025', '1/2/2026', '-', '31/1/2026']), ['-', '28/12/2025', '31/1/2026', '1/2/2026']);
    assert.strictEqual(T.compare('date', '-', '-'), 0);
});
