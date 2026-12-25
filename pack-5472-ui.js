// Numbers — pagina «Form 5472»: come si raccontano i dati del pacchetto e come diventano un file CSV.
// Funzioni pure: niente stato globale, niente DOM.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.Pack5472Ui = api;
})(typeof self !== 'undefined' ? self : this, function () {

    function dayIt(iso) {
        const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
        return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
    }

    function numberIt(n, digits) {
        return Number(n).toLocaleString('it-IT', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    }

    // Il valore di una cella di tabella, scritto come si legge a schermo.
    function cellText(value, kind) {
        if (value == null || value === '') return '';
        if (kind === 'date') return dayIt(value);
        if (kind === 'money') return numberIt(value, 2);
        if (kind === 'rate') return Number(value).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 6 });
        if (kind === 'int') return String(value);
        return String(value);
    }

    // Il testo di un controllo, con la gravità in parole (serve alla stampa in bianco e nero).
    function levelLabel(level) {
        return level === 'error' ? 'Da sistemare' : level === 'warning' ? 'Da controllare' : 'OK';
    }

    function summaryText(pack) {
        const r = pack.readiness || {};
        if (r.ready && !r.warnings) return 'Tutto pronto: i dati sono completi.';
        if (r.ready) return `Pronto, ma ${r.warnings} ${r.warnings === 1 ? 'cosa da controllare' : 'cose da controllare'}.`;
        return `Non ancora pronto: ${r.errors} ${r.errors === 1 ? 'cosa da sistemare' : 'cose da sistemare'}${r.warnings ? `, ${r.warnings} da controllare` : ''}.`;
    }

    // Una cella CSV tra virgolette se serve. I testi che cominciano come una formula (= + - @) si
    // proteggono con un apice, così Excel non li esegue; i numeri veri (anche scritti, «-5.00») e un «-» da solo restano com'è.
    function csvCell(v) {
        if (v == null) return '';
        let s = String(v);
        if (/^[=+\-@\t\r][^]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s;
        return /[",\n\r;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }

    function csvLine(cells) { return cells.map(csvCell).join(','); }

    // Il pacchetto come CSV, sezioni nell'ordine della pagina. Importi con il punto, date come a schermo (gg/mm/aaaa),
    // tranne i campi dei moduli IRS che restano MM/DD/YYYY come vanno ricopiati.
    function toCsv(pack) {
        const lines = [];
        lines.push(csvLine([`Pacchetto Form 5472 / 1120 pro forma — ${pack.company.name}`]));
        lines.push(csvLine(['Anno fiscale', pack.fiscal_year, 'Dal', dayIt(pack.period.start), 'Al', dayIt(pack.period.end), 'Moneta', pack.base_currency]));
        lines.push(csvLine(['Stato', summaryText(pack)]));
        lines.push('');
        lines.push(csvLine(['CONTROLLI DI COMPLETEZZA']));
        lines.push(csvLine(['Controllo', 'Esito', 'Dettaglio']));
        for (const c of pack.checks) lines.push(csvLine([c.label, levelLabel(c.level), c.detail || '']));
        for (const part of pack.parts) {
            lines.push('');
            lines.push(csvLine([part.title.toUpperCase()]));
            if (part.intro) lines.push(csvLine([part.intro]));
            if (part.fields.length) {
                lines.push(csvLine(['Campo', 'Valore', 'Nota']));
                for (const f of part.fields) {
                    const note = f.value == null ? (f.manual ? 'DA COMPILARE A MANO. ' : f.optional ? 'Facoltativo. ' : 'MANCANTE. ') + (f.hint || '') : (f.hint || '');
                    lines.push(csvLine([f.label, f.value == null ? '' : f.value, note.trim()]));
                }
            }
            for (const t of part.tables) {
                lines.push('');
                lines.push(csvLine([t.title]));
                lines.push(csvLine(t.columns.map(c => c.label)));
                for (const r of t.rows) {
                    lines.push(csvLine(t.columns.map(c => {
                        const v = r[c.key];
                        if (v == null) return '';
                        if (c.kind === 'date') return dayIt(v);
                        return v;
                    })));
                }
                if (t.total != null) lines.push(csvLine(['Totale', ...t.columns.slice(1, -1).map(() => ''), t.total]));
            }
        }
        // BOM davanti: Excel apre l'UTF-8 senza storpiare gli accenti.
        return '﻿' + lines.join('\r\n') + '\r\n';
    }

    function csvFileName(pack) {
        const slug = String(pack.company.name || 'azienda').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        return `pacchetto-5472-${slug || 'azienda'}-${pack.fiscal_year}.csv`;
    }

    return { dayIt, cellText, levelLabel, summaryText, csvCell, csvLine, toCsv, csvFileName };
});
