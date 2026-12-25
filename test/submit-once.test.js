const test = require('node:test');
const assert = require('node:assert');
const { bind } = require('../submit-once.js');

function fakeForm() {
    const btn = { disabled: false };
    let onSubmit;
    return {
        btn,
        addEventListener: (type, fn) => { onSubmit = fn; },
        querySelector: () => btn,
        submit: () => onSubmit({ preventDefault() {} })
    };
}

test('un doppio invio salva una volta sola e il tasto resta spento finché non ha finito', async () => {
    const form = fakeForm();
    let calls = 0, finish;
    bind(form, () => { calls++; return new Promise(r => { finish = r; }); });
    const first = form.submit();
    await form.submit();
    assert.strictEqual(calls, 1);
    assert.strictEqual(form.btn.disabled, true);
    finish();
    await first;
    assert.strictEqual(form.btn.disabled, false);
    form.submit();
    assert.strictEqual(calls, 2, 'a salvataggio finito si può inviare di nuovo');
});

test('se il salvataggio va in errore il modulo si riaccende', async () => {
    const form = fakeForm();
    bind(form, async () => { throw new Error('rete'); });
    await assert.rejects(form.submit());
    assert.strictEqual(form.btn.disabled, false);
});
