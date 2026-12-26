const test = require('node:test');
const assert = require('node:assert');
const Month = require('../month.js');

let id = 0;
const mv = (day, direction, amount, o = {}) => ({
    id: ++id, day, occurred_at: o.at || `${day}T10:00:00Z`, direction, amount, currency: 'USD', fee: 0, kind: 'bonifico',
    counterparty: '', reference: '', running_balance: null, effective: { key: o.key || null, source: o.key ? 'manual' : null }, ...o
});
// Scrive i saldi come li scrive Wise, partendo da un saldo iniziale.
const withBalance = (list, opening) => { let b = opening * 100; list.forEach(m => { b += (m.direction === 'in' ? 1 : -1) * Math.round(m.amount * 100); m.running_balance = b / 100; }); return list; };
const month = '2027-01';
const usd = (movements, rules) => Month.build({ movements, rules, month, today: '2027-01-20' }).views.USD;

const january = () => withBalance([
    mv('2027-01-03', 'in', 5000, { key: 'client_income', counterparty: 'Cliente' }),
    mv('2027-01-05', 'out', 30.2, { kind: 'carta', counterparty: 'RENDER.COM', fee: 0.2 }),
    mv('2027-01-06', 'out', 109, { kind: 'carta', counterparty: 'Claude.ai Subscription' }),
    mv('2027-01-07', 'out', 1500, { key: 'owner_distribution', counterparty: 'Federico Sestini', account_label: 'Revolut Personale' }),
    mv('2027-01-08', 'out', 1000, { key: 'owner_distribution', counterparty: 'Federico Sestini', account_label: 'Bunq' }),
    mv('2027-01-09', 'out', 500, { key: 'internal_transfer', counterparty: 'Oakstone Thirteen LLC', account_label: 'Mercury' }),
    mv('2027-01-10', 'out', 1.1, { kind: 'commissione' }),
    mv('2027-01-11', 'in', 200, { key: 'owner_contribution', counterparty: 'Federico Sestini' })
], 1000);
const rules = [
    { id: 1, name: 'Render', amount: 30, cost_type: 'variable', day_of_month: 14, frequency: 'monthly', start_period: '2027-01' },
    { id: 2, name: 'Claude', amount: 109, cost_type: 'fixed', day_of_month: 30, frequency: 'monthly', start_period: '2027-01' },
    { id: 3, name: 'Google Storage', amount: 2.99, cost_type: 'fixed', day_of_month: 14, frequency: 'monthly', start_period: '2027-01' }
];

test('il conto del mese: utile, compensi e quanto resta', () => {
    const v = usd(january(), rules);
    assert.deepStrictEqual([v.income, v.fixed, v.variable, v.fees], [5000, 109, 30, 1.3]);
    assert.strictEqual(v.profit, 4859.7);
    assert.strictEqual(v.payouts, 2500);
    assert.strictEqual(v.left, 2359.7);
    assert.deepStrictEqual(v.accounts.map(a => [a.key, a.amount]), [['revolut', 1500], ['bunq', 1000]]);
});

test('Mercury è un giroconto: non è né costo né compenso', () => {
    assert.strictEqual(usd(january(), rules).reserve, 500);
});

test('il conto chiude sempre col saldo: ogni movimento sta in una voce sola', () => {
    const list = january().concat(mv('2027-01-12', 'out', 77.77, { counterparty: 'Boh' }), mv('2027-01-13', 'out', 10, { kind: 'conversione' }), mv('2027-01-14', 'in', 40, { key: 'loan_from_owner' }));
    const v = usd(withBalance(list, 1000), rules);
    const cents = n => Math.round(n * 100);
    const end = cents(v.check.opening) + cents(v.left) - cents(v.reserve) + cents(v.ownerIn) + cents(v.loans) + cents(v.conversions) + cents(v.unknownNet);
    assert.strictEqual(end, cents(v.check.closing));
    assert.strictEqual(v.check.diff, 0);
    assert.strictEqual(v.unknown.length, 1);
});

test('la ricorrente è una previsione: conta solo l\'addebito, e quella non arrivata resta attesa', () => {
    const v = usd(january(), rules);
    assert.strictEqual(v.variableRows[0].name, 'Render');
    assert.strictEqual(v.variableRows[0].amount, 30);
    assert.deepStrictEqual(v.missing.map(x => [x.name, x.late]), [['Google Storage', true]]);
});

