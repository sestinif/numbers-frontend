const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Le funzioni vivono dentro index.html: si estraggono e si provano da sole, come formatCurrency.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
function grab(start) {
    const from = html.indexOf('        ' + start);
    assert.ok(from >= 0, start + ' non trovata in index.html');
    return html.slice(from, html.indexOf('\n        }', from) + 10);
}

function setup(answers) {
    return new Function('apiCall', 'showToast', 'console', `
        let currentCompanyId = 1, customers = [], invoices = [], expenses = [], reminders = [], notes = [], expenseNotes = [], recurringRules = [];
        ${grab('const LISTS = {')};
        ${grab('async function reloadLists(')}
        ${grab('async function reloadAfterSave(')}
        return { reloadLists, reloadAfterSave, switchTo: id => { currentCompanyId = id; }, state: () => ({ expenses, recurringRules }) };
    `)(answers.apiCall, answers.showToast || (() => {}), { error() {} });
}

test('reloadLists riempie gli elenchi chiesti; una risposta vuota vale lista vuota', async () => {
    const asked = [];
    const app = setup({ apiCall: async (m, url) => { asked.push(url); return url.endsWith('/expenses') ? [{ id: 5 }] : null; } });
    assert.strictEqual(await app.reloadLists(1, 'expenses', 'recurring'), true);
    assert.deepStrictEqual(asked, ['/companies/1/expenses', '/companies/1/recurring']);
    assert.deepStrictEqual(app.state(), { expenses: [{ id: 5 }], recurringRules: [] });
});

test('reloadLists butta la risposta se intanto si è cambiata azienda', async () => {
    let answer;
    const app = setup({ apiCall: () => new Promise(r => { answer = r; }) });
    const pending = app.reloadLists(1, 'expenses');
    app.switchTo(2);
    answer([{ id: 99, description: 'spesa della prima azienda' }]);
    assert.strictEqual(await pending, false);
    assert.deepStrictEqual(app.state().expenses, []);
});

test('se dopo il salvataggio si rompe solo la rilettura, si dice che il dato è salvato', async () => {
    const toasts = [];
    const app = setup({ apiCall: async () => [], showToast: (m, t) => toasts.push([m, t]) });
    await app.reloadAfterSave(async () => { throw new Error('rete'); });
    assert.strictEqual(toasts.length, 1);
    assert.match(toasts[0][0], /^Salvato/);
    assert.strictEqual(toasts[0][1], 'info');
});

test('ogni modulo che crea qualcosa passa da SubmitOnce', () => {
    for (const id of ['noCompanyForm', 'companyForm', 'customerForm', 'expenseForm', 'recurringForm', 'noteForm', 'reminderForm']) {
        assert.ok(html.includes(`SubmitOnce.bind(document.getElementById('${id}')`), id);
    }
});
