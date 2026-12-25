const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const I = require('../incassi.js');
const RowSheet = require('../row-sheet.js');

const TODAY = '2026-12-04';
const Money = require('../money.js');
const ctx = (base = 'EUR') => ({ today: TODAY, base, amountOf: i => Money.invoiceAmount(i, base) });
const eur = (count, total, others = []) => ({ count, cur: 'EUR', total, others });
const inv = (id, date, total, extra = {}) => Object.assign({ id, invoice_number: String(id), date: date + 'T00:00:00.000Z', total: String(total), customer_id: 1, paid: false, paid_date: null }, extra);

test('pagata solo se il server dice di sì', () => {
    assert.strictEqual(I.isPaid({ paid: true }), true);
    for (const x of [{ paid: false }, {}, { paid: 'true' }, null]) assert.strictEqual(I.isPaid(x), false);
});

test('i giorni si contano dalla data della fattura', () => {
    assert.strictEqual(I.daysOpen(inv(1, '2026-10-05', 1), TODAY), 60);
    assert.strictEqual(I.daysOpen(inv(1, TODAY, 1), TODAY), 0);
    assert.strictEqual(I.daysOpen(inv(1, '2026-12-20', 1), TODAY), 0, 'una data futura non va sotto zero');
});

test('in ritardo oltre i 30 giorni, o dopo la scadenza se c\'è; mai se pagata', () => {
    assert.strictEqual(I.isLate(inv(1, '2026-11-04', 1), TODAY), false); // 30 giorni giusti
    assert.strictEqual(I.isLate(inv(1, '2026-11-03', 1), TODAY), true);
    assert.strictEqual(I.isLate(inv(1, '2026-11-30', 1, { due_date: '2026-12-01' }), TODAY), true);
    assert.strictEqual(I.isLate(inv(1, '2026-09-01', 1, { due_date: '2026-12-31' }), TODAY), false);
    assert.strictEqual(I.isLate(inv(1, '2026-09-01', 1, { paid: true }), TODAY), false);
});

const list = [
    inv(1, '2026-10-05', 1500),
    inv(2, '2026-10-20', 3000.10, { customer_id: 2 }),
    inv(3, '2026-10-25', 800, { paid: true, paid_date: '2026-11-02' }),
    inv(4, '2026-11-20', 1000.20, { customer_id: 2 }),
    inv(5, '2025-12-02', 400, { paid: true }),
];

test('mese per mese: fatte, pagate e mancanti, dal più recente', () => {
    const months = I.byMonth(list, ctx());
    assert.deepStrictEqual(months.map(m => m.month), ['2026-11', '2026-10', '2025-12']);
    const oct = months[1];
    assert.deepStrictEqual(oct.made, eur(3, 5300.1));
    assert.deepStrictEqual(oct.paid, eur(1, 800));
    assert.deepStrictEqual(oct.open, eur(2, 4500.1));
    assert.strictEqual(oct.late, 2);
    assert.deepStrictEqual(oct.invoices.map(i => i.id), [3, 2, 1]);
});

test('chi deve pagare: una lista sola, prima chi aspetta da più tempo', () => {
    assert.deepStrictEqual(I.waiting(list).map(i => i.id), [1, 2, 4]);
});

test('totali da incassare e in ritardo', () => {
    assert.deepStrictEqual(I.totals(list, ctx()), { open: eur(3, 5500.3), late: eur(2, 4500.1) });
});

test('le somme usano la moneta base che gli si passa (come il resto di Numbers)', () => {
    const usd = [inv(1, '2026-11-01', 100, { currency: 'EUR', base_total: '108.50' })];
    assert.strictEqual(I.totals(usd, ctx('USD')).open.total, 108.5);
});

test('azienda in euro: i dollari da incassare stanno a parte', () => {
    const mixed = [inv(1, '2026-11-20', 1000), inv(2, '2026-11-21', 1000, { currency: 'USD' })];
    assert.deepStrictEqual(I.totals(mixed, ctx()).open, eur(2, 1000, [{ cur: 'USD', total: 1000 }]));
});

test('filtro della lista fatture', () => {
    assert.deepStrictEqual(I.filterByState(list, 'open').map(i => i.id), [1, 2, 4]);
    assert.deepStrictEqual(I.filterByState(list, 'paid').map(i => i.id), [3, 5]);
    assert.strictEqual(I.filterByState(list, '').length, 5);
});

