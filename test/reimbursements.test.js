const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../reimbursements.js');

const note = o => Object.assign({ id: 1, description: 'Hotel', amount: '80.00', action_type: 'invoice', customer_name: '4', completed: false, invoice_id: null }, o);

test('modificare un rimborso già fatturato non lo stacca dalla sua fattura', () => {
    const body = R.editBody(note({ completed: true, invoice_id: 12, action_type: 'reimburse' }), { description: 'Hotel Milano', amount: 80, action_type: 'invoice' });
    assert.deepStrictEqual(body, { description: 'Hotel Milano', amount: 80, action_type: 'reimburse', completed: true, invoice_id: 12 });
});

test('modificare un rimborso in sospeso lo lascia in sospeso, anche se in lista non c\'è ancora', () => {
    const fields = { description: 'Taxi', amount: 20, action_type: 'invoice' };
    assert.deepStrictEqual(R.editBody(note(), fields), { ...fields, completed: false, invoice_id: null });
    assert.deepStrictEqual(R.editBody(undefined, fields), { ...fields, completed: false, invoice_id: null });
});

test('in fattura si offrono i rimborsi in sospeso di quel cliente, meno quelli già aggiunti', () => {
    const notes = [note({ id: 1 }), note({ id: 2 }), note({ id: 3, customer_name: '5' }), note({ id: 4, completed: true }), note({ id: 5, action_type: 'reimburse' })];
    assert.deepStrictEqual(R.pendingFor(notes, 4, []).map(n => n.id), [1, 2]);
    assert.deepStrictEqual(R.pendingFor(notes, '4', ['1']).map(n => n.id), [2]);
    assert.deepStrictEqual(R.pendingFor(notes, '', []), []);
});

test('il corpo di un rimborso messo in fattura porta il giorno, non l\'istante', () => {
    const body = R.billedBody(note({ date: '2026-12-03T00:00:00.000Z', notes: 'due notti' }), 34);
    assert.deepStrictEqual(body, { description: 'Hotel', amount: '80.00', action_type: 'invoice', customer_name: '4', date: '2026-12-03', notes: 'due notti', completed: true, invoice_id: 34 });
    assert.strictEqual(R.billedBody(note(), 34).date, null);
});

test('il cliente di un rimborso: nome, nome scritto a mano, oppure eliminato', () => {
    const customers = [{ id: 4, name: 'D\'Angelo & Figli' }];
    assert.strictEqual(R.customerLabel(note(), customers), 'D\'Angelo & Figli');
    assert.strictEqual(R.customerLabel(note({ customer_name: '12' }), customers), 'Cliente eliminato');
    assert.strictEqual(R.customerLabel(note({ customer_name: 'Rossi' }), customers), 'Rossi');
    assert.strictEqual(R.customerLabel(note({ customer_name: null }), customers), '?');
});

test('le ricevute che il server rifiuterebbe si fermano prima di salvare', () => {
    const file = o => Object.assign({ name: 'foto.jpg', size: 1000, type: 'image/jpeg' }, o);
    assert.strictEqual(R.refusedFiles([]), '');
    assert.strictEqual(R.refusedFiles([file(), file({ type: 'application/pdf', size: 5 * 1024 * 1024 })]), '');
    assert.match(R.refusedFiles([file({ name: 'scansione.pdf', type: 'application/pdf', size: 7 * 1024 * 1024 })]), /scansione\.pdf.*5 MB/);
    assert.match(R.refusedFiles([file({ name: 'nota.docx', type: '' })]), /nota\.docx/);
    assert.match(R.refusedFiles(Array.from({ length: 11 }, () => file())), /10/);
});

test('il nome di una ricevuta non finisce mai dentro il codice di un bottone', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
    assert.ok(html.includes('onclick="downloadReceipt(${r.id}, this.dataset.filename)"'));
    assert.ok(!/onclick="[^"]*escapeHtml\(/.test(html), 'un nome con l\'apostrofo spezzerebbe la stringa');
});
