// Numbers — contatori delle pagine Clienti e Scadenze.
// Funzioni pure: niente DOM, niente rete. Con una lista vuota tornano zeri, mai l'azienda di prima.
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory(require('./money.js'));
    else root.CompanyStats = factory(root.Money);
})(typeof self !== 'undefined' ? self : this, function (Money) {

    // revenueById: { idCliente: Money.totals } del periodo. Il fatturato medio è sul totale dei clienti dell'azienda.
    // best: il miglior cliente di ogni moneta, [{ cur, name }]; di solito è uno solo.
    function customerStats(customers, revenueById, base) {
        const list = Array.isArray(customers) ? customers : [];
        const revenues = Object.entries(revenueById || {}).map(([id, t]) => ({ id, amounts: Money.amountsOf(t) }));
        const sum = Money.totals(revenues.flatMap(r => r.amounts), base);
        const each = a => ({ cur: a.cur, value: list.length > 0 ? a.value / list.length : 0 });
        const best = [base, ...sum.others.map(o => o.cur)].map(cur => {
            const of = r => (r.amounts.find(a => a.cur === cur) || { value: 0 }).value;
            const top = revenues.filter(r => of(r) > 0).sort((a, b) => of(b) - of(a))[0];
            const customer = top ? list.find(c => c.id == top.id) : null;
            return customer ? { cur, name: customer.name } : null;
        }).filter(Boolean);
        return { count: list.length, avg: Money.totals(Money.amountsOf(sum).map(each), base), best };
    }

    // toISO: normalizza le date (NotesLogic.toISODate); todayISO: 'YYYY-MM-DD'.
    function reminderStats(reminders, todayISO, toISO) {
        const list = Array.isArray(reminders) ? reminders : [];
        const dateOf = r => toISO(r.due_date || r.date);
        const pending = list.filter(r => !r.completed);
        const upcoming = pending.map(dateOf).filter(d => d && d >= todayISO).sort();
        return {
            pending: pending.length,
            done: list.length - pending.length,
            nextDate: upcoming[0] || null
        };
    }

    return { customerStats, reminderStats };
});