test('due ricorrenti dello stesso fornitore si distinguono dalla cifra', () => {
    const two = [{ id: 1, name: 'Google Storage', amount: 2.99, cost_type: 'fixed' }, { id: 2, name: 'Google Business', amount: 7.02, cost_type: 'fixed' }];
    const v = usd([mv('2027-01-14', 'out', 7.1, { kind: 'carta', counterparty: 'GOOGLE *SVCS' }), mv('2027-01-14', 'out', 2.99, { kind: 'carta', counterparty: 'GOOGLE *ONE' })], two);
    assert.deepStrictEqual(v.fixedRows.map(r => [r.name, r.amount]), [['Google Business', 7.1], ['Google Storage', 2.99]]);
    assert.strictEqual(v.missing.length, 0);
});

test('un secondo addebito dello stesso fornitore non sparisce: va nei variabili', () => {
    const v = usd([mv('2027-01-02', 'out', 109, { kind: 'carta', counterparty: 'Claude' }), mv('2027-01-20', 'out', 50, { kind: 'carta', counterparty: 'Claude' })], rules);
    assert.deepStrictEqual([v.fixed, v.variable], [109, 50]);
});

test('un movimento che manca si trova: quanto e tra quali giorni', () => {
    const list = january();
    list.splice(2, 1);
    const { check } = usd(list, rules);
    assert.strictEqual(check.diff, -109);
    assert.deepStrictEqual(check.gaps, [{ from: '2027-01-05', to: '2027-01-07', amount: -109 }]);
});

test('bonifico e commissione allo stesso orario: l\'ordine lo decide il saldo', () => {
    const at = '2027-01-05T10:00:00Z';
    const fee = mv('2027-01-05', 'out', 1, { at, kind: 'commissione', running_balance: 899 });
    const transfer = mv('2027-01-05', 'out', 100, { at, key: 'expense', running_balance: 900 });
    const c = Month.reconcile([fee, transfer]);
    assert.deepStrictEqual([c.opening, c.closing, c.gaps.length], [1000, 899, 0]);
});

test('euro e dollari fanno conto a sé', () => {
    const r = Month.build({ movements: [mv('2027-01-02', 'in', 100, { key: 'client_income' }), mv('2027-01-03', 'in', 300, { key: 'client_income', currency: 'EUR' }), mv('2027-01-04', 'out', 20, { kind: 'carta', currency: 'EUR', counterparty: 'X' })], month });
    assert.deepStrictEqual(r.currencies, ['EUR', 'USD']);
    assert.deepStrictEqual([r.views.EUR.profit, r.views.USD.profit], [280, 100]);
});

test('il tipo scelto a mano vince; un compenso verso un conto fuori mappa si vede', () => {
    assert.strictEqual(Month.bucketOf(mv('2027-01-02', 'out', 9, { kind: 'carta', key: 'owner_distribution', counterparty: 'Intesa' })).to, 'other');
    assert.strictEqual(Month.bucketOf(mv('2027-01-02', 'out', 9, { key: 'expense', account_label: 'Mercury' })).type, 'cost');
    assert.strictEqual(Month.bucketOf(mv('2027-01-02', 'out', 9, { counterparty: 'Mario', reference: 'cena bunq' })).type, 'unknown');
    assert.strictEqual(Month.bucketOf(mv('2027-01-02', 'out', 9, { counterparty: 'Anna', account_label: 'Assistente – Revolut' })).type, 'unknown', 'il nome Revolut da solo non fa un compenso');
});

test('un rimborso sulla carta abbassa il costo', () => {
    assert.strictEqual(usd([mv('2027-01-02', 'out', 50, { kind: 'carta', counterparty: 'Figma' }), mv('2027-01-05', 'in', 20, { kind: 'carta', counterparty: 'Figma' })], []).variable, 30);
});

test('una ricorrente annuale si aspetta solo nel suo mese, una fermata mai', () => {
    const yearly = { frequency: 'yearly', start_period: '2026-01' };
    assert.strictEqual(Month.ruleDue(yearly, '2027-01'), true);
    assert.strictEqual(Month.ruleDue(yearly, '2027-02'), false);
    assert.strictEqual(Month.ruleDue({ start_period: '2026-10', end_period: '2026-12' }, '2027-01'), false);
});

test('mese vuoto: tutto a zero, niente errori', () => {
    const v = usd([], []);
    assert.deepStrictEqual([v.profit, v.left, v.check.known], [0, 0, false]);
});

test('i nomi scritti dalla carta diventano leggibili, gli altri non si toccano', () => {
    assert.deepStrictEqual(['OPENAI *API', 'APIFY.COM', 'PAYPAL *FIGMA', 'Studio Eridano', ''].map(Month.niceName), ['Openai', 'Apify', 'Figma', 'Studio Eridano', '']);
});
