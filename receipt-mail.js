// Numbers — email con le ricevute dei rimborsi (19/12/2026).
// Solo funzioni pure: niente DOM, niente rete. Il resto (scaricare i file, mandare) sta in index.html.
//
// Due casi, una sola regola sugli allegati:
//   1. «Invia» sul rimborso: parte la mail con le ricevute di quel rimborso.
//   2. «Invia per email» sulla fattura: PDF della fattura + le ricevute dei rimborsi messi in quella fattura.
// Il tetto è 8 MB in tutto (lo stesso di tutta la Posta). Un rimborso senza ricevuta non blocca: si segnala.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.ReceiptMail = api;
})(typeof self !== 'undefined' ? self : this, function () {

    const MAX_BYTES = 8 * 1024 * 1024;

    function hasReceipt(note) { return Number(note && note.receipts_count) > 0; }

    // I rimborsi messi in questa fattura (la nota punta alla fattura con invoice_id).
    function notesOfInvoice(notes, invoiceId) {
        return (notes || []).filter(n => n && n.invoice_id != null && String(n.invoice_id) === String(invoiceId));
    }

    function withoutReceipts(notes) { return (notes || []).filter(n => !hasReceipt(n)); }

    function formatMB(bytes) {
        const mb = Number(bytes || 0) / (1024 * 1024);
        return mb.toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' MB';
    }

    // Per la riga di ogni allegato: sotto 1 MB si legge meglio in KB.
    function formatSize(bytes) {
        const b = Number(bytes || 0);
        if (b < 1024 * 1024) return Math.max(1, Math.round(b / 1024)) + ' KB';
        return formatMB(b);
    }

    // files: [{ name, size }]. Dice se stanno nei limiti e, se no, cosa scrivere.
    function checkSize(files, max) {
        const limit = max || MAX_BYTES;
        const total = (files || []).reduce((s, f) => s + (Number(f.size) || 0), 0);
        const ok = total <= limit;
        return {
            ok, total, limit,
            message: ok ? '' : `Gli allegati pesano ${formatMB(total)}: il massimo è ${formatMB(limit)} in tutto. Togli qualche ricevuta o mandale in due email.`
        };
    }

    // Due ricevute col nome uguale (es. «scontrino.pdf») non devono sovrapporsi: la seconda diventa «scontrino (2).pdf».
    // `taken` sono i nomi già nell'email (il PDF della fattura, per esempio).
    function uniqueNames(names, taken) {
        const used = new Set((taken || []).map(n => String(n).toLowerCase()));
        return (names || []).map(raw => {
            const name = String(raw || 'ricevuta');
            const dot = name.lastIndexOf('.');
            const base = dot > 0 ? name.slice(0, dot) : name;
            const ext = dot > 0 ? name.slice(dot) : '';
            let candidate = name, n = 2;
            while (used.has(candidate.toLowerCase())) candidate = `${base} (${n++})${ext}`;
            used.add(candidate.toLowerCase());
            return candidate;
        });
    }

    function plural(n, one, many) { return n === 1 ? one : many; }

    // Oggetto e testo dell'email di un rimborso. count = quante ricevute sono allegate.
    function receiptMailDraft({ description, dateText, amountText, companyName, count }) {
        const what = description ? `«${description}»` : 'del rimborso';
        const subject = `Ricevut${count === 1 ? 'a' : 'e'} del rimborso${description ? ' — ' + description : ''}` + (companyName ? ` — ${companyName}` : '');
        const when = dateText ? ` del ${dateText}` : '';
        const howMuch = amountText ? `, per un importo di ${amountText}` : '';
        const body = count > 0
            ? `in allegato ${plural(count, 'la ricevuta', 'le ricevute')} della spesa ${what}${when}${howMuch}.`
            : `le scrivo in merito alla spesa ${what}${when}${howMuch}.`;
        const text = `Buongiorno,\n\n${body}\n\nPer qualsiasi domanda basta rispondere a questa email.\n\nGrazie,\n${companyName || ''}`.trimEnd();
        return { subject, text };
    }

    // Riga in più nel testo della fattura quando ci sono ricevute allegate.
    function invoiceReceiptsLine(count) {
        if (!(count > 0)) return '';
        return `In allegato ${plural(count, 'anche la ricevuta del rimborso incluso', `anche le ${count} ricevute dei rimborsi inclusi`)} in fattura.`;
    }

    // Oggetto e testo dell'email di una fattura (uguali per l'invio e per la bozza Gmail).
    // variant 'compensi' = il testo di Federico per Scaling Catalyst (fattura dei compensi del mese, firma sotto «--»).
    function invoiceMailDraft({ number, dateText, totalText, companyName, receiptsCount, variant }) {
        const line = invoiceReceiptsLine(receiptsCount);
        if (variant === 'compensi') {
            return {
                subject: `Fattura n. ${number} del ${dateText}` + (companyName ? ` — ${companyName}` : ''),
                text: 'Ciao,\nin allegato la fattura relativa ai compensi del mese' + (line ? '\n\n' + line : '') +
                    `\n\n--\nFederico Sestini\n${companyName || ''}`.trimEnd()
            };
        }
        return {
            subject: `Fattura n. ${number} del ${dateText}` + (companyName ? ` — ${companyName}` : ''),
            text: `Buongiorno,\n\nin allegato la fattura n. ${number} del ${dateText}, per un totale di ${totalText}.\n\n` +
                (line ? line + '\n\n' : '') +
                `Per qualsiasi domanda basta rispondere a questa email.\n\nGrazie,\n${companyName || ''}`.trimEnd()
        };
    }

    // Link che apre Gmail con la finestra «Scrivi» già compilata. Gli allegati non si possono precaricare da un link.
    function gmailComposeUrl({ to, subject, text }) {
        const q = new URLSearchParams({ view: 'cm', fs: '1', to: to || '', su: subject || '', body: text || '' });
        return 'https://mail.google.com/mail/?' + q.toString().replace(/\+/g, '%20');
    }

    // Avviso nella finestra per i rimborsi senza ricevuta.
    function missingWarning(notes, draft) {
        const list = notes || [];
        if (!list.length) return '';
        const names = list.map(n => `«${n.description || 'senza nome'}»`).join(', ');
        const tail = draft ? 'la bozza è pronta senza.' : null;
        return list.length === 1
            ? `Il rimborso ${names} non ha nessuna ricevuta: ${tail || 'parte lo stesso, senza.'}`
            : `${list.length} rimborsi non hanno nessuna ricevuta (${names}): ${tail || 'partono lo stesso, senza.'}`;
    }

    return { MAX_BYTES, hasReceipt, notesOfInvoice, withoutReceipts, formatMB, formatSize, checkSize, uniqueNames, receiptMailDraft, invoiceMailDraft, gmailComposeUrl, invoiceReceiptsLine, missingWarning };
});
