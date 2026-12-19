const test = require('node:test');
const assert = require('node:assert');
const R = require('../receipt-mail.js');

test('notesOfInvoice prende solo i rimborsi di quella fattura', () => {
    const notes = [{ id: 1, invoice_id: 5 }, { id: 2, invoice_id: '5' }, { id: 3, invoice_id: 6 }, { id: 4, invoice_id: null }, { id: 5 }];
    assert.deepStrictEqual(R.notesOfInvoice(notes, 5).map(n => n.id), [1, 2]);
    assert.deepStrictEqual(R.notesOfInvoice(null, 5), []);
});

test('withoutReceipts trova i rimborsi senza ricevuta', () => {
    const notes = [{ id: 1, receipts_count: 2 }, { id: 2, receipts_count: 0 }, { id: 3 }];
    assert.deepStrictEqual(R.withoutReceipts(notes).map(n => n.id), [2, 3]);
});

test('checkSize: 8 MB esatti passano, un byte in più no, e il messaggio dice i numeri', () => {
    const ok = R.checkSize([{ size: R.MAX_BYTES }]);
    assert.strictEqual(ok.ok, true);
    const bad = R.checkSize([{ size: 5 * 1024 * 1024 }, { size: 4 * 1024 * 1024 }]);
    assert.strictEqual(bad.ok, false);
    assert.match(bad.message, /9,0 MB/);
    assert.match(bad.message, /8,0 MB/);
    assert.strictEqual(R.checkSize([]).ok, true);
});

test('uniqueNames evita doppioni, anche col PDF della fattura', () => {
    assert.deepStrictEqual(
        R.uniqueNames(['scontrino.pdf', 'scontrino.pdf', 'foto.jpg'], ['Fattura-1.pdf']),
        ['scontrino.pdf', 'scontrino (2).pdf', 'foto.jpg']);
    assert.deepStrictEqual(R.uniqueNames(['Fattura-1.pdf'], ['fattura-1.pdf']), ['Fattura-1 (2).pdf']);
    assert.deepStrictEqual(R.uniqueNames(['senzaestensione', 'senzaestensione']), ['senzaestensione', 'senzaestensione (2)']);
});

test('receiptMailDraft: singolare e plurale, con e senza ricevute', () => {
    const uno = R.receiptMailDraft({ description: 'Dominio', dateText: '12/12/2026', amountText: '$ 15,00', companyName: 'Oakstone Thirteen LLC', count: 1 });
    assert.strictEqual(uno.subject, 'Ricevuta del rimborso — Dominio — Oakstone Thirteen LLC');
    assert.match(uno.text, /in allegato la ricevuta della spesa «Dominio» del 12\/12\/2026, per un importo di \$ 15,00\./);
    assert.ok(uno.text.endsWith('Grazie,\nOakstone Thirteen LLC'));
    const due = R.receiptMailDraft({ description: 'Dominio', companyName: 'X', count: 2 });
    assert.match(due.subject, /^Ricevute del rimborso/);
    assert.match(due.text, /le ricevute della spesa/);
    const zero = R.receiptMailDraft({ description: 'Dominio', companyName: 'X', count: 0 });
    assert.doesNotMatch(zero.text, /in allegato/);
    assert.match(zero.text, /le scrivo in merito alla spesa «Dominio»/);
});

test('invoiceReceiptsLine è vuota senza ricevute', () => {
    assert.strictEqual(R.invoiceReceiptsLine(0), '');
    assert.match(R.invoiceReceiptsLine(1), /la ricevuta del rimborso incluso/);
    assert.match(R.invoiceReceiptsLine(3), /3 ricevute dei rimborsi inclusi/);
});

test('missingWarning nomina i rimborsi senza ricevuta e non c è se sono tutti a posto', () => {
    assert.strictEqual(R.missingWarning([]), '');
    assert.match(R.missingWarning([{ description: 'Hosting' }]), /«Hosting» non ha nessuna ricevuta/);
    assert.match(R.missingWarning([{ description: 'A' }, { description: 'B' }]), /2 rimborsi non hanno nessuna ricevuta \(«A», «B»\)/);
});

test('formatSize: KB sotto 1 MB, MB sopra', () => {
    assert.strictEqual(R.formatSize(120000), '117 KB');
    assert.strictEqual(R.formatSize(10), '1 KB');
    assert.strictEqual(R.formatSize(4800000), '4,6 MB');
});

test('invoiceMailDraft: stesso testo di prima, con la riga delle ricevute solo se ce ne sono', () => {
    const base = { number: 7, dateText: '02/12/2026', totalText: '$4.800,00', companyName: 'Oakstone Thirteen LLC' };
    const senza = R.invoiceMailDraft(Object.assign({ receiptsCount: 0 }, base));
    assert.strictEqual(senza.subject, 'Fattura n. 7 del 02/12/2026 — Oakstone Thirteen LLC');
    assert.strictEqual(senza.text, 'Buongiorno,\n\nin allegato la fattura n. 7 del 02/12/2026, per un totale di $4.800,00.\n\nPer qualsiasi domanda basta rispondere a questa email.\n\nGrazie,\nOakstone Thirteen LLC');
    const con = R.invoiceMailDraft(Object.assign({ receiptsCount: 2 }, base));
    assert.match(con.text, /totale di \$4\.800,00\.\n\nIn allegato anche le 2 ricevute dei rimborsi inclusi in fattura\.\n\nPer qualsiasi/);
});

test('gmailComposeUrl codifica destinatario, oggetto e testo (anche accenti, a capo e &)', () => {
    const url = R.gmailComposeUrl({ to: 'ap@cliente.it', subject: 'Fattura n. 1 — A&B', text: 'Ciao,\n\nè tutto' });
    const u = new URL(url);
    assert.strictEqual(u.origin + u.pathname, 'https://mail.google.com/mail/');
    assert.strictEqual(u.searchParams.get('view'), 'cm');
    assert.strictEqual(u.searchParams.get('to'), 'ap@cliente.it');
    assert.strictEqual(u.searchParams.get('su'), 'Fattura n. 1 — A&B');
    assert.strictEqual(u.searchParams.get('body'), 'Ciao,\n\nè tutto');
    assert.doesNotMatch(url, /\+/);
    assert.strictEqual(new URL(R.gmailComposeUrl({})).searchParams.get('to'), '');
});

test('missingWarning per la bozza non dice che parte', () => {
    assert.match(R.missingWarning([{ description: 'A' }], true), /la bozza è pronta senza/);
    assert.doesNotMatch(R.missingWarning([{ description: 'A' }], true), /parte/);
});

test('invoiceMailDraft variante compensi: il testo di Federico, con la riga delle ricevute solo se ci sono', () => {
    const base = { number: 34, dateText: '03/12/2026', totalText: '€4.200,00', companyName: 'Scaling Catalyst LLC', variant: 'compensi' };
    const senza = R.invoiceMailDraft(Object.assign({ receiptsCount: 0 }, base));
    assert.strictEqual(senza.subject, 'Fattura n. 34 del 03/12/2026 — Scaling Catalyst LLC');
    assert.strictEqual(senza.text, 'Ciao,\nin allegato la fattura relativa ai compensi del mese\n\n--\nFederico Sestini\nScaling Catalyst LLC');
    const con = R.invoiceMailDraft(Object.assign({ receiptsCount: 1 }, base));
    assert.strictEqual(con.text, 'Ciao,\nin allegato la fattura relativa ai compensi del mese\n\nIn allegato anche la ricevuta del rimborso incluso in fattura.\n\n--\nFederico Sestini\nScaling Catalyst LLC');
});
