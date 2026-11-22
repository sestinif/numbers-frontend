// Numbers — contatori delle pagine Clienti e Scadenze.
// Funzioni pure: niente DOM, niente rete. Con una lista vuota tornano zeri, mai l'azienda di prima.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.CompanyStats = api;
})(typeof self !== 'undefined' ? self : this, function () {

    // revenueById: { idCliente: fatturato } del periodo. Il fatturato medio è sul totale dei clienti dell'azienda.
    function customerStats(customers, revenueById) {
        const list = Array.isArray(customers) ? customers : [];
        const revenues = revenueById || {};
        const total = Object.values(revenues).reduce((s, v) => s + v, 0);
        const best = Object.entries(revenues).sort((a, b) => b[1] - a[1])[0];
        const bestCustomer = best ? list.find(c => c.id == best[0]) : null;
        return {
            count: list.length,
            avg: list.length > 0 ? total / list.length : 0,
            bestName: bestCustomer ? bestCustomer.name : null
        };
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
