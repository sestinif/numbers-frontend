const test = require('node:test');
const assert = require('node:assert');
const U = require('../pack-5472-ui.js');

const pack = {
    company: { id: 14, name: 'Oakstone Thirteen LLC' }, fiscal_year: 2026, base_currency: 'USD', period: { start: '2026-02-10', end: '2026-12-31' },
    readiness: { ready: false, errors: 1, warnings: 1 },
    checks: [
        { key: 'ein', level: 'error', label: 'EIN', detail: 'Manca l\'EIN.' },
        { key: 'ownership', level: 'warning', label: 'Quota', detail: 'Sotto il 25%.' },
        { key: 'ok', level: 'ok', label: 'Nome', detail: null },
    ],
    parts: [
        { id: 'part-1', title: 'Parte I', intro: null, fields: [
            { label: 'EIN', value: null, missing: true },
            { label: 'Total assets', value: null, manual: true, hint: 'A mano.' },
            { label: 'Name', value: '=HYPERLINK("x")' },
            { label: 'Note', value: 'con, virgola e "virgolette"' },
        ], tables: [] },
        { id: 'part-4', title: 'Parte IV', intro: 'Totali.', fields: [], tables: [{
            id: 'contributions', title: 'Conferimenti', total: 5220,
            columns: [{ key: 'date', label: 'Data', kind: 'date' }, { key: 'counterparty', label: 'Controparte', kind: 'text' }, { key: 'amount_base', label: 'Importo USD', kind: 'money' }],
            rows: [{ date: '2026-03-02', counterparty: 'Federico', amount_base: 5000 }, { date: '2026-05-10', counterparty: 'Federico', amount_base: 220 }],
        }] },
    ],
};

test('date, importi e cambi come si leggono in italiano', () => {
    assert.strictEqual(U.dayIt('2026-03-02'), '02/03/2026');
    assert.strictEqual(U.dayIt(null), '');
    assert.strictEqual(U.cellText(12345.5, 'money'), '12.345,50');
    assert.strictEqual(U.cellText(50, 'money'), '50,00');
    assert.strictEqual(U.cellText(1.1, 'rate'), '1,10');
    assert.strictEqual(U.cellText(1.082, 'rate'), '1,082');
    assert.strictEqual(U.cellText(null, 'money'), '');
    assert.strictEqual(U.cellText('2026-05-10', 'date'), '10/05/2026');
});

test('la frase di stato dice cosa manca', () => {
    assert.strictEqual(U.summaryText({ readiness: { ready: true, errors: 0, warnings: 0 } }), 'Tutto pronto: i dati sono completi.');
    assert.strictEqual(U.summaryText({ readiness: { ready: true, errors: 0, warnings: 2 } }), 'Pronto, ma 2 cose da controllare.');
    assert.strictEqual(U.summaryText({ readiness: { ready: false, errors: 1, warnings: 0 } }), 'Non ancora pronto: 1 cosa da sistemare.');
    assert.strictEqual(U.summaryText(pack), 'Non ancora pronto: 1 cosa da sistemare, 1 da controllare.');
    assert.strictEqual(U.levelLabel('error'), 'Da sistemare');
    assert.strictEqual(U.levelLabel('ok'), 'OK');
});

test('CSV: virgolette, formule neutralizzate, campi mancanti dichiarati', () => {
    assert.strictEqual(U.csvCell('a,b'), '"a,b"');
    assert.strictEqual(U.csvCell('dice "sì"'), '"dice ""sì"""');
    assert.strictEqual(U.csvCell('=1+1'), "'=1+1");
    assert.strictEqual(U.csvCell(-5), '-5', 'i numeri veri restano numeri');
    assert.strictEqual(U.csvCell('-5.00'), '-5.00', 'anche se la cifra è già scritta');
    assert.strictEqual(U.csvCell('-'), '-');
    assert.strictEqual(U.csvCell('-2+3'), "'-2+3");
    assert.strictEqual(U.csvCell(null), '');
    const csv = U.toCsv(pack);
    assert.ok(csv.startsWith('﻿'));
    const lines = csv.slice(1).split('\r\n');
    assert.strictEqual(lines[0], 'Pacchetto Form 5472 / 1120 pro forma — Oakstone Thirteen LLC');
    assert.ok(lines.includes('EIN,Da sistemare,Manca l\'EIN.'));
    assert.ok(lines.includes('EIN,,MANCANTE.'));
    assert.ok(lines.includes('Total assets,,DA COMPILARE A MANO. A mano.'));
    assert.ok(lines.some(l => l.startsWith("Name,\"'=HYPERLINK")), 'la formula è neutralizzata con un apice')
    assert.ok(lines.includes('Note,"con, virgola e ""virgolette""",'));
});

test('CSV: le sezioni seguono l\'ordine del pacchetto e le tabelle hanno intestazione, righe e totale', () => {
    const lines = U.toCsv(pack).slice(1).split('\r\n');
    const order = ['CONTROLLI DI COMPLETEZZA', 'PARTE I', 'PARTE IV'].map(h => lines.indexOf(h));
    assert.ok(order.every(i => i >= 0) && order[0] < order[1] && order[1] < order[2], JSON.stringify(order));
    const i = lines.indexOf('Conferimenti');
    assert.deepStrictEqual(lines.slice(i + 1, i + 5), ['Data,Controparte,Importo USD', '02/03/2026,Federico,5000', '10/05/2026,Federico,220', 'Totale,,5220']);
});

test('nome del file: azienda e anno', () => {
    assert.strictEqual(U.csvFileName(pack), 'pacchetto-5472-oakstone-thirteen-llc-2026.csv');
});
