// Numbers — incassi: quali fatture sono pagate, quali no, da quanto e di che mese.
// Solo funzioni pure sulle fatture dell'azienda aperta: niente stato, così non si porta dietro nulla dell'altra.
// La pagina la disegna index.html. I totali tengono separate le monete (money.js): `amountOf` dice quanto vale una
// fattura e in che moneta, `base` è quella dell'azienda.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./money.js'));
    else root.Incassi = factory(root.Money);
})(typeof self !== 'undefined' ? self : this, function (Money) {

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

    function sum(list, { amountOf, base }) {
        return Object.assign({ count: list.length }, Money.totals(list.map(amountOf), base));
    }

    const newestFirst = (a, b) => dateOf(b).localeCompare(dateOf(a)) || b.id - a.id;
    const oldestFirst = (a, b) => newestFirst(b, a);

    function totals(list, ctx) {
        return { open: sum(list.filter(i => !isPaid(i)), ctx), late: sum(list.filter(i => isLate(i, ctx.today)), ctx) };
    }

    // Un blocco per mese della fattura, dal più recente: fatte, pagate, mancanti.
    function byMonth(list, ctx) {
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
                made: sum(all, ctx),
                paid: sum(all.filter(isPaid), ctx),
                open: sum(all.filter(i => !isPaid(i)), ctx),
                late: all.filter(i => isLate(i, ctx.today)).length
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
    // Con più monete nello stesso mese le cifre non si confrontano: si contano le fatture pagate.
    function paidShare(m) {
        const made = Money.amountsOf(m.made).filter(a => a.value > 0);
        if (!made.length) return 0;
        const paidIn = cur => (Money.amountsOf(m.paid).find(a => a.cur === cur) || { value: 0 }).value;
        const [done, all] = made.length === 1 ? [paidIn(made[0].cur), made[0].value] : [m.paid.count, m.made.count];
        return done < all ? Math.min(Math.round(done / all * 100), 99) : 100;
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
