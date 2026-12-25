const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// animateValue vive dentro index.html: la si estrae e la si prova con un orologio finto.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const m = html.match(/function animateValue\(el, target, formatter\) \{[\s\S]*?\n        \}/);
assert.ok(m, 'animateValue non trovata in index.html');

function clock() {
    let now = 0, queue = [];
    const animateValue = new Function('window', 'performance', 'requestAnimationFrame', m[0] + '; return animateValue;')(
        { matchMedia: () => ({ matches: false }) }, { now: () => now }, f => queue.push(f));
    const run = ms => { for (const end = now + ms; now < end;) { now += 16; const frames = queue; queue = []; frames.forEach(f => f(now)); } };
    return { animateValue, run };
}

test('avanti e indietro in fretta: resta la cifra del mese che si guarda', () => {
    const { animateValue, run } = clock(), el = {}, fmt = v => v.toFixed(2);
    animateValue(el, 10000, fmt); run(1000);
    animateValue(el, 4000, fmt); run(200);
    animateValue(el, 10000, fmt); run(1500);
    assert.strictEqual(el.textContent, '10000.00');
});

test('la conta arriva alla cifra giusta', () => {
    const { animateValue, run } = clock(), el = {}, fmt = v => v.toFixed(2);
    animateValue(el, 184.3, fmt); run(300);
    assert.notStrictEqual(el.textContent, '184.30');
    run(700);
    assert.strictEqual(el.textContent, '184.30');
});
