const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('menu: una voce con hidden non si vede (Scaling Catalyst non ha le pagine di conformità)', () => {
    assert.ok(/\.sidebar-nav-item\[hidden\][^{]*\{\s*display:\s*none/.test(html));
});

test('hidden nasconde davvero anche chi ha un display suo (riquadro e pagine della Posta, Compensi senza Wise)', () => {
    const rule = html.match(/([^{}\n]*\[hidden\][^{]*)\{\s*display:\s*none/g).join(' ');
    for (const name of ['.inbox-frame', '.inbox-pager', '.mini-stat']) assert.ok(rule.includes(name + '[hidden]'), name);
});
