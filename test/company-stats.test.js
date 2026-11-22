const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const S = require('../company-stats.js');
const L = require('../notes-logic.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

function fn(name) {
    const start = html.indexOf('function ' + name + '(');
    assert.ok(start > -1, name + ' non trovata');
    const next = html.indexOf('\n        function ', start + 10);
    const nextAsync = html.indexOf('\n        async function ', start + 10);
    const end = Math.min(...[next, nextAsync].filter(i => i > -1));
    return html.slice(start, end);
}

test('clienti: nessun cliente = zeri e niente miglior cliente', () => {
    assert.deepStrictEqual(S.customerStats([], {}), { count: 0, avg: 0, bestName: null });
    assert.deepStrictEqual(S.customerStats(undefined, undefined), { count: 0, avg: 0, bestName: null });
});

test('clienti: conta, media sul totale clienti e miglior cliente', () => {
    const customers = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }, { id: 4, name: 'D' }];
    const st = S.customerStats(customers, { 1: 100, 2: 300 });
    assert.strictEqual(st.count, 4);
    assert.strictEqual(st.avg, 100);
    assert.strictEqual(st.bestName, 'B');
});

test('clienti: un cliente che non è dell\'azienda non diventa il miglior cliente', () => {
    const st = S.customerStats([{ id: 1, name: 'A' }], { 99: 500 });
    assert.strictEqual(st.bestName, null);
});

test('scadenze: nessuna scadenza = zeri e nessuna data', () => {
    assert.deepStrictEqual(S.reminderStats([], '2026-11-22', L.toISODate), { pending: 0, done: 0, nextDate: null });
});

test('scadenze: in attesa, fatte e prossima futura', () => {
    const r = [
        { id: 1, due_date: '2026-11-01', completed: false },
        { id: 2, due_date: '2026-12-10', completed: false },
        { id: 3, due_date: '2026-11-30', completed: false },
        { id: 4, due_date: '2026-11-25', completed: true }
    ];
    assert.deepStrictEqual(S.reminderStats(r, '2026-11-22', L.toISODate), { pending: 3, done: 1, nextDate: '2026-11-30' });
});

test('index.html: Clienti e Scadenze usano i contatori comuni, senza uscire prima', () => {
    for (const name of ['loadCustomers', 'loadReminders']) {
        const body = fn(name);
        const early = body.indexOf('return;', body.indexOf('length === 0'));
        const stats = body.indexOf('CompanyStats.');
        assert.ok(stats > -1, name + ' non usa CompanyStats');
        assert.ok(early === -1 || stats < early, name + ' esce prima di aggiornare i contatori');
    }
});

test('index.html: cambiando azienda i contatori della pagina si azzerano subito', () => {
    assert.ok(/function resetCompanyState\(\)[\s\S]*?clearCompanyStats\(\)/.test(html));
    assert.ok(html.includes('<script src="company-stats.js"></script>'));
});
