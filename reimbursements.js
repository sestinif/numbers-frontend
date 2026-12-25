// Numbers — rimborsi spese: quali si possono mettere in fattura e cosa si manda al server quando si salvano.
// Solo funzioni pure: la pagina e le chiamate stanno in index.html.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.Reimbursements = api;
})(typeof self !== 'undefined' ? self : this, function () {

    // Gli stessi limiti del server: dirlo prima di salvare evita un rimborso salvato a metà.
    const MAX_FILES = 10;
    const MAX_FILE_BYTES = 5 * 1024 * 1024;
    const FILE_TYPES = /^image\/(png|jpe?g|gif|webp|heic|heif)$|^application\/pdf$/i;

    // I rimborsi in sospeso di un cliente, senza quelli già messi nella fattura aperta (taken: i loro id).
    // In customer_name c'è l'id del cliente.
    function pendingFor(notes, customerId, taken) {
        if (!customerId) return [];
        const used = new Set((taken || []).map(String));
        return (notes || []).filter(n => !n.completed && n.action_type === 'invoice'
            && String(n.customer_name) === String(customerId) && !used.has(String(n.id)));
    }

    // Il corpo di una modifica. Il server scrive quello che riceve: senza invoice_id staccherebbe il rimborso
    // dalla sua fattura e toglierebbe la spesa collegata.
    function editBody(existing, fields) {
        const old = existing || {};
        return Object.assign({}, fields, {
            action_type: old.action_type || fields.action_type,
            completed: !!old.completed,
            invoice_id: old.invoice_id != null ? old.invoice_id : null
        });
    }

    // Il corpo che segna un rimborso come messo in fattura.
    function billedBody(note, invoiceId) {
        return {
            description: note.description, amount: note.amount, action_type: note.action_type, customer_name: note.customer_name,
            date: (note.date || '').split('T')[0] || null, notes: note.notes, completed: true, invoice_id: invoiceId
        };
    }

    // Il nome del cliente. Un id senza più il suo cliente non dice niente a chi legge; i rimborsi vecchi hanno il nome scritto.
    function customerLabel(note, customers) {
        const raw = note.customer_name;
        const customer = (customers || []).find(c => c.id == raw);
        if (customer) return customer.name;
        if (raw == null || raw === '') return '?';
        return /^\d+$/.test(String(raw)) ? 'Cliente eliminato' : String(raw);
    }

    // Il motivo per cui questi file non passerebbero, o '' se vanno bene. files: [{ name, size, type }].
    function refusedFiles(files) {
        const list = Array.from(files || []);
        if (list.length > MAX_FILES) return `Al massimo ${MAX_FILES} ricevute per volta.`;
        const wrong = list.find(f => !FILE_TYPES.test(f.type || ''));
        if (wrong) return `«${wrong.name}» non è un'immagine o un PDF.`;
        const big = list.find(f => f.size > MAX_FILE_BYTES);
        return big ? `«${big.name}» pesa troppo: il massimo è 5 MB per ricevuta.` : '';
    }

    return { pendingFor, editBody, billedBody, customerLabel, refusedFiles };
});