test('la riga di stato: da quanto aspetta, o quando è stata pagata', () => {
    assert.strictEqual(I.waitingLabel(inv(1, TODAY, 1), TODAY), 'di oggi');
    assert.strictEqual(I.waitingLabel(inv(1, '2026-12-03', 1), TODAY), 'da 1 giorno');
    assert.strictEqual(I.waitingLabel(inv(1, '2026-10-05', 1), TODAY), 'da 60 giorni');
    assert.strictEqual(I.dayLabel('2026-11-02'), '02/11/2026');
    assert.strictEqual(I.dayLabel(null), '');
});

test('il giorno di oggi è quello italiano', () => {
    assert.strictEqual(I.todayInRome(new Date('2026-11-30T23:30:00Z')), '2026-12-01');
});

// ----- La pagina -----
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

test('la pagina ha la voce Incassi, la sezione e lo script', () => {
    assert.match(html, /showSection\('incassi', this\)/);
    assert.match(html, /<div id="incassi" class="section">/);
    assert.match(html, /<script src="incassi\.js"><\/script>/);
});

test('le scorciatoie della Dashboard non dipendono dalla posizione delle voci di menu', () => {
    assert.doesNotMatch(html, /querySelectorAll\('\.sidebar-nav-item'\)\[\d\]/);
});

test('cambiando azienda gli incassi dell\'altra spariscono subito', () => {
    const body = html.slice(html.indexOf('function clearCompanyStats'), html.indexOf('async function selectCompany'));
    assert.match(body, /clearIncassi\(\)/);
});

test('la data del pagamento resta leggibile anche nella scheda della riga', () => {
    const src = fs.readFileSync(path.join(__dirname, '..', 'row-sheet.js'), 'utf8');
    assert.match(src, /button:not\(\[data-sheet-keep\]\)/);
    assert.strictEqual(typeof RowSheet.buildModel, 'function');
});

test('in Dashboard c\'è «Da incassare», e porta agli Incassi', () => {
    const dash = html.slice(html.indexOf('<div id="dashboard"'), html.indexOf('<!-- COMPANIES -->'));
    assert.match(dash, /class="stat-card stat-card--link"[^>]*onclick="openIncassi\(\)"/);
    assert.match(dash, /id="dashOpen"/);
    assert.match(dash, /id="dashOpenNote"/);
});

test('il riassunto per la Dashboard dice quante fatture e quante in ritardo', () => {
    assert.strictEqual(I.openNote({ open: { count: 0 }, late: { count: 0 } }), 'niente in sospeso');
    assert.strictEqual(I.openNote({ open: { count: 1 }, late: { count: 0 } }), '1 fattura, tutti i mesi');
    assert.strictEqual(I.openNote({ open: { count: 3 }, late: { count: 2 } }), '3 fatture, 2 in ritardo');
});

test('Incassi è semplice: un totale solo, la lista e i mesi, senza riquadri in più', () => {
    const page = html.slice(html.indexOf('<div id="incassi"'), html.indexOf('<!-- INVOICES -->'));
    assert.match(page, /id="miniOpenTotal"/);
    assert.match(page, /id="openList"/);
    assert.match(page, /id="monthsList"/);
    assert.doesNotMatch(page, /miniLateTotal|miniOpenCount|debtorsList/);
});

test('la barra del mese: quanta parte è incassata', () => {
    const share = (made, paid) => I.paidShare({ made: eur(2, made), paid: eur(1, paid) });
    assert.strictEqual(share(12155.14, 7655.14), 63);
    assert.strictEqual(share(100, 100), 100);
    assert.strictEqual(share(0, 0), 0);
    assert.strictEqual(share(1000, 999.9), 99, 'mai 100 finché manca qualcosa');
});

test('la barra del mese con i dollari: una moneta sola si misura in quella, due si contano le fatture', () => {
    const usd = total => [{ cur: 'USD', total }];
    assert.strictEqual(I.paidShare({ made: eur(2, 0, usd(400)), paid: eur(1, 0, usd(100)) }), 25);
    assert.strictEqual(I.paidShare({ made: eur(4, 1000, usd(400)), paid: eur(3, 1000) }), 75);
    assert.strictEqual(I.paidShare({ made: eur(2, 1000, usd(400)), paid: eur(2, 1000, usd(400)) }), 100);
});

test('l\'etichetta di stato: pagata, da pagare, in ritardo', () => {
    assert.deepStrictEqual(I.stateTag(inv(1, '2026-10-05', 1, { paid: true }), TODAY), { label: 'Pagata', tone: 'ok' });
    assert.deepStrictEqual(I.stateTag(inv(1, '2026-12-01', 1), TODAY), { label: 'Da pagare', tone: 'wait' });
    assert.deepStrictEqual(I.stateTag(inv(1, '2026-10-05', 1), TODAY), { label: 'In ritardo', tone: 'late' });
});
