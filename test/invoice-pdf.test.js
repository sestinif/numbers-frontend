const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// generatePDF vive dentro index.html: la si estrae e la si fa disegnare su un foglio finto che segna cosa va dove.
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const from = html.indexOf('        function generatePDF(');
const source = html.slice(from, html.indexOf('\n        }', from) + 10);

class FakePdf {
    constructor() {
        this.page = 1; this.pages = 1; this.texts = [];
        this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 }, getNumberOfPages: () => this.pages };
        ['setFont', 'setFontSize', 'setTextColor', 'setDrawColor', 'setLineWidth', 'line', 'addImage'].forEach(k => { this[k] = () => {}; });
    }
    getTextWidth(t) { return t.length; }
    splitTextToSize(t) { return String(t).match(/.{1,60}/g) || ['']; }
    addPage() { this.pages++; this.page = this.pages; }
    setPage(n) { this.page = n; }
    text(t, x, y) { this.texts.push({ page: this.page, t, y: Math.round(y * 10) / 10 }); }
    output() { return this; }
}

function draw(items, opts = {}) {
    const company = { id: 1, name: 'Northwind LLC', address: '30 N Gould St', payment_info: 'IBAN XX00' };
    const generatePDF = new Function('window', 'customers', 'companies', 'currentCompanyId', 'currencySymbols', 'baseSymbol', 'baseCurrency', 'CompanyLogo',
        source + '; return generatePDF;')({ jspdf: { jsPDF: FakePdf } }, opts.customers || [{ id: 1, name: 'D\'Angelo S.r.l.' }], [company], 1, { EUR: '€' }, () => '€', () => 'EUR', { readyInvoice: () => null });
    return generatePDF({ date: '2026-12-01', customerId: 1, items, total: 100, currency: 'EUR', ...opts.invoice }, 'blob');
}
const items = (n, description) => Array.from({ length: n }, (_, i) => ({ description: description || `Voce ${i + 1}`, amount: 10 }));
const at = (doc, t) => doc.texts.find(x => x.t === t);

test('una fattura che sta in una pagina resta dov\'era', () => {
    const doc = draw(items(2)).blob;
    assert.strictEqual(doc.pages, 1);
    assert.deepStrictEqual([at(doc, 'Voce 1').y, at(doc, 'Voce 2').y, at(doc, 'Subtotale').y, at(doc, 'IBAN XX00').y], [117.5, 128.5, 146.5, 196]);
    assert.ok(!doc.texts.some(x => /^Pagina/.test(x.t)));
});

test('con tante voci si va a pagina nuova: niente sotto il piede, ci sono tutte le voci, il totale e l\'IBAN', () => {
    for (const n of [7, 8, 10, 14, 16, 40]) {
        const doc = draw(items(n)).blob;
        for (let i = 1; i <= n; i++) assert.ok(at(doc, `Voce ${i}`), `${n} voci: manca la ${i}`);
        assert.ok(at(doc, 'Subtotale') && at(doc, 'IBAN XX00'));
        const content = doc.texts.filter(x => !/^(Pagina|Grazie)/.test(x.t));
        assert.ok(content.every(x => x.y <= 276), `${n} voci: testo sotto il piede`);
        assert.strictEqual(doc.texts.filter(x => /^Grazie/.test(x.t)).length, doc.pages, 'il piede c\'è su ogni pagina');
        if (doc.pages > 1) assert.ok(at(doc, `Pagina ${doc.pages} di ${doc.pages}`));
    }
    assert.ok(draw(items(16)).blob.pages > 1);
});

test('una descrizione lunga si stampa tutta, senza salire sulla voce dopo', () => {
    const long = 'a'.repeat(60) + 'b'.repeat(60) + 'c'.repeat(60) + 'd'.repeat(10);
    const doc = draw([{ description: long, amount: 1 }, { description: 'Dopo', amount: 2 }]).blob;
    const last = at(doc, 'd'.repeat(10));
    assert.ok(at(doc, 'c'.repeat(60)) && last);
    assert.ok(at(doc, 'Dopo').y - last.y >= 9);
});

test('la fattura di un cliente eliminato si apre lo stesso', () => {
    const { blob, fileName } = draw(items(1), { customers: [] });
    assert.ok(at(blob, 'Cliente eliminato'));
    assert.strictEqual(fileName, 'Fattura_Cliente_eliminato_2026-12-01.pdf');
});

test('il numero della fattura sta sotto il titolo; senza numero non resta niente', () => {
    assert.strictEqual(at(draw(items(1), { invoice: { invoice_number: 34 } }).blob, 'N. 34').y, 36.5);
    assert.ok(at(draw(items(1), { invoice: { number: '2026-7' } }).blob, 'N. 2026-7'));
    assert.ok(!draw(items(1)).blob.texts.some(x => /^N\. /.test(x.t)));
});

test('gli importi hanno il punto delle migliaia e due decimali', () => {
    const doc = draw([{ description: 'Voce', amount: 4200 }], { invoice: { total: 12345.5 } }).blob;
    assert.ok(at(doc, '€ 4.200,00') && at(doc, '€ 12.345,50'));
});
