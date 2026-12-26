// Numbers — pagina «Mese»: il conto della LLC letto dai movimenti veri di Wise.
// Regola di Federico (26/12/2026): dal 1° gennaio 2027 tutto il business passa da Wise. Quindi quello che
// passa da Wise è dell'azienda, e il conto del mese deve chiudere col saldo di Wise.
//   incassato − costi fissi − costi variabili − commissioni = utile
//   utile − compensi (Revolut, Bunq) = quanto resta nella LLC
// Ogni moneta fa conto a sé: euro e dollari non si sommano e non si convertono mai.
// Una spesa ricorrente è una previsione: conta solo l'addebito vero, che le si aggancia. Così non c'è mai doppia.
// Funzioni pure: niente stato globale, niente DOM.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.Month = api;
})(typeof self !== 'undefined' ? self : this, function () {

    // I conti di Federico: dove vanno i soldi che escono dalla LLC e che non sono costi.
    const PAYOUTS = [
        { key: 'revolut', name: 'Revolut', use: 'Spese a Malta' },
        { key: 'bunq', name: 'Bunq', use: 'Investimenti e risparmio' },
        { key: 'other', name: 'Altro conto tuo', use: 'Fuori dalla mappa: controlla' }
    ];
    // Parole che non bastano a riconoscere un fornitore.
    const GENERIC = new Set(['abbonamento', 'conto', 'corrente', 'dominio', 'piano', 'team', 'pro', 'llc', 'inc', 'ltd', 'srl', 'the', 'com', 'www', 'spesa', 'servizio']);

    const cents = n => Math.round((Number(n) || 0) * 100);
    const money = c => c / 100;
    const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const words = s => norm(s).split(' ').filter(w => w.length >= 3 && !GENERIC.has(w));
    // Il nome che la carta scrive su Wise («OPENAI *API», «APIFY.COM») in forma leggibile. Un nome già scritto bene resta com'è.
    function niceName(raw) {
        const name = String(raw || '').trim();
        if (!name || name !== name.toUpperCase()) return name;
        const parts = name.split('*').map(x => x.trim()).filter(Boolean);
        // Con chi incassa per conto d'altri («PAYPAL *FIGMA») il fornitore è quello dopo l'asterisco.
        const pick = (/^(paypal|sp|sq|stripe|sumup|zettle)$/i.test(parts[0]) && parts[1]) || parts[0] || name;
        return pick.replace(/\.(com|io|ai|net|org|co|app|dev)\b/gi, '').toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase());
    }
    const effect = m => (m.direction === 'in' ? 1 : -1) * cents(m.amount);
    const textOf = m => norm([m.account_label, m.counterparty, m.reference].filter(Boolean).join(' '));
    // Per i miei conti vale il nome dato al beneficiario; la causale no («cena con revolut» non è un bonifico a Revolut).
    const accountOf = m => ' ' + norm(m.account_label || m.counterparty) + ' ';

    // Che cos'è un movimento. Prima quello scelto a mano, poi quello che si capisce da solo, altrimenti «da classificare».
    function bucketOf(m) {
        const key = m.effective && m.effective.key;
        const manual = !!key && (!m.effective.source || m.effective.source === 'manual');
        const account = accountOf(m);
        const mine = PAYOUTS.find(p => account.includes(' ' + p.key + ' '));
        if (key === 'internal_transfer' || (!manual && m.kind === 'bonifico' && account.includes(' mercury '))) return { type: 'reserve' };
        if (key === 'owner_distribution') return { type: 'payout', to: mine ? mine.key : 'other' };
        if (key === 'owner_contribution') return { type: 'ownerIn' };
        if (key === 'loan_from_owner' || key === 'loan_repayment') return { type: 'loan' };
        if (key === 'client_income') return { type: 'income' };
        if (key === 'expense') return { type: 'cost' };
        if (key === 'wise_fee' || (!key && m.kind === 'commissione')) return { type: 'fee' };
        if (key === 'own_conversion' || (!key && m.kind === 'conversione')) return { type: 'conversion' };
        if (!key && m.direction === 'out' && m.kind === 'bonifico' && mine) return { type: 'payout', to: mine.key };
        // La carta di Wise paga solo cose dell'azienda; un riaccredito sulla carta abbassa il costo.
        if (!key && m.kind === 'carta') return { type: 'cost' };
        return { type: 'unknown' };
    }

    function ruleDue(rule, month) {
        if (rule.start_period && month < rule.start_period) return false;
        if (rule.end_period && month > rule.end_period) return false;
        return rule.frequency !== 'yearly' || !rule.start_period || rule.start_period.slice(5) === month.slice(5);
    }

    // Aggancia gli addebiti alle ricorrenti del loro mese. Due regole dello stesso fornitore (Google Storage e
    // Google Business) si distinguono dalla cifra: si parte dalla coppia più vicina. Una regola prende un addebito al mese.
    function matchRules(costs, rules) {
        const pairs = [];
        costs.forEach(m => {
            if (m.direction !== 'out') return;
            const month = m.day.slice(0, 7), text = ' ' + textOf(m) + ' ';
            rules.forEach(r => {
                const w = words(r.name);
                if (!w.length || !ruleDue(r, month) || !text.includes(' ' + w[0] + ' ')) return;
                const others = w.slice(1).filter(x => text.includes(' ' + x + ' ')).length;
                pairs.push({ m, r, slot: r.id + '|' + month, others, far: Math.abs(cents(m.amount) - cents(r.amount)) });
            });
        });
        pairs.sort((a, b) => b.others - a.others || a.far - b.far);
        const byMove = new Map(), taken = new Set();
        pairs.forEach(p => {
            if (byMove.has(p.m) || taken.has(p.slot)) return;
            byMove.set(p.m, p.r); taken.add(p.slot);
        });
        return { byMove, taken };
    }

    // I movimenti di una moneta nell'ordine vero. A parità di orario (bonifico e commissione) decide il saldo.
    function chain(list) {
        const left = list.slice().sort((a, b) => String(a.occurred_at || a.day).localeCompare(String(b.occurred_at || b.day)) || a.id - b.id);
        const out = [];
        let balance = null;
        while (left.length) {
            const when = left[0].occurred_at || left[0].day;
            const group = left.filter(m => (m.occurred_at || m.day) === when);
            const ends = new Set(group.filter(m => m.running_balance != null).map(m => cents(m.running_balance)));
            const starts = m => m.running_balance == null ? null : cents(m.running_balance) - effect(m);
            const next = group.find(m => balance != null && starts(m) === balance)
                || group.find(m => starts(m) != null && !ends.has(starts(m))) || group[0];
            left.splice(left.indexOf(next), 1);
            out.push(next);
            if (next.running_balance != null) balance = cents(next.running_balance);
            else if (balance != null) balance += effect(next);
        }
        return out;
    }

    // Il controllo col saldo: da dove si parte, dove si arriva, e tra quali due giorni il saldo salta.
    function reconcile(list) {
        const rows = chain(list);
        const first = rows.findIndex(m => m.running_balance != null);
        if (first < 0) return { known: false };
        const before = rows.slice(0, first + 1).reduce((s, m) => s + effect(m), 0);
        const opening = cents(rows[first].running_balance) - before;
        let balance = opening, prev = null;
        const gaps = [];
        rows.forEach(m => {
            balance += effect(m);
            if (m.running_balance != null && cents(m.running_balance) !== balance) {
                gaps.push({ from: prev ? prev.day : m.day, to: m.day, amount: money(cents(m.running_balance) - balance) });
                balance = cents(m.running_balance);
            }
            prev = m;
        });
        const total = rows.reduce((s, m) => s + effect(m), 0);
        const inn = rows.reduce((s, m) => s + Math.max(effect(m), 0), 0);
        return {
            known: true, opening: money(opening), in: money(inn), out: money(inn - total),
            computed: money(opening + total), closing: money(balance), diff: money(balance - opening - total), gaps
        };
    }

    // Le righe dei costi: un fornitore, una riga. Se c'è la ricorrente, il nome è il suo e si vede la cifra prevista.
    function costRows(items) {
        const map = new Map();
        items.forEach(({ m, rule, net }) => {
            const key = rule ? 'r' + rule.id : 'v' + (norm(m.counterparty) || norm(m.reference) || m.id);
            const row = map.get(key) || { key, name: rule ? rule.name : (niceName(m.counterparty) || m.reference || 'Senza nome'), rule: rule || null, c: 0, count: 0, day: m.day, ids: [] };
            row.c += net; row.count++; row.ids.push(m.id);
            if (m.day > row.day) row.day = m.day;
            map.set(key, row);
        });
        return [...map.values()].sort((a, b) => b.c - a.c).map(({ c, ...r }) => ({ ...r, amount: money(c) }));
    }

    // movements: righe di /wise-ledger/movements già del periodo. rules: le ricorrenti dell'azienda.
    // month: 'AAAA-MM' se si guarda un mese solo (serve per dire quali ricorrenti mancano), altrimenti null.
    function build({ movements, rules = [], base = 'USD', month = null, today = '' }) {
        const kinds = new Map(movements.map(m => [m, bucketOf(m)]));
        const { byMove, taken } = matchRules(movements.filter(m => kinds.get(m).type === 'cost'), rules);
        const missing = month ? rules.filter(r => ruleDue(r, month) && !taken.has(r.id + '|' + month)) : [];
        const curOf = r => r.currency || base;

        const seen = [...new Set(movements.map(m => m.currency))];
        if (!seen.length) seen.push(base);
        const weight = cur => movements.filter(m => m.currency === cur).length;
        const currencies = seen.sort((a, b) => weight(b) - weight(a) || (a === base ? -1 : b === base ? 1 : a.localeCompare(b)));

        const views = {};
        currencies.forEach((cur, i) => {
            const list = movements.filter(m => m.currency === cur);
            const t = { income: 0, fixed: 0, variable: 0, fees: 0, payouts: 0, reserve: 0, ownerIn: 0, loans: 0, conversions: 0, unknown: 0 };
            const fixed = [], variable = [], unknown = [];
            const paid = Object.fromEntries(PAYOUTS.map(p => [p.key, { c: 0, count: 0 }]));
            list.forEach(m => {
                const k = kinds.get(m), e = effect(m);
                // La commissione sta dentro la cifra del movimento: si toglie di lì e va tra le commissioni.
                const fee = k.type === 'fee' || k.type === 'unknown' ? 0 : Math.min(cents(m.fee), Math.abs(e));
                const net = e + fee;
                t.fees += fee;
                if (k.type === 'income') t.income += net;
                else if (k.type === 'cost') {
                    const rule = byMove.get(m) || null;
                    const side = rule && rule.cost_type !== 'variable' ? 'fixed' : 'variable';
                    t[side] -= net;
                    (side === 'fixed' ? fixed : variable).push({ m, rule, net: -net });
                } else if (k.type === 'fee') t.fees -= e;
                else if (k.type === 'payout') { t.payouts -= net; paid[k.to].c -= net; paid[k.to].count++; }
                else if (k.type === 'reserve') t.reserve -= net;
                else if (k.type === 'ownerIn') t.ownerIn += net;
                else if (k.type === 'loan') t.loans += net;
                else if (k.type === 'conversion') t.conversions += net;
                else { t.unknown += e; unknown.push(m); }
            });
            const profit = t.income - t.fixed - t.variable - t.fees;
            views[cur] = {
                currency: cur, count: list.length,
                income: money(t.income), fixed: money(t.fixed), variable: money(t.variable), fees: money(t.fees),
                costs: money(t.fixed + t.variable + t.fees), profit: money(profit),
                payouts: money(t.payouts), left: money(profit - t.payouts), reserve: money(t.reserve),
                ownerIn: money(t.ownerIn), loans: money(t.loans), conversions: money(t.conversions),
                accounts: PAYOUTS.map(p => ({ ...p, amount: money(paid[p.key].c), count: paid[p.key].count })).filter(p => p.key !== 'other' || p.count),
                fixedRows: costRows(fixed), variableRows: costRows(variable),
                missing: missing.filter(r => curOf(r) === cur || (i === 0 && !currencies.includes(curOf(r))))
                    .map(r => {
                        const day = month + '-' + String(r.day_of_month || 1).padStart(2, '0');
                        return { rule: r, name: r.name, amount: Number(r.amount) || 0, currency: curOf(r), fixed: r.cost_type !== 'variable', day, late: !!today && day < today };
                    }).sort((a, b) => a.day.localeCompare(b.day)),
                unknown, unknownNet: money(t.unknown),
                check: reconcile(list)
            };
        });
        return { currencies, views };
    }

    return { build, bucketOf, matchRules, reconcile, chain, ruleDue, niceName, PAYOUTS };
});
