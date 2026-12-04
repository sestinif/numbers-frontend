// Numbers — incassi: quali fatture sono pagate, quali no, da quanto e di che mese.
// Solo funzioni pure sulle fatture dell'azienda aperta: niente stato, così non si porta dietro nulla dell'altra.
// La pagina la disegna index.html. I totali usano `toBase` (la moneta base, come nel resto di Numbers).
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.Incassi = api;
})(typeof self !== 'undefined' ? self : this, function () {

    const LATE_AFTER_DAYS = 30; // senza una scadenza scritta, oltre questi giorni dalla data è in ritardo

    const isPaid = inv => !!inv && inv.paid === true;
    const dayOf = value => String(value || '').slice(0, 10);
    const dateOf = inv => dayOf(inv && (inv.invoice_date || inv.date));

    function daysBetween(from, to) {
        const a = Date.parse(from + 'T00:00:00Z'), b = Date.parse(to + 'T00:00:00Z');
        return isNaN(a) || isNaN(b) ? 0 : Math.round((b - a) / 86400000);
    }

    function daysOpen(inv, today) {
        return Math.max(0, daysBetween(dateOf(inv), today));
    }

    function isLate(inv, today) {
        if (isPaid(inv)) return false;
        const due = dayOf(inv.due_date);
        return due ? today > due : daysOpen(inv, today) > LATE_AFTER_DAYS;
    }

    // Somma in centesimi, così 0,10 + 0,20 fa 0,30.
    function sum(list, toBase) {
        return { count: list.length, total: list.reduce((c, i) => c + Math.round(toBase(i) * 100), 0) / 100 };
    }

    const newestFirst = (a, b) => dateOf(b).localeCompare(dateOf(a)) || b.id - a.id;
    const oldestFirst = (a, b) => newestFirst(b, a);

    function totals(list, { today, toBase }) {
        return { open: sum(list.filter(i => !isPaid(i)), toBase), late: sum(list.filter(i => isLate(i, today)), toBase) };
    }

    // Un blocco per mese della fattura, dal più recente: fatte, pagate, mancanti.
    function byMonth(list, { today, toBase }) {
        const months = new Map();
        for (const i of list) {
            const key = dateOf(i).slice(0, 7);
            if (!key) continue;
            if (!months.has(key)) months.set(key, []);
            months.get(key).push(i);
        }
        return Array.from(months.keys()).sort().reverse().map(month => {
            const all = months.get(month).slice().sort(newestFirst);
            return {
                month, invoices: all,
                made: sum(all, toBase),
                paid: sum(all.filter(isPaid), toBase),
                open: sum(all.filter(i => !isPaid(i)), toBase),
                late: all.filter(i => isLate(i, today)).length
            };
        });
    }

    // Chi deve ancora pagare: le fatture aperte, prima quella che aspetta da più tempo.
    function waiting(list) {
        return list.filter(i => !isPaid(i)).sort(oldestFirst);
    }

    function filterByState(list, state) {
        if (state === 'open') return list.filter(i => !isPaid(i));
        if (state === 'paid') return list.filter(isPaid);
        return list.slice();
    }

    function waitingLabel(inv, today) {
        const n = daysOpen(inv, today);
        return n === 0 ? 'di oggi' : n === 1 ? 'da 1 giorno' : `da ${n} giorni`;
    }

    // L'etichetta nel riquadro: il testo e il colore (ok verde, wait ambra, late rosso).
    function stateTag(inv, today) {
        if (isPaid(inv)) return { label: 'Pagata', tone: 'ok' };
        return isLate(inv, today) ? { label: 'In ritardo', tone: 'late' } : { label: 'Da pagare', tone: 'wait' };
    }

    // Quanta parte di un mese è già incassata, in percento. Mai 100 finché manca anche un centesimo.
    function paidShare(m) {
        if (!(m.made.total > 0)) return 0;
        const share = Math.round(m.paid.total / m.made.total * 100);
        return m.paid.total < m.made.total ? Math.min(share, 99) : 100;
    }

    // La riga sotto «Da incassare» in Dashboard.
    function openNote(t) {
        const n = t.open.count;
        if (!n) return 'niente in sospeso';
        return `${n} ${n === 1 ? 'fattura' : 'fatture'}, ${t.late.count ? t.late.count + ' in ritardo' : 'tutti i mesi'}`;
    }

    // 'YYYY-MM-DD' → 'GG/MM/AAAA', senza passare dai fusi orari.
    function dayLabel(value) {
        const [y, m, d] = dayOf(value).split('-');
        return d ? `${d}/${m}/${y}` : '';
    }

    function todayInRome(now) {
        return (now || new Date()).toLocaleDateString('sv-SE', { timeZone: 'Europe/Rome' });
    }

    return { LATE_AFTER_DAYS, isPaid, dateOf, daysOpen, isLate, totals, byMonth, waiting, filterByState, waitingLabel, stateTag, paidShare, openNote, dayLabel, todayInRome };
});
