// Numbers — vista «Activity»: come si racconta una riga dello storico (audit_log).
// Funzioni pure: da una riga { entity, action, before_data, after_data } ricavano titolo ed elenco delle modifiche.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.Activity = api;
})(typeof self !== 'undefined' ? self : this, function () {

    const ENTITIES = {
        expense: 'Spesa', invoice: 'Fattura', receipt: 'Ricevuta', recurring_rule: 'Ricorrente',
        expense_note: 'Rimborso', tax_profile: 'Dati fiscali', company: 'Azienda', account_move: 'Cambio conto',
        wise_movement: 'Movimento Wise', wise_owner_name: 'Nome Proprietario', owner_loan: 'Prestiti del proprietario',
        reminder_skip: 'Promemoria fatture'
    };
    const ACTIONS = { create: 'Creata', update: 'Modificata', delete: 'Eliminata' };

    const FIELDS = {
        description: 'Descrizione', name: 'Nome', amount: 'Importo', amount_original: 'Cifra scritta', currency: 'Valuta',
        category: 'Categoria', date: 'Data', due_date: 'Scadenza', notes: 'Note', account: 'Conto', link: 'Sito',
        fx_rate: 'Cambio', fx_rate_date: 'Data del cambio', fx_source: 'Fonte del cambio', base_total: 'Totale in moneta base',
        invoice_number: 'Numero', total: 'Totale', subtotal: 'Subtotale', tax: 'Imposta', status: 'Stato', items: 'Voci',
        customer_id: 'Cliente', cost_type: 'Tipo', frequency: 'Frequenza', day_of_month: 'Giorno', start_period: 'Inizio',
        end_period: 'Fine', completed: 'Completata', invoice_id: 'Fattura collegata', action_type: 'Azione', customer_name: 'Cliente',
        filename: 'File', size_bytes: 'Dimensione', sha256: 'Impronta SHA-256', base_currency: 'Moneta base',
        legal_name: 'Ragione sociale', ein: 'EIN', state_of_formation: 'Stato di costituzione', formation_date: 'Data di costituzione',
        fiscal_year_end: 'Fine anno fiscale', business_activity: 'Attività', business_activity_code: 'Codice attività',
        address_line1: 'Indirizzo', address_line2: 'Indirizzo 2', city: 'Città', state: 'Stato', postal_code: 'CAP', country: 'Paese',
        owner_name: 'Proprietario', owner_address: 'Indirizzo proprietario', owner_country: 'Paese proprietario',
        owner_ftin: 'Codice fiscale estero (FTIN)', reference_id: 'ID di riferimento', ownership_percent: 'Quota di possesso',
        was_sent: 'Già inviata', class: 'Tipo', wise_id: 'Movimento Wise', imported: 'Movimenti letti', fiscal_year: 'Anno fiscale',
        opening_balance: 'Saldo iniziale', closing_balance: 'Saldo finale', interest: 'Interessi', to: 'Verso', expenses: 'Spese', rules: 'Regole', from: 'Da'
    };
    // Campi di servizio: non dicono niente a chi legge.
    const HIDDEN = new Set(['id', 'company_id', 'created_at', 'updated_at', 'updated_by', 'deleted_at', 'deleted_by', 'expense_note_id', 'auto_source', 'auto_period', 'amount_confirmed']);

    function entityLabel(entity) { return ENTITIES[entity] || entity; }
    function actionLabel(action) { return ACTIONS[action] || action; }
    function fieldLabel(field) { return FIELDS[field] || field; }

    function same(a, b) { return JSON.stringify(a == null ? null : a) === JSON.stringify(b == null ? null : b); }

    // Il nome con cui riconoscere l'oggetto: descrizione, nome, numero della fattura, file…
    function subject(entry) {
        const d = (entry && (entry.after_data || entry.before_data)) || {};
        const n = d.description || d.name || d.legal_name || d.filename || (d.invoice_number != null ? '#' + d.invoice_number : '');
        return String(n || '').trim();
    }

    // Chi ha fatto la modifica: l'utente che ha fatto l'accesso, oppure un automatismo (ricorrenti, Wise).
    function actorLabel(entry) {
        if (entry && entry.actor && entry.actor !== 'user') return 'Automatico';
        return 'Tu';
    }

    // Elenco [{ field, label, from, to }] dei campi cambiati. Su una creazione `from` è null; su una cancellazione `to` è null.
    // Una cancellazione morbida non elenca i campi: la riga resta com'era.
    function changes(entry) {
        const before = entry && entry.before_data || null;
        const after = entry && entry.after_data || null;
        if (!entry) return [];
        if (entry.action === 'delete') return [];
        const keys = Array.from(new Set([...Object.keys(before || {}), ...Object.keys(after || {})])).filter(k => !HIDDEN.has(k));
        const out = [];
        for (const k of keys) {
            const from = before ? before[k] : null;
            const to = after ? after[k] : null;
            if (entry.action === 'create') { if (to != null && to !== '') out.push({ field: k, label: fieldLabel(k), from: null, to }); }
            else if (!same(from, to)) out.push({ field: k, label: fieldLabel(k), from: from == null ? null : from, to: to == null ? null : to });
        }
        return out;
    }

    // Il tipo di un movimento Wise si legge in italiano, non con il nome interno.
    const CLASS_LABELS = { owner_contribution: 'Conferimento del proprietario', owner_distribution: 'Distribuzione al proprietario', loan_from_owner: 'Prestito dal proprietario', loan_repayment: 'Rimborso prestito al proprietario', client_income: 'Entrata cliente', expense: 'Spesa', wise_fee: 'Commissione Wise', own_conversion: 'Conversione tra i miei conti Wise' };

    function formatValue(v) {
        if (v == null || v === '') return '—';
        if (typeof v === 'string' && CLASS_LABELS[v]) return CLASS_LABELS[v];
        if (typeof v === 'boolean') return v ? 'sì' : 'no';
        if (typeof v === 'object') return JSON.stringify(v);
        const s = String(v);
        return s.length > 80 ? s.slice(0, 77) + '…' : s;
    }

    return { entityLabel, actionLabel, fieldLabel, subject, actorLabel, changes, formatValue, ENTITIES, ACTIONS };
});
