const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const H = require('../help.js');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('ogni «?» della pagina ha la sua spiegazione', () => {
    const keys = [...html.matchAll(/data-help="([^"]+)"/g), ...html.matchAll(/Help\.dot\('([^'+]+)'\)/g)].map(m => m[1]);
    assert.ok(keys.length >= 10);
    for (const k of keys) assert.ok(H.TEXTS[k], 'manca il testo di ' + k);
    for (const k of ['wl-contributions', 'wl-distributions', 'wl-loans-received', 'wl-loans-repaid', 'pk-pro-forma-1120', 'pk-part-1', 'pk-part-2', 'pk-part-3', 'pk-part-4', 'pk-fx']) assert.ok(H.dot(k).includes(`data-help="${k}"`), k);
});

test('una voce senza spiegazione non mette il «?»', () => {
    assert.strictEqual(H.dot('inesistente'), '');
    assert.strictEqual(H.dot(undefined), '');
});

test('la pagina carica help.js', () => {
    assert.ok(html.includes('<script src="help.js"></script>'));
});
