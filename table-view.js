// Numbers — ordinare le liste: come si confrontano due celle, colonna per colonna.
// Il tipo lo dice la colonna, non il testo: «Zoom 1 licenza» e «Adobe 5 licenze» sono nomi, non 1 e 5.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.TableView = api;
})(typeof self !== 'undefined' ? self : this, function () {

    // «€1.234,56» → 1234.56. NaN se non c'è una cifra.
    function parseNumber(t) {
        if (!/[0-9]/.test(t)) return NaN;
        const s = String(t).replace(/[^0-9.,-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
        return parseFloat(s);
    }

    // «28/12/2025» → millisecondi. NaN se non è una data.
    function parseDate(t) {
        const m = String(t).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
        return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : NaN;
    }

    // kind: 'num' | 'date' | 'text'. Chi non ha la cifra o la data sta prima.
    function compare(kind, a, b) {
        if (kind === 'text') return a.localeCompare(b, 'it', { numeric: true });
        const parse = kind === 'date' ? parseDate : parseNumber;
        const na = parse(a), nb = parse(b);
        if (isNaN(na) || isNaN(nb)) return isNaN(nb) - isNaN(na);
        return na - nb;
    }

    return { parseNumber, parseDate, compare };
});
