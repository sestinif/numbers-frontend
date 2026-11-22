const test = require('node:test');
const assert = require('node:assert');
const A = require('../activity.js');

test('titolo e soggetto di una riga', () => {
    assert.strictEqual(A.entityLabel('expense'), 'Spesa');
    assert.strictEqual(A.actionLabel('delete'), 'Eliminata');
    assert.strictEqual(A.subject({ after_data: { description: 'Hosting' } }), 'Hosting');
    assert.strictEqual(A.subject({ before_data: { invoice_number: 12 }, after_data: null }), '#12');
    assert.strictEqual(A.subject({ after_data: { filename: 'ricevuta.pdf' } }), 'ricevuta.pdf');
    assert.strictEqual(A.subject({}), '');
});

test('chi: l\'utente o un automatismo', () => {
    assert.strictEqual(A.actorLabel({ actor: 'user' }), 'Tu');
    assert.strictEqual(A.actorLabel({ actor: 'system:recurring' }), 'Automatico');
});

test('una modifica elenca solo i campi cambiati, senza i campi di servizio', () => {
    const c = A.changes({
        action: 'update',
        before_data: { id: 1, amount: '110.00', category: 'Software', updated_at: 'a' },
        after_data: { id: 1, amount: '220.00', category: 'Software', updated_at: 'b' }
    });
    assert.deepStrictEqual(c, [{ field: 'amount', label: 'Importo', from: '110.00', to: '220.00' }]);
});

test('una creazione elenca i campi riempiti; una cancellazione non elenca niente', () => {
    const c = A.changes({ action: 'create', before_data: null, after_data: { id: 3, description: 'X', amount: '5.00', notes: null, deleted_at: null } });
    assert.deepStrictEqual(c.map(x => x.field), ['description', 'amount']);
    assert.deepStrictEqual(A.changes({ action: 'delete', before_data: { amount: 1 }, after_data: { amount: 1, deleted_at: 'x' } }), []);
});

test('formatValue è leggibile e taglia i testi lunghi', () => {
    assert.strictEqual(A.formatValue(null), '—');
    assert.strictEqual(A.formatValue(true), 'sì');
    assert.strictEqual(A.formatValue('x'.repeat(100)).length, 78);
});

test('le voci del registro Wise si leggono in italiano', () => {
    assert.strictEqual(A.entityLabel('wise_movement'), 'Movimento Wise');
    assert.strictEqual(A.entityLabel('owner_loan'), 'Prestiti del proprietario');
    assert.strictEqual(A.formatValue('owner_distribution'), 'Distribuzione al proprietario');
    const list = A.changes({ action: 'update', before_data: { wise_id: '2:X:DEBIT', class: null }, after_data: { wise_id: '2:X:DEBIT', class: 'expense' } });
    assert.deepStrictEqual(list.map(c => [c.label, c.to]), [['Tipo', 'expense']]);
});
