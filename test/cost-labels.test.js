const test = require('node:test');
const assert = require('node:assert');
const C = require('../cost-labels.js');

test('una voce variabile non ancora confermata lo dice, in ambra', () => {
    for (const flag of [false, 'f', 0, 'false']) {
        assert.deepStrictEqual(C.expenseBadge({ auto_source: 'rule:7', cost_type: 'variable', amount_confirmed: flag }),
            { text: 'Variabile · da confermare', tone: 'pending', title: 'Importo stimato: premi «Conferma» e metti la cifra della fattura' });
    }
});

test('una voce variabile confermata resta «Variabile», senza ambra', () => {
    for (const flag of [true, 't', 1, undefined]) {
        assert.deepStrictEqual(C.expenseBadge({ auto_source: 'rule:7', cost_type: 'variable', amount_confirmed: flag }),
            { text: 'Variabile', tone: 'auto', title: 'Costo variabile, cifra confermata' });
    }
});

test('una voce di una regola fissa dice «Fisso»', () => {
    assert.deepStrictEqual(C.expenseBadge({ auto_source: 'rule:3', cost_type: 'fixed', amount_confirmed: true }),
        { text: 'Fisso', tone: 'auto', title: 'Costo fisso ricorrente' });
});

test('le voci di prima, senza tipo, restano come oggi', () => {
    assert.strictEqual(C.expenseBadge({ auto_source: 'rule:3', cost_type: null, notes: 'Voce ricorrente' }).text, 'Ricorrente');
    assert.strictEqual(C.expenseBadge({ auto_source: 'openai', notes: 'Si aggiorna da sola' }).text, 'Auto');
    assert.strictEqual(C.expenseBadge({ auto_source: 'openai', notes: 'Si aggiorna da sola' }).title, 'Si aggiorna da sola');
    assert.strictEqual(C.expenseBadge({ auto_source: null }), null);
    assert.strictEqual(C.expenseBadge({}), null);
});

test('il tipo di una regola', () => {
    assert.strictEqual(C.ruleType({ cost_type: 'variable' }), 'variable');
    assert.strictEqual(C.ruleType({ cost_type: 'fixed' }), 'fixed');
    assert.strictEqual(C.ruleType({}), 'fixed');
    assert.strictEqual(C.ruleTypeLabel({ cost_type: 'variable' }), 'Variabile · stima');
    assert.strictEqual(C.ruleTypeLabel({ cost_type: 'fixed' }), 'Fisso');
    assert.strictEqual(C.ruleTypeLabel({}), 'Fisso');
});

test('i conti già usati, senza doppioni e in ordine', () => {
    const rules = [{ account: 'Revolut Business' }, { account: ' mercury ' }, { account: null }];
    const expenses = [{ account: 'Mercury' }, { account: 'Relay' }, { account: '' }, {}];
    assert.deepStrictEqual(C.knownAccounts(rules, expenses), ['mercury', 'Relay', 'Revolut Business']);
    assert.deepStrictEqual(C.knownAccounts(null, undefined), []);
});

test('la spesa nata da un bonifico Wise ha il suo bollino', () => {
    const b = C.expenseBadge({ auto_source: 'wise:901', notes: 'Bonifico Wise n. 901' });
    assert.deepStrictEqual(b, { text: 'Wise', tone: 'auto', title: 'Bonifico Wise n. 901' });
    assert.strictEqual(C.expenseBadge({ auto_source: 'wise:5' }).title, 'Bonifico partito da Wise');
});

test('ruleState: una ricorrente stoppata questo mese vale ancora, ma ha già la sua fine', () => {
    assert.deepStrictEqual(C.ruleState({ end_period: null }, '2026-12'), { active: true, until: null, stoppable: true });
    assert.deepStrictEqual(C.ruleState({ end_period: '2026-12' }, '2026-12'), { active: true, until: '2026-12', stoppable: false });
    assert.deepStrictEqual(C.ruleState({ end_period: '2027-06' }, '2026-12'), { active: true, until: '2027-06', stoppable: true });
    assert.deepStrictEqual(C.ruleState({ end_period: '2026-11' }, '2026-12'), { active: false, until: '2026-11', stoppable: false });
});

test('deleteWarning avvisa solo per le voci che il server riscrive', () => {
    const rules = [{ id: 1, name: 'Render' }];
    assert.match(C.deleteWarning({ auto_source: 'rule:1' }, rules), /«Render».*torna da sola.*importo 0/);
    assert.strictEqual(C.deleteWarning({ auto_source: 'rule:9' }, rules), '', 'la regola non c\'è più: la voce si elimina davvero');
    assert.match(C.deleteWarning({ auto_source: 'openai' }, rules), /si aggiorna da sola/);
    assert.strictEqual(C.deleteWarning({ auto_source: 'wise:123' }, rules), '');
    assert.strictEqual(C.deleteWarning({ description: 'Hotel' }, rules), '');
    assert.strictEqual(C.deleteWarning(undefined, rules), '');
});
