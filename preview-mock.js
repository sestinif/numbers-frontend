// Numbers — dati finti per l'anteprima locale. NON va online (.vercelignore).
// Intercetta fetch verso l'API e risponde con un'azienda di esempio, così index.html
// gira con lo stile e lo script veri, senza login e senza backend.
(function () {
    const API = 'http://localhost:3000/api';
    const params = new URLSearchParams(location.search);
    const today = new Date();
    const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const dayOffset = n => { const d = new Date(today); d.setDate(d.getDate() + n); return iso(d); };
    const monthDay = (back, day) => iso(new Date(today.getFullYear(), today.getMonth() - back, day));
    const period = back => monthDay(back, 1).slice(0, 7);

    const companies = [
        { id: 1, name: 'Northwind Studio LLC', address: '30 N Gould St, Sheridan, WY 82801', email: 'billing@northwind.example', tax_id: '00-0000000', payment_info: 'IBAN XX00 0000 0000 0000', base_currency: 'EUR', compliance_enabled: false },
        // La seconda azienda è in dollari (come Oakstone): ha dati suoi, separati dalla prima.
        { id: 2, name: 'Oakstone Thirteen LLC', address: '30 N Gould St, Sheridan, WY 82801', email: 'info@oakstonethirteen.example', tax_id: '12-3456789', base_currency: 'USD', compliance_enabled: true },
        // La terza è un'azienda appena creata: conformità accesa, nessun dato fiscale, nessun movimento.
        { id: 3, name: 'Nuova LLC', address: '', email: 'info@nuova.example', tax_id: '', base_currency: 'USD', compliance_enabled: true }
    ];
    const customers = [
        { id: 1, name: 'Aurora Academy SRL', address: 'Via Dante 12, Bologna', vat_number: 'IT00000000001', email: 'amministrazione@aurora.example' },
        { id: 2, name: 'Blue Harbor Trading Ltd', address: '12 Quay St, Valletta', vat_number: 'MT00000001' },
        { id: 3, name: 'Castello Fitness', address: 'Corso Italia 4, Torino', vat_number: 'IT00000000003' },
        { id: 4, name: 'Delta Dental Group', address: 'Viale Europa 88, Roma', vat_number: 'IT00000000004' },
        { id: 5, name: 'Studio Eridano di Marco Bianchi e Associati', address: 'Piazza Duomo 2, Firenze', vat_number: 'IT00000000005' },
        { id: 6, name: 'Fjord Wellness AS', address: 'Storgata 9, Oslo', vat_number: 'NO000000006' },
        { id: 7, name: 'Della Vittoria (esempio)', address: '', vat_number: '' },
        { id: 8, name: 'Limitless (esempio)', address: '', vat_number: '' }
    ];
    // [mesi fa, giorno, cliente, totale, valuta]
    const plan = [
        [0, 3, 1, 4200, 'EUR'], [0, 5, 4, 1850, 'EUR'],
        [1, 2, 1, 4200, 'EUR'], [1, 9, 2, 6400, 'USD'], [1, 18, 3, 950.5, 'EUR'], [1, 26, 5, 2300, 'EUR'],
        [2, 4, 1, 4200, 'EUR'], [2, 15, 4, 1850, 'EUR'], [2, 22, 6, 3100, 'EUR'],
        [3, 3, 1, 4200, 'EUR'], [3, 11, 2, 5200, 'USD'], [3, 27, 3, 1200, 'EUR'],
        [4, 5, 1, 3800, 'EUR'], [4, 19, 5, 2300, 'EUR'],
        [5, 2, 1, 3800, 'EUR'], [5, 14, 4, 1650, 'EUR'], [5, 23, 6, 2750, 'EUR'],
        [6, 6, 1, 3800, 'EUR'], [6, 20, 2, 4100, 'USD'],
        [7, 4, 1, 3500, 'EUR'], [7, 16, 3, 890, 'EUR'], [7, 25, 5, 2100, 'EUR'],
        [8, 3, 1, 3500, 'EUR'], [8, 21, 4, 1650, 'EUR'],
        [9, 7, 1, 3500, 'EUR'], [9, 18, 2, 3900, 'USD'],
        [10, 5, 1, 3200, 'EUR'], [10, 22, 6, 2400, 'EUR'],
        [11, 4, 1, 3200, 'EUR'], [11, 15, 3, 760, 'EUR'],
        [13, 6, 1, 2900, 'EUR'], [14, 9, 2, 3100, 'USD'], [15, 12, 1, 2900, 'EUR'], [17, 3, 4, 1400, 'EUR']
    ];
    const invoices = plan.map((p, i) => ({
        id: 100 + i, invoice_number: plan.length - i, invoice_date: monthDay(p[0], p[1]),
        customer_id: p[2], total: p[3], currency: p[4],
        items: [{ description: 'Consulenza marketing', amount: p[3] }]
    })).filter(inv => inv.invoice_date <= iso(today));
    // La seconda fattura ha tante voci e una descrizione lunga: il suo PDF va su due pagine (stesso totale).
    invoices[1].items = [{ description: 'Volo Malta-Bologna andata e ritorno con bagaglio in stiva - Evento di ottobre, più taxi dall\'aeroporto al centro e ritorno, ricevute allegate alla nota spese del mese scorso', amount: 550 }]
        .concat(Array.from({ length: 13 }, (_, i) => ({ description: `Sessione ${i + 1}`, amount: 100 })));
    // Pagamenti: saldato lo storico, aperti il mese scorso e due fatture di due mesi fa (cifre inventate).
    invoices.forEach((inv, i) => {
        const open = inv.invoice_date >= monthDay(1, 1);
        inv.paid = !open;
        inv.paid_date = !open && i < 12 ? iso(new Date(new Date(inv.invoice_date).getTime() + 12 * 86400000)) : null;
    });
    invoices.push(
        { id: 190, invoice_number: 90, invoice_date: monthDay(2, 6), customer_id: 7, total: 2500, currency: 'EUR', paid: false, paid_date: null, items: [{ description: 'Consulenza', amount: 2500 }] },
        { id: 191, invoice_number: 91, invoice_date: monthDay(2, 12), customer_id: 8, total: 2000, currency: 'EUR', paid: false, paid_date: null, items: [{ description: 'Consulenza', amount: 2000 }] });

    const expenses = [];
    let eid = 500;
    for (let b = 0; b < 14; b++) {
        // Render è variabile: il mese in corso è ancora una stima, i due prima sono confermati, quelli vecchi non hanno il tipo.
        expenses.push(b < 3
            ? { id: eid++, expense_date: monthDay(b, 5), description: 'Render', category: 'Software', amount: b === 0 ? 30 : 26.4 + b, auto_source: 'rule:1', notes: 'Spesa ricorrente', account: 'Revolut Business', cost_type: 'variable', amount_confirmed: b !== 0 }
            : { id: eid++, expense_date: monthDay(b, 1), description: 'Render', category: 'Software', amount: 19, auto_source: 'rule:1', notes: 'Spesa ricorrente' });
        expenses.push(b < 3
            ? { id: eid++, expense_date: monthDay(b, 1), description: 'Vercel Pro', category: 'Software', amount: 20, auto_source: 'rule:2', notes: 'Spesa ricorrente', account: 'Mercury', cost_type: 'fixed', amount_confirmed: true }
            : { id: eid++, expense_date: monthDay(b, 1), description: 'Vercel Pro', category: 'Software', amount: 20, auto_source: 'rule:2', notes: 'Spesa ricorrente' });
        expenses.push({ id: eid++, expense_date: monthDay(b, 28), description: 'API OpenAI', category: 'Software', amount: 12.4 + b * 3.1, auto_source: 'openai', notes: 'Si aggiorna da sola' });
        expenses.push({ id: eid++, expense_date: monthDay(b, 12), description: 'Commercialista', category: 'Consulenze', amount: 350, account: b < 2 ? 'Mercury' : null });
        // Una spesa in dollari: la cifra scritta resta in amount_original, amount è in euro.
        // Una spesa col sito del fornitore: il logo arriva da lì, non dal nome.
        expenses.push({ id: eid++, expense_date: monthDay(b, 8), description: 'Unique Suite Number', category: 'Ufficio', amount: 25, currency: 'USD', amount_original: 29, link: 'https://www.northwestregisteredagent.com' });
        expenses.push({ id: eid++, expense_date: monthDay(b, 6), description: 'Higgsfield', category: 'Software', amount: 25.81, currency: 'USD', amount_original: 29, account: 'Mercury' });
        if (b % 2 === 0) expenses.push({ id: eid++, expense_date: monthDay(b, 17), description: 'Meta Ads — campagna lead generation di ottobre', category: 'Marketing', amount: 640 + b * 25 });
        if (b % 3 === 0) expenses.push({ id: eid++, expense_date: monthDay(b, 21), description: 'Volo Malta-Bologna', category: 'Rimborso fatturato', amount: 184.3 });
    }
    const liveExpenses = expenses.filter(e => e.expense_date <= iso(today));
    if (params.get('neg') === '1') liveExpenses.push({ id: eid++, expense_date: dayOffset(0), description: 'Acquisto attrezzatura', category: 'Ufficio', amount: 9800 });

    const recurring = [
        { id: 1, name: 'Render', category: 'Software', frequency: 'monthly', day_of_month: 14, start_period: period(13), end_period: null, amount: 30, account: 'Revolut Business', cost_type: 'variable', link: 'https://dashboard.render.com/billing' },
        { id: 2, name: 'Vercel Pro', category: 'Software', frequency: 'monthly', day_of_month: 1, start_period: period(13), end_period: null, amount: 20, account: 'Mercury', cost_type: 'fixed' },
        { id: 5, name: 'Higgsfield', category: 'Software', frequency: 'monthly', day_of_month: 6, start_period: period(6), end_period: null, amount: 29, currency: 'USD', account: 'Mercury', cost_type: 'fixed' },
        { id: 3, name: 'Dominio scalingcatalyst.com', category: 'Software', frequency: 'yearly', day_of_month: 10, start_period: period(9), end_period: null, amount: 24, account: 'Revolut Business', cost_type: 'fixed' },
        { id: 4, name: 'Notion Team', category: 'Software', frequency: 'monthly', day_of_month: 5, start_period: period(11), end_period: period(2), amount: 16 }
    ];
    const reminders = [
        { id: 1, title: 'Dichiarazione IVA trimestrale', due_date: dayOffset(9), recurrence: 'monthly', completed: false },
        { id: 2, title: 'Rapporto annuale LLC', due_date: dayOffset(24), recurrence: 'yearly', completed: false },
        { id: 3, title: 'Dichiarazione redditi', due_date: dayOffset(95), recurrence: 'yearly', completed: false },
        { id: 4, title: 'Rinnovo registered agent', due_date: dayOffset(-40), recurrence: 'yearly', completed: true }
    ];
    if (params.get('today') === '1') reminders.push({ id: 9, title: 'Scadenza di oggi', due_date: dayOffset(0), recurrence: 'once', completed: false });

    const noteDueToday = params.get('alert') === '1';
    const notes = [
        { id: 1, title: 'Provvigioni Deb agosto da recuperare', body: 'Ciao Federico,\n\nti confermo le provvigioni arretrate di agosto: 61,31 €.\nVanno inserite nella fattura del mese prossimo, come voce a parte.\n\nGrazie,\nDeb', due_date: noteDueToday ? dayOffset(0) : dayOffset(6), done: false, snoozed_until: null },
        { id: 2, title: 'Chiedere a Blue Harbor il nuovo indirizzo di fatturazione', body: '', due_date: noteDueToday ? dayOffset(-3) : dayOffset(14), done: false, snoozed_until: null },
        { id: 3, title: 'Rimborso volo di giugno', body: 'Messo in fattura 24.', due_date: dayOffset(-60), done: true, snoozed_until: null }
    ];
    const expenseNotes = [
        { id: 1, date: dayOffset(-4), description: 'Volo Malta-Bologna', customer_name: 1, amount: 184.3, completed: false, action_type: 'invoice', notes: 'Andata e ritorno, evento di ottobre', receipts_count: 2 },
        { id: 2, date: dayOffset(-11), description: 'Hotel Milano, due notti', customer_name: 4, amount: 312, completed: false, action_type: 'invoice', notes: '', receipts_count: 0 },
        { id: 3, date: dayOffset(-48), description: 'Taxi aeroporto', customer_name: 1, amount: 46.5, completed: true, action_type: 'invoice', notes: '', receipts_count: 1, invoice_id: 101 }
    ];
    // La spesa nata da quel rimborso fatturato, come la crea il server.
    liveExpenses.push({ id: eid++, date: dayOffset(-48), description: 'Spese rimborsate Fatt. #33 - Taxi aeroporto', category: 'Rimborso fatturato', amount: 46.5, expense_note_id: 3 });

    const mailMock = {
        configured: true, from: 'info@northwindstudio.example', copyToOwner: true,
        sent: [
            { id: 3, recipients: 'amministrazione@aurora-academy.example', subject: 'Fattura n. 34 del 03/10/2026 — Northwind Studio LLC', excerpt: 'Buongiorno, in allegato la fattura n. 34…', attachments: 'Fattura_34.pdf', invoice_id: 34, created_at: dayOffset(0) },
            { id: 2, recipients: 'studio@eridano.example, marco@eridano.example', subject: 'Documenti per la chiusura del trimestre', excerpt: 'Ciao Marco, ti mando…', attachments: 'estratto.pdf, riepilogo.xlsx', invoice_id: null, created_at: dayOffset(-4) },
            { id: 1, recipients: 'info@castellofitness.example', subject: 'Fattura n. 31 del 12/09/2026 — Northwind Studio LLC', excerpt: 'Buongiorno…', attachments: 'Fattura_31.pdf', invoice_id: 31, created_at: dayOffset(-29) }
        ]
    };
    // Registro movimenti Wise (Oakstone, in dollari). Il tipo si può cambiare, il resto no.
    const ledgerClasses = [
        { key: 'owner_contribution', label: 'Conferimento del proprietario', direction: 'in', owner: true },
        { key: 'owner_distribution', label: 'Distribuzione al proprietario', direction: 'out', owner: true },
        { key: 'loan_from_owner', label: 'Prestito dal proprietario', direction: 'in', owner: true },
        { key: 'loan_repayment', label: 'Rimborso prestito al proprietario', direction: 'out', owner: true },
        { key: 'client_income', label: 'Entrata cliente', direction: 'in', owner: false },
        { key: 'expense', label: 'Spesa', direction: 'out', owner: false },
        { key: 'wise_fee', label: 'Commissione Wise', direction: 'out', owner: false },
        { key: 'own_conversion', label: 'Conversione tra i miei conti Wise', direction: null, owner: false },
        { key: 'internal_transfer', label: 'Giroconto con un altro conto dell\'azienda (Mercury)', direction: null, owner: false }
    ];
    let ledgerOwners = [{ id: 1, name: 'Federico Sestini' }];
    let ledgerLoan = { opening_balance: 2000, closing_balance: 2700, interest: 40 };
    const L = (id, day, dir, amount, cur, base, kind, who, ref, fx) => Object.assign({ id, day, occurred_at: day + 'T10:00:00Z', direction: dir, amount, currency: cur, fee: 0, kind, counterparty: who, reference: ref, running_balance: null, base_currency: 'USD', base_amount: base, fx_rate: null, fx_rate_date: null, fx_source: null, class: null }, fx || {});
    const ledger = [
        L(1, '2026-02-10', 'in', 5000, 'USD', 5000, 'bonifico', 'Federico Sestini', 'capitale iniziale'),
        L(2, '2026-03-01', 'in', 2500, 'USD', 2500, 'bonifico', 'Acme Client LLC', 'invoice 1'),
        L(3, '2026-03-14', 'out', 99, 'USD', 99, 'bonifico', 'Hosting Inc', 'piano annuale'),
        L(4, '2026-04-01', 'out', 800, 'USD', 800, 'bonifico', 'Federico Sestini', 'prelievo'),
        L(5, '2026-05-03', 'out', 100, 'EUR', 108.2, 'conversione', '', 'Converted EUR to USD', { fx_rate: 1.082, fx_rate_date: '2026-05-03', fx_source: 'wise' }),
        L(6, '2026-05-10', 'in', 200, 'EUR', 220, 'bonifico', 'Cliente EU Srl', 'saldo fattura', { fx_rate: 1.1, fx_rate_date: '2026-05-10', fx_source: 'ECB via Frankfurter' }),
        L(7, '2026-06-02', 'in', 1000, 'USD', 1000, 'bonifico', 'Federico Sestini', 'prestito', { class: 'loan_from_owner' }),
        L(8, '2025-12-20', 'in', 300, 'USD', 300, 'bonifico', 'Federico Sestini', 'capitale 2025')
    ];
    // Pagina «Mese»: il mese in corso e quello prima, coi saldi scritti come li scrive Wise. Cifre inventate.
    // ?gap=1 toglie un movimento (il controllo lo trova), ?todo=1 lascia due movimenti senza tipo.
    (function monthLedger() {
        const add = (back, opening, cur, rows) => {
            let b = opening * 100;
            rows.forEach(([day, dir, amount, kind, who, label, cls, fee], i) => {
                b += (dir === 'in' ? 1 : -1) * Math.round(amount * 100);
                const d = monthDay(back, day);
                if (d > iso(today) || (params.get('gap') === '1' && who === 'APIFY.COM')) return;
                ledger.push(L(1000 + ledger.length, d, dir, amount, cur, amount, kind, who, '', { occurred_at: d + 'T' + String(8 + (i % 12)).padStart(2, '0') + ':00:00Z', running_balance: Math.round(b) / 100, account_label: label || '', class: cls || null, fee: fee || 0 }));
            });
        };
        const me = 'Federico Sestini', todo = params.get('todo') === '1';
        add(0, 6240.5, 'USD', [
            [1, 'in', 4200, 'bonifico', 'Aurora Academy SRL', '', 'client_income'],
            [2, 'out', 109, 'carta', 'CLAUDE.AI SUBSCRIPTION'],
            [3, 'in', 6400, 'bonifico', 'Blue Harbor Trading Ltd', '', 'client_income'],
            [4, 'out', 2.99, 'carta', 'GOOGLE *GOOGLE ONE'],
            [5, 'out', 26.4, 'carta', 'RENDER.COM'],
            [6, 'out', 2004.2, 'bonifico', me, 'Revolut Personale', null, 4.2],
            [8, 'out', 7.02, 'carta', 'GOOGLE *WORKSPACE'],
            [9, 'out', 58.3, 'carta', 'APIFY.COM'],
            [11, 'out', 24.1, 'carta', 'OPENAI *API'],
            [12, 'out', 1503.1, 'bonifico', me, 'Bunq', null, 3.1],
            [15, 'out', 2000, 'bonifico', 'Oakstone Thirteen LLC', 'Mercury'],
            [16, 'out', 350, 'bonifico', 'Studio Eridano', '', todo ? null : 'expense'],
            [17, 'in', 950, 'bonifico', 'Castello Fitness', '', todo ? null : 'client_income'],
            [19, 'out', 31.75, 'carta', 'OPENAI *API'],
            [22, 'out', 800, 'bonifico', me, 'Revolut Personale']
        ]);
        add(0, 1200, 'EUR', [
            [7, 'in', 1850, 'bonifico', 'Delta Dental Group', '', 'client_income'],
            [10, 'out', 1000.6, 'bonifico', me, 'Revolut Personale', null, 0.6],
            [18, 'out', 49, 'carta', 'IUBENDA']
        ]);
        add(1, 3120, 'USD', [
            [3, 'in', 4200, 'bonifico', 'Aurora Academy SRL', '', 'client_income'],
            [5, 'out', 28.4, 'carta', 'RENDER.COM'],
            [6, 'out', 109, 'carta', 'CLAUDE.AI SUBSCRIPTION'],
            [14, 'out', 942.1, 'bonifico', me, 'Revolut Personale', null, 2.1]
        ]);
    })();
    const oakRecurring = [
        { id: 61, name: 'Claude', category: 'Software', frequency: 'monthly', day_of_month: 2, start_period: period(3), end_period: null, amount: 109, currency: 'USD', account: 'Wise', cost_type: 'fixed' },
        { id: 62, name: 'Google Storage', category: 'Software', frequency: 'monthly', day_of_month: 4, start_period: period(3), end_period: null, amount: 2.99, currency: 'USD', account: 'Wise', cost_type: 'fixed' },
        { id: 63, name: 'Google Workspace', category: 'Software', frequency: 'monthly', day_of_month: 8, start_period: period(3), end_period: null, amount: 7.02, currency: 'USD', account: 'Wise', cost_type: 'fixed' },
        { id: 64, name: 'Render', category: 'Software', frequency: 'monthly', day_of_month: 5, start_period: period(3), end_period: null, amount: 30, currency: 'USD', account: 'Wise', cost_type: 'variable' },
        { id: 65, name: 'Vercel Pro', category: 'Software', frequency: 'monthly', day_of_month: 20, start_period: period(3), end_period: null, amount: 20, currency: 'USD', account: 'Wise', cost_type: 'fixed' },
        { id: 66, name: 'Higgsfield', category: 'Software', frequency: 'monthly', day_of_month: 30, start_period: period(3), end_period: null, amount: 29, currency: 'USD', account: 'Wise', cost_type: 'fixed' }
    ];
    function ledgerRow(m, ownerNames) {
        let eff = { key: null, source: null };
        if (m.class) eff = { key: m.class, source: 'manual' };
        else if (m.direction === 'out' && /revolut|bunq/i.test(m.account_label || '')) eff = { key: 'owner_distribution', source: 'recipient' };
        else if (m.direction === 'out' && /mercury/i.test(m.account_label || '')) eff = { key: 'internal_transfer', source: 'recipient' };
        else if (m.kind === 'bonifico' && ownerNames.has(String(m.counterparty).toLowerCase())) eff = { key: m.direction === 'in' ? 'owner_contribution' : 'owner_distribution', source: 'owner_name' };
        else if ({ carta: 1, commissione: 1, conversione: 1 }[m.kind] && (m.kind !== 'carta' || m.direction === 'out')) eff = { key: { carta: 'expense', commissione: 'wise_fee', conversione: 'own_conversion' }[m.kind], source: 'kind' };
        return Object.assign({}, m, { effective: eff });
    }
    function ledgerRegister(year) {
        const names = new Set(ledgerOwners.map(o => o.name.toLowerCase()));
        const rows = ledger.filter(m => String(m.day).slice(0, 4) === String(year)).map(m => ledgerRow(m, names));
        const pick = k => rows.filter(r => r.effective.key === k).map(r => ({ id: r.id, date: r.day, amount_base: r.base_amount, original_amount: r.amount, original_currency: r.currency, fx_rate: r.fx_rate, fx_rate_date: r.fx_rate_date, fx_source: r.fx_source, counterparty: r.counterparty, reference: r.reference }));
        const sum = a => Math.round(a.reduce((x, y) => x + y.amount_base, 0) * 100) / 100;
        const c = pick('owner_contribution'), d = pick('owner_distribution'), lr = pick('loan_from_owner'), lp = pick('loan_repayment');
        const exp = ledgerLoan.opening_balance == null ? null : Math.round((ledgerLoan.opening_balance + sum(lr) - sum(lp)) * 100) / 100;
        return { base_currency: 'USD', fiscal_year: year, from: year + '-01-01', to: year + '-12-31', contributions: c, distributions: d, loans_received: lr, loans_repaid: lp,
            totals: { contributions: sum(c), distributions: sum(d), loans_received: sum(lr), loans_repaid: sum(lp), loan_opening_balance: ledgerLoan.opening_balance, loan_closing_balance: ledgerLoan.closing_balance, loan_interest: ledgerLoan.interest },
            loan_check: { expected_closing: exp, difference: exp == null || ledgerLoan.closing_balance == null ? null : Math.round((ledgerLoan.closing_balance - exp) * 100) / 100 } };
    }

    // Pacchetto 5472 finto: gli stessi campi, controlli e tabelle del server, su dati d'esempio.
    function packMock(co, year) {
        // Oakstone parte con i dati fiscali già scritti (tranne l'FTIN); le altre aziende non hanno niente finché non li salvi.
        if (co.id === 2 && !taxProfiles[2]) taxProfiles[2] = { legal_name: co.name, ein: co.tax_id, reference_id: null, state_of_formation: 'WY', formation_date: '2026-02-10', fiscal_year_end: '12-31', business_activity: 'Marketing consulting', business_activity_code: '541613', address_line1: '30 N Gould St', city: 'Sheridan', state: 'WY', postal_code: '82801', country: 'US', owner_name: 'Federico Sestini', owner_address: 'Via Roma 1, 40100 Bologna, Italy', owner_country: 'Italy', owner_ftin: '', ownership_percent: 100 };
        const t = taxProfiles[co.id] || { legal_name: co.name, ein: null, fiscal_year_end: '12-31', country: 'US', ownership_percent: 100 };
        const us = d => d ? d.slice(5, 7) + '/' + d.slice(8, 10) + '/' + d.slice(0, 4) : null;
        const f = (label, value, extra) => Object.assign({ label, value: value == null || value === '' ? null : String(value), missing: value == null || value === '' }, extra || {});
        const reg = co.id === 2 ? ledgerRegister(year) : { contributions: [], distributions: [], loans_received: [], loans_repaid: [], totals: { contributions: 0, distributions: 0, loans_received: 0, loans_repaid: 0, loan_opening_balance: null, loan_closing_balance: null, loan_interest: null }, loan_check: { difference: null } };
        const names = new Set(ledgerOwners.map(o => o.name.toLowerCase()));
        const unclassified = co.id === 2 ? ledger.filter(m => String(m.day).slice(0, 4) === String(year)).map(m => ledgerRow(m, names)).filter(r => !r.effective.key).length : 0;
        const fy = t.formation_date ? Number(t.formation_date.slice(0, 4)) : null;
        const initial = !t.formation_date ? { value: null, reason: 'Manca la data di costituzione: non posso dire se è il primo anno.' } : fy === year ? { value: true, reason: 'Primo anno fiscale: la LLC è stata costituita il ' + us(t.formation_date) + '.' } : { value: false, reason: fy < year ? 'Non è il primo anno: la LLC esiste dal ' + us(t.formation_date) + '.' : 'La LLC è stata costituita il ' + us(t.formation_date) + ', dopo la fine di questo anno fiscale.' };
        const start = initial.value ? t.formation_date : year + '-01-01';
        const chk = (key, ok, level, label, detail, fix) => ({ key, ok, level: ok ? 'ok' : level, label, detail: ok ? null : detail, fix: ok ? null : fix });
        const checks = [
            chk('profile_saved', !!taxProfiles[co.id], 'warning', 'Dati fiscali salvati', 'I dati fiscali di questa azienda non sono mai stati salvati.', 'tax-profile'),
            chk('ein', !!t.ein, 'error', 'EIN', 'Manca l\'EIN: senza non si può compilare nessuno dei due moduli.', 'tax-profile'),
            chk('formation_date', !!t.formation_date, 'error', 'Data di costituzione', 'Manca la data di costituzione: serve per la spunta «Initial return» e per la data di inizio dell\'anno. Correggila nei dati fiscali.', 'tax-profile'),
            chk('address', !!(t.address_line1 && t.city), 'error', 'Indirizzo della LLC', 'L\'indirizzo è incompleto: servono via, città, stato e CAP.', 'tax-profile'),
            chk('owner', !!(t.owner_name && t.owner_address && t.owner_country), 'error', 'Proprietario: nome, indirizzo, paese', 'Mancano dati del proprietario estero.', 'tax-profile'),
            chk('owner_ftin', !!t.owner_ftin, 'warning', 'Proprietario: codice fiscale estero (FTIN)', 'Manca il codice fiscale estero del proprietario.', 'tax-profile'),
            chk('unclassified', unclassified === 0, 'error', 'Movimenti Wise classificati', unclassified + ' movimenti di quest\'anno non hanno ancora un tipo nel registro Wise.', 'wise-ledger'),
            chk('has_movements', co.id === 2, 'warning', 'Movimenti nel registro Wise', 'Nel registro Wise non c\'è nessun movimento in quest\'anno.', 'wise-ledger')
        ];
        const errors = checks.filter(c => c.level === 'error').length, warnings = checks.filter(c => c.level === 'warning').length;
        const base = 'USD';
        const cols = [{ key: 'date', label: 'Data', kind: 'date' }, { key: 'counterparty', label: 'Controparte', kind: 'text' }, { key: 'reference', label: 'Riferimento', kind: 'text' }, { key: 'original_amount', label: 'Importo originale', kind: 'money' }, { key: 'original_currency', label: 'Valuta', kind: 'text' }, { key: 'fx_rate', label: 'Cambio', kind: 'rate' }, { key: 'fx_rate_date', label: 'Data del cambio', kind: 'date' }, { key: 'fx_source_label', label: 'Fonte del cambio', kind: 'text' }, { key: 'amount_base', label: 'Importo USD', kind: 'money' }];
        const rows = a => a.map(r => Object.assign({}, r, { fx_source_label: r.fx_source ? (r.fx_source === 'wise' ? 'Wise (cambio reale della conversione)' : 'BCE (via Frankfurter)') : null }));
        const fxRows = [].concat(reg.contributions, reg.distributions, reg.loans_received, reg.loans_repaid).filter(r => r.fx_rate != null).map(r => ({ currency: r.original_currency, fx_rate: r.fx_rate, fx_rate_date: r.fx_rate_date, fx_source: r.fx_source, fx_source_label: r.fx_source === 'wise' ? 'Wise (cambio reale della conversione)' : 'BCE (via Frankfurter)', movements: 1, original_total: r.original_amount, base_total: r.amount_base }));
        const T = reg.totals;
        const addr1 = [t.address_line1, t.address_line2].filter(Boolean).join(', ') || null;
        const addr2 = [t.city, [t.state, t.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ') || null;
        const ownerFields = () => [f('Name', t.owner_name), f('Address', t.owner_address), f('Country of citizenship / organization / tax residence', t.owner_country), f('Foreign taxpayer identification number (FTIN)', t.owner_ftin)];
        return {
            company: { id: co.id, name: co.name }, fiscal_year: year, fiscal_year_end: '12-31', base_currency: base,
            period: { start, end: year + '-12-31', full_year_start: year + '-01-01' }, due_date: (year + 1) + '-04-15',
            initial_return: initial, readiness: { ready: errors === 0, errors, warnings }, checks, profile_exists: !!taxProfiles[co.id],
            years: co.id === 2 ? [2026, 2025] : [2026], current_year: 2026, generated_at: new Date().toISOString(),
            parts: [
                { id: 'pro-forma-1120', form: '1120', title: 'Form 1120 pro forma — intestazione', intro: 'Si compila solo l\'intestazione, con la dicitura «Foreign-owned U.S. DE» in alto, e si allega il Form 5472.', tables: [], fields: [
                    f('Name', t.legal_name || co.name), f('Employer identification number (EIN)', t.ein), f('Number, street, and room or suite no.', addr1), f('City or town, state, and ZIP code', addr2), f('Country', t.country),
                    f('Date incorporated (MM/DD/YYYY)', us(t.formation_date)), f('State of incorporation', t.state_of_formation), f('Tax year beginning (MM/DD/YYYY)', us(start)), f('Tax year ending (MM/DD/YYYY)', us(year + '-12-31')),
                    f('Initial return', initial.value === true ? 'Sì — spunta «Initial return»' : initial.value === false ? 'No — non spuntare' : null, { hint: initial.reason }),
                    f('Scadenza di norma (MM/DD/YYYY)', '04/15/' + (year + 1), { manual: true, hint: 'Il 15 del quarto mese dopo la fine dell\'anno fiscale, salvo proroga. Verificala sulle istruzioni IRS dell\'anno.' })] },
                { id: 'part-1', form: '5472', title: 'Parte I — Reporting corporation (la LLC)', tables: [], fields: [
                    f('Name of reporting corporation', t.legal_name || co.name), f('EIN', t.ein), f('Address — street', addr1), f('Address — city, state, ZIP', addr2), f('Country', t.country),
                    f('Principal business activity', t.business_activity), f('Principal business activity code (6 cifre)', t.business_activity_code), f('Country of incorporation', 'United States'), f('State of incorporation', t.state_of_formation),
                    f('Reference ID number', t.reference_id, { optional: true, hint: 'Lo stesso ogni anno. È facoltativo: se non lo hai usato mai, lascia vuoto.' }),
                    f('Total assets (fine anno)', null, { manual: true, hint: 'Numbers non lo tiene: va preso dal saldo del conto a fine anno più eventuali altre attività.' }),
                    f('Total number of Forms 5472 filed', null, { manual: true, hint: 'Un modulo per ogni parte correlata estera: con un solo proprietario di solito è 1.' })] },
                { id: 'part-2', form: '5472', title: 'Parte II — 25% foreign shareholder (il proprietario)', tables: [], fields: ownerFields().concat([f('Ownership percentage', (t.ownership_percent || 100) + '%')]) },
                { id: 'part-3', form: '5472', title: 'Parte III — Related party (parte correlata)', intro: 'Con un solo proprietario estero la parte correlata è lo stesso proprietario della Parte II.', tables: [], fields: ownerFields() },
                { id: 'part-4', form: '5472', title: 'Parte IV — Operazioni monetarie col proprietario (in USD)', intro: 'Totali dell\'anno e dettaglio. In quale riga del modulo vadano i conferimenti e le distribuzioni lo dicono le istruzioni IRS dell\'anno: qui trovi le cifre pronte. Se ci sono stati pagamenti con altre società dello stesso proprietario, sono anch\'esse parti correlate: Numbers non le distingue, controllale a mano.',
                    fields: [f('Conferimenti di capitale ricevuti (contributions) — totale USD', T.contributions.toFixed(2)), f('Distribuzioni pagate al proprietario (distributions) — totale USD', T.distributions.toFixed(2)), f('Prestiti ricevuti dal proprietario — totale USD', T.loans_received.toFixed(2)), f('Prestiti restituiti al proprietario — totale USD', T.loans_repaid.toFixed(2))],
                    tables: [{ id: 'contributions', title: 'Conferimenti (versamenti in LLC)', columns: cols, rows: rows(reg.contributions), total: T.contributions }, { id: 'distributions', title: 'Distribuzioni (prelievi)', columns: cols, rows: rows(reg.distributions), total: T.distributions }, { id: 'loans_received', title: 'Prestiti ricevuti dal proprietario', columns: cols, rows: rows(reg.loans_received), total: T.loans_received }, { id: 'loans_repaid', title: 'Prestiti restituiti al proprietario', columns: cols, rows: rows(reg.loans_repaid), total: T.loans_repaid }] },
                { id: 'fx', form: null, title: 'Cambi usati e fonte', intro: fxRows.length ? 'Cambi applicati ai movimenti sopra.' : 'Nessun cambio: nessun movimento col proprietario in quest\'anno.', fields: [],
                    tables: fxRows.length ? [{ id: 'fx', title: 'Tabella dei cambi', columns: [{ key: 'currency', label: 'Valuta', kind: 'text' }, { key: 'fx_rate', label: 'Cambio (1 valuta = x USD)', kind: 'rate' }, { key: 'fx_rate_date', label: 'Data del cambio', kind: 'date' }, { key: 'fx_source_label', label: 'Fonte', kind: 'text' }, { key: 'movements', label: 'Movimenti', kind: 'int' }, { key: 'original_total', label: 'Totale originale', kind: 'money' }, { key: 'base_total', label: 'Totale USD', kind: 'money' }], rows: fxRows }] : [] }
            ]
        };
    }
    const wiseMock = {
        configured: true, changed: 0, directSend: params.get('nodirect') !== '1',
        balances: [{ currency: 'USD', amount: 12480 }, { currency: 'EUR', amount: 3210.5 }, { currency: 'GBP', amount: 0 }],
        recipients: [
            { id: 5, name: 'Maria Rossi', currency: 'EUR', country: 'IT', type: 'iban', account: 'IT60 •••• 3456', label: 'Assistente', withdrawal: 'half' },
            { id: 6, name: 'Blue Frame Video Ltd', currency: 'USD', country: 'US', type: 'aba', account: '•••• 6789', label: 'Video editor' },
            { id: 8, name: 'Maria Rossi', currency: 'EUR', country: 'LT', type: 'iban', account: 'LT43 •••• 3594', label: 'Assistente – conto Revolut', withdrawal: 'all' },
            { id: 7, name: 'Studio Eridano di Marco Bianchi e Associati', currency: 'EUR', country: 'IT', type: 'iban', account: 'IT12 •••• 9012' }
        ],
        payments: [
            { id: 3, recipient_name: 'Maria Rossi', recipient_label: 'Assistente', target_amount: '350.00', target_currency: 'EUR', source_amount: '350.62', source_currency: 'EUR', fee: '0.62', reference: 'Compenso ottobre', category: 'Personale', status: 'incoming_payment_waiting', state: 'waiting', status_label: 'Da confermare su Wise', expense_id: null, created_at: dayOffset(0) },
            { id: 2, recipient_name: 'Blue Frame Video Ltd', target_amount: '420.00', target_currency: 'USD', source_amount: '420.00', source_currency: 'USD', fee: '0.39', reference: 'Montaggi settembre', category: 'Marketing', status: 'outgoing_payment_sent', state: 'paid', status_label: 'Inviato', expense_id: 41, created_at: dayOffset(-13) },
            { id: 1, recipient_name: 'Studio Eridano di Marco Bianchi e Associati', target_amount: '350.00', target_currency: 'EUR', source_amount: '350.62', source_currency: 'EUR', fee: '0.62', reference: '', category: 'Consulenze', status: 'cancelled', state: 'cancelled', status_label: 'Annullato', expense_id: null, created_at: dayOffset(-29) }
        ]
    };
    const tables = { customers, invoices, expenses: liveExpenses, reminders, 'expense-notes': expenseNotes, notes, recurring };
    // Dati della seconda azienda (in dollari): cifre in USD; la cifra scritta in euro tiene il cambio salvato.
    const tables2 = {
        customers: [{ id: 21, name: 'Harbor Labs Inc', address: '1 Main St, Austin TX', vat_number: '' }],
        invoices: [
            { id: 201, invoice_number: 1, invoice_date: monthDay(0, 2), customer_id: 21, total: 4800, currency: 'USD', items: [{ description: 'Retainer', amount: 4800 }] },
            { id: 202, invoice_number: 2, invoice_date: monthDay(0, 4), customer_id: 21, total: 1000, currency: 'EUR', base_total: 1100, fx_rate: 1.1, fx_rate_date: monthDay(0, 4), fx_source: 'ECB via Frankfurter', items: [{ description: 'Workshop', amount: 1000 }] }
        ].filter(i => i.invoice_date <= iso(today)),
        expenses: [
            { id: 701, expense_date: monthDay(0, 1), description: 'Registered agent', category: 'Ufficio', amount: 125, currency: 'USD' },
            { id: 702, expense_date: monthDay(0, 3), description: 'Dominio oakstonethirteen.com', category: 'Software', amount: 22, currency: 'EUR', amount_original: 20, fx_rate: 1.1, fx_rate_date: monthDay(0, 3), fx_source: 'ECB via Frankfurter' },
            { id: 703, expense_date: monthDay(1, 12), description: 'Mercury fee', category: 'Banca', amount: 35, currency: 'USD' }
        ].filter(e => e.expense_date <= iso(today)),
        reminders: [], notes: [], recurring: oakRecurring,
        // Rimborsi finti di Oakstone: due in fattura 201 (uno senza ricevuta), uno libero, uno con ricevute troppo pesanti.
        'expense-notes': [
            { id: 301, description: 'Dominio oakstonethirteen.com', amount: 22, action_type: 'invoice', customer_name: 21, date: monthDay(0, 3), completed: true, invoice_id: 201, receipts_count: 2 },
            { id: 302, description: 'Hosting Render', amount: 14, action_type: 'invoice', customer_name: 21, date: monthDay(0, 3), completed: true, invoice_id: 201, receipts_count: 0 },
            { id: 303, description: 'Volo Austin', amount: 310, action_type: 'reimburse', customer_name: 21, date: monthDay(0, 2), completed: false, invoice_id: null, receipts_count: 1 },
            { id: 304, description: 'Stampe fiera', amount: 90, action_type: 'reimburse', customer_name: 21, date: monthDay(0, 1), completed: false, invoice_id: null, receipts_count: 2 }
        ]
    };
    tables2.customers[0].email = 'ap@harborlabs.example';
    // Ricevute finte (note id → [{ id, filename, size }]); i file sono byte vuoti della misura giusta.
    const mockReceipts = {
        1: [{ id: 11, filename: 'biglietto-volo.pdf', size: 200000 }, { id: 12, filename: 'carta d\'imbarco.jpg', size: 90000 }],
        3: [{ id: 31, filename: 'taxi.jpg', size: 60000 }],
        301: [{ id: 3011, filename: 'fattura-dominio.pdf', size: 120000 }, { id: 3012, filename: 'scontrino.jpg', size: 340000 }],
        303: [{ id: 3031, filename: 'scontrino.jpg', size: 800000 }],
        304: [{ id: 3041, filename: 'foto-1.jpg', size: 4800000 }, { id: 3042, filename: 'foto-2.jpg', size: 4800000 }]
    };
    tables2.invoices.forEach(inv => { inv.paid = false; inv.paid_date = null; });
    tables2.invoices.push({ id: 203, invoice_number: 3, invoice_date: monthDay(1, 10), customer_id: 21, total: 4800, currency: 'USD', paid: true, paid_date: monthDay(1, 24), items: [{ description: 'Retainer', amount: 4800 }] });
    const reminderSkips = {}; let reminderSkipId = 0; // promemoria fatture, per azienda
    const taxProfiles = {};   // per azienda, in memoria
    const auditMock = [
        { id: 9, company_id: 2, user_id: 1, actor: 'user', entity: 'invoice', entity_id: 202, action: 'create', before_data: null, after_data: { id: 202, invoice_number: 2, total: '1000.00', currency: 'EUR', base_total: '1100.00', fx_rate: '1.100000' }, created_at: new Date(Date.now() - 3600e3).toISOString() },
        { id: 8, company_id: 2, user_id: 1, actor: 'user', entity: 'expense', entity_id: 702, action: 'update', before_data: { id: 702, description: 'Dominio', amount: '11.00', amount_original: '10.00' }, after_data: { id: 702, description: 'Dominio oakstonethirteen.com', amount: '22.00', amount_original: '20.00' }, created_at: new Date(Date.now() - 7200e3).toISOString() },
        { id: 7, company_id: 2, user_id: 1, actor: 'user', entity: 'expense', entity_id: 650, action: 'delete', before_data: { id: 650, description: 'Prova' }, after_data: { id: 650, description: 'Prova', deleted_at: new Date().toISOString() }, created_at: new Date(Date.now() - 86400e3).toISOString() },
        { id: 6, company_id: 2, user_id: null, actor: 'system:recurring', entity: 'expense', entity_id: 640, action: 'create', before_data: null, after_data: { id: 640, description: 'Vercel', amount: '20.00', currency: 'USD' }, created_at: new Date(Date.now() - 2 * 86400e3).toISOString() },
        { id: 5, company_id: 2, user_id: 1, actor: 'user', entity: 'tax_profile', entity_id: 2, action: 'create', before_data: null, after_data: { legal_name: 'Oakstone Thirteen LLC', ein: '12-3456789', ownership_percent: 100 }, created_at: new Date(Date.now() - 3 * 86400e3).toISOString() }
    ];
    const empty = params.get('empty') === '1';
    const noCompany = params.get('nocompany') === '1';
    let failLoad = params.get('failload') === '1'; // ?failload=1: il primo caricamento non riesce, «Riprova» sì
    let madeId = 9000;
    const json = body => Promise.resolve(new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } }));

    const realFetch = window.fetch.bind(window);
    window.fetch = function (url, opts) {
        const u = String(url);
        if (!u.startsWith(API)) return realFetch(url, opts);
        const method = (opts && opts.method) || 'GET';
        const path = u.slice(API.length).split('?')[0];
        // Spunta «Pagata», come il server: senza data vale oggi.
        const paidM = path.match(/^\/invoices\/(\d+)\/paid$/);
        if (paidM && method === 'PUT') {
            const b = JSON.parse(opts.body || '{}');
            const inv = invoices.concat(tables2.invoices).find(i => i.id === Number(paidM[1]));
            if (!inv) return Promise.resolve(new Response('{"error":"Fattura non trovata"}', { status: 404 }));
            inv.paid_date = b.paid ? (b.paid_date || (inv.paid ? inv.paid_date : iso(today))) : null;
            inv.paid = b.paid;
            return json(Object.assign({}, inv));
        }
        if (method === 'POST' && /\/accounts\/move$/.test(path)) {
            const b = JSON.parse(opts.body || '{}');
            return json({ expenses: 3, rules: 2, to: b.to });
        }
        // Posta in sola lettura: ?noinbox=1 la nasconde, ?inboxerr=1 mostra l'errore della casella.
        if (/\/inbox$/.test(path)) return json(params.get('noinbox') === '1' ? { enabled: false, address: null } : { enabled: true, address: 'info@oakstonethirteen.com' });
        if (/\/inbox\/unread$/.test(path)) return json(params.get('nounread') === '1' ? { count: 0, uids: [] } : { count: 3, uids: [2000, 1999, 1997] });
        if (/\/inbox\/folders$/.test(path)) {
            if (params.get('inboxerr') === '1') return Promise.resolve(new Response(JSON.stringify({ error: 'La casella ha rifiutato utente o password: controlla IMAP_USER e IMAP_PASS su Render.' }), { status: 502, headers: { 'Content-Type': 'application/json' } }));
            return json({ folders: [{ path: 'INBOX', name: 'INBOX' }, { path: 'Sent', name: 'Inviata' }, { path: 'Spam', name: 'Spam' }] });
        }
        if (/\/inbox\/messages$/.test(path)) {
            const page = Number(new URLSearchParams(u.split('?')[1] || '').get('page') || 0);
            // «Inviata» risponde tardi, per vedere due cartelle scelte una dopo l'altra; «Spam» sta in una pagina sola.
            const folder = new URLSearchParams(u.split('?')[1] || '').get('folder');
            if (folder !== 'INBOX') {
                const few = json({ folder, page: 0, total: 3, hasMore: false, messages: [1, 2, 3].map(i => ({ uid: 2000 - i, subject: `${folder}: messaggio ${i}`, from: 'Mario Rossi <mario@esempio.it>', date: new Date().toISOString(), seen: true })) });
                return folder === 'Sent' ? new Promise(r => setTimeout(r, 2000)).then(() => few) : few;
            }
            const msgs = Array.from({ length: 25 }, (_, i) => ({ uid: 2000 - page * 25 - i, subject: i === 0 ? 'Benvenuto in Oakstone Thirteen' : `Messaggio di prova ${i + 1} con un oggetto un po\u2019 lungo per vedere come va a capo su schermo piccolo`, from: i % 3 ? 'Mario Rossi <mario@esempio.it>' : 'Business Identity <support@businessidentity.llc>', date: new Date(Date.now() - (page * 25 + i) * 3600e3 * 7).toISOString(), seen: i % 4 === 0, size: 4000 }));
            return json({ folder: 'INBOX', page, total: 61, messages: msgs, hasMore: page < 2 });
        }
        if (/\/inbox\/messages\/\d+$/.test(path)) {
            const imgs = u.indexOf('images=1') >= 0;
            const uid = Number(path.split('/').pop());
            // Gli uid dispari sono email di solo testo.
            if (uid % 2) return json({ uid, subject: 'Email di solo testo', from: ['Mario Rossi <mario@esempio.it>'], to: ['info@oakstonethirteen.com'], cc: [], references: [], html: '', text: 'Ciao,\nquesto messaggio non ha una versione HTML.\n\nMario', imagesBlocked: false, attachments: [] });
            return json({ uid: 2000, folder: 'INBOX', subject: 'Benvenuto in Oakstone Thirteen', from: ['Business Identity <support@businessidentity.llc>'], to: ['info@oakstonethirteen.com', 'socio@esempio.it'], cc: [], replyTo: 'Business Identity <support@businessidentity.llc>', messageId: '<abc123@businessidentity.llc>', references: [], date: new Date().toISOString(),
                html: '<h2>Benvenuto!</h2><p>La tua LLC è pronta. Ecco i documenti: <a href="https://esempio.it/doc" target="_blank" rel="noopener noreferrer nofollow">apri</a>.</p>' + (imgs ? '<p>[qui ci sarebbe un\u2019immagine remota]</p>' : '<p>[immagine bloccata]</p>'),
                text: '', imagesBlocked: !imgs, attachments: [{ filename: 'EIN-letter.pdf', size: 84000, contentType: 'application/pdf' }] });
        }
        if (method === 'POST' && /\/inbox\/send$/.test(path)) { window.__lastSend = JSON.parse(opts.body || '{}'); return json({ ok: true, savedToSent: true }); }
        if (method === 'POST' && /\/inbox\/messages\/\d+\/(seen|move|delete)$/.test(path)) { (window.__inboxCalls = window.__inboxCalls || []).push(path.split('/').slice(-1)[0] + ':' + (opts.body || '')); return json({ ok: true }); }

        // Promemoria «fatture da fare»: i clienti tolti, in memoria e per azienda (come il server).
        const remM = path.match(/^\/companies\/(\d+)\/invoice-reminders(?:\/skips(?:\/(\d+))?)?$/);
        if (remM) {
            const co = remM[1];
            const list = reminderSkips[co] = reminderSkips[co] || [];
            if (method === 'GET') return json({ month: iso(today).slice(0, 7), skips: list });
            if (method === 'POST') {
                const b = JSON.parse(opts.body || '{}');
                const same = list.find(x => x.customer_id === b.customer_id && (x.month || '*') === (b.month || '*'));
                if (same) return json(same);
                const row = { id: ++reminderSkipId, company_id: Number(co), customer_id: b.customer_id, month: b.month || null };
                list.push(row);
                return json(row);
            }
            if (method === 'DELETE') {
                const i = list.findIndex(x => x.id === Number(remM[2]));
                if (i < 0) return Promise.resolve(new Response('{"error":"Non trovato"}', { status: 404 }));
                return json(list.splice(i, 1)[0]);
            }
        }
        // Pacchetto 5472 (anteprima): stessa forma della risposta del server, calcolata su dati finti. Scaling Catalyst (1) → 404.
        const packM = path.match(/^\/companies\/(\d+)\/form-5472-pack$/);
        if (packM) {
            const co = companies.find(c => String(c.id) === packM[1]);
            if (!co || !co.compliance_enabled) return Promise.resolve(new Response(JSON.stringify({ error: 'Funzione non attiva per questa azienda' }), { status: 404, headers: { 'Content-Type': 'application/json' } }));
            if (params.get('packerr') === '1') return Promise.resolve(new Response(JSON.stringify({ error: 'Errore nel calcolo del pacchetto 5472' }), { status: 500, headers: { 'Content-Type': 'application/json' } }));
            const q = new URLSearchParams(u.split('?')[1] || '');
            return json(packMock(co, Number(q.get('year')) || 2026));
        }
        // Pagina Wise (registro movimenti): ?noledger=1 la mostra non collegata, ?ledgererr=1 un rifiuto di Wise.
        const ledM = path.match(/^\/companies\/(\d+)\/wise-ledger\/(.+)$/);
        if (ledM) {
            const sub = ledM[2];
            const err = (status, error) => Promise.resolve(new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json' } }));
            if (sub === 'status') {
                if (params.get('noledger') === '1') return json({ available: false, reason: 'no_wise', company_name: 'Oakstone Thirteen', base_currency: 'USD', needs: { token_var: 'WISE_API_TOKEN_' + ledM[1], profile_var: 'WISE_PROFILE_ID_' + ledM[1] } });
                return json({ available: true, base_currency: 'USD', fiscal_year_end: '12-31', current_year: 2026, years: [2026, 2025], count: ledger.length,
                    last_imported_at: new Date().toISOString(), sync: params.get('ledgererr') === '1' ? { error: 'Wise non lascia leggere i movimenti del conto da Numbers: serve la verifica extra (autenticazione forte), che un token personale non può dare.' } : null, classes: ledgerClasses });
            }
            if (method === 'POST' && sub === 'sync') return params.get('ledgererr') === '1' ? err(502, 'Wise non lascia leggere i movimenti del conto da Numbers: serve la verifica extra (autenticazione forte), che un token personale non può dare.') : json({ added: 0, skipped: 0 });
            if (sub.indexOf('movements') === 0 && method === 'GET') {
                const q = new URLSearchParams(u.split('?')[1] || '');
                const names = new Set(ledgerOwners.map(o => o.name.toLowerCase()));
                let rows = (ledM[1] === '2' ? ledger : []).filter(m => String(m.day).slice(0, 4) === q.get('year')).map(m => ledgerRow(m, names));
                if (q.get('unclassified') === '1') rows = rows.filter(r => !r.effective.key);
                return json({ base_currency: 'USD', total: rows.length, items: rows });
            }
            const cl = sub.match(/^movements\/(\d+)\/classify$/);
            if (cl && method === 'PUT') {
                const m = ledger.find(x => x.id === Number(cl[1]));
                const b = JSON.parse((opts && opts.body) || '{}');
                m.class = b.class || null;
                return json(ledgerRow(m, new Set(ledgerOwners.map(o => o.name.toLowerCase()))));
            }
            if (sub === 'owner-names' && method === 'GET') return json({ names: ledgerOwners });
            if (sub === 'owner-names' && method === 'POST') { const b = JSON.parse(opts.body || '{}'); ledgerOwners.push({ id: ledgerOwners.length + 1, name: b.name.trim() }); return json({ created: true, names: ledgerOwners }); }
            const dn = sub.match(/^owner-names\/(\d+)$/);
            if (dn && method === 'DELETE') { ledgerOwners = ledgerOwners.filter(o => o.id !== Number(dn[1])); return json({ names: ledgerOwners }); }
            if (sub.indexOf('owner-register') === 0 || sub.indexOf('owner-loans') === 0) {
                const year = Number((sub.match(/(\d{4})/) || [])[1] || new URLSearchParams(u.split('?')[1] || '').get('year'));
                if (method === 'PUT') { const b = JSON.parse(opts.body || '{}'); const f = v => v === '' || v == null ? null : parseFloat(String(v).replace(',', '.')); ledgerLoan = { opening_balance: f(b.opening_balance), closing_balance: f(b.closing_balance), interest: f(b.interest) }; }
                return json(ledgerRegister(year));
            }
        }
        if (/\/wise\/enabled$/.test(path)) return json({ enabled: params.get('nowise2') !== '1' });
        // Compensi personali (prelievi che contano): date in ottobre solo per vederli in anteprima.
        if (/\/withdrawals$/.test(path)) {
            return json({ start_month: '2026-11', items: [
                { date: dayOffset(-2).slice(0, 10), transfer_id: '12', name: 'Assistente – conto Revolut', amount_eur: 1500, share: 1, counted_eur: 1500 },
                { date: dayOffset(-9).slice(0, 10), transfer_id: '11', name: 'Affitto', amount_eur: 800, share: 0.5, counted_eur: 400 }
            ] });
        }
        // Pagamenti (Wise): ?nowise=1 mostra la pagina non collegata, ?wiseerr=1 l'errore.
        if (/\/wise$/.test(path)) {
            if (params.get('wiseerr') === '1') return Promise.resolve(new Response(JSON.stringify({ error: 'Wise non riconosce il token: è sbagliato, scaduto o cancellato.' }), { status: 502, headers: { 'Content-Type': 'application/json' } }));
            return json(params.get('nowise') === '1' ? { configured: false } : params.get('nowise2') === '1' ? { configured: false, otherCompany: true } : wiseMock);
        }
        // Invio con PIN: il PIN giusto nell'anteprima è 0000 (?pinlock=1 simula troppi tentativi).
        if (method === 'POST' && /\/wise\/payments(\/\d+\/send)?$/.test(path)) {
            const b = JSON.parse((opts && opts.body) || '{}');
            const wants = /\/send$/.test(path) || b.send === true;
            const fail = (status, error) => Promise.resolve(new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json' } }));
            if (wants && params.get('pinlock') === '1') return fail(429, 'Troppi PIN sbagliati: l\'invio è fermo, riprova tra 15 minuti.');
            if (wants && String(b.pin) !== '0000') return fail(400, 'PIN sbagliato.');
            if (wants && params.get('wisefail') === '1') return fail(422, 'Il saldo Wise non basta per questo bonifico. Il bonifico è stato preparato ma non è partito: lo trovi in lista, puoi riprovare con il PIN o confermarlo dall\'app di Wise.');
            return json({ id: 777, ok: true });
        }
        if (/\/wise\/quote$/.test(path)) {
            const b = JSON.parse((opts && opts.body) || '{}');
            const usd = b.sourceCurrency === 'USD';
            return json({ id: 'q-1', sourceCurrency: b.sourceCurrency, sourceAmount: Math.round(b.amount * (usd ? 109 : 100) + 62) / 100, targetCurrency: 'EUR', targetAmount: b.amount, fee: 0.62, rate: usd ? 0.92 : 1, delivery: null });
        }
        // Email: ?nomail=1 mostra la casella non collegata.
        if (/\/email$/.test(path)) return json(params.get('nomail') === '1' ? { configured: false, from: null, copyToOwner: false, sent: [] } : mailMock);
        // Logo dell'azienda: il file caricato diventa un data URL, come fa il server (che in più ripulisce gli SVG).
        const logoM = path.match(/^\/companies\/(\d+)\/logo$/);
        if (logoM) {
            const co = companies.find(c => String(c.id) === logoM[1]);
            const col = /kind=invoice/.test(u) ? 'logo_invoice' : 'logo';
            if (method === 'DELETE') { co[col] = null; return json(co); }
            const file = opts.body && opts.body.get && opts.body.get('file');
            return new Promise(res => {
                const r = new FileReader();
                r.onload = () => { co[col] = String(r.result).replace(/^data:[^;,]*/, /\.png$/i.test(file.name) ? 'data:image/png' : 'data:image/svg+xml'); res(json(co)); };
                r.readAsDataURL(file);
            });
        }
        // Dati fiscali: si salvano in memoria, per azienda. L'EIN deve avere il formato giusto, come sul server.
        const taxM = path.match(/^\/companies\/(\d+)\/tax-profile$/);
        if (taxM) {
            const id = taxM[1];
            const co = companies.find(c => String(c.id) === id);
            if (method === 'PUT') {
                const b = JSON.parse(opts.body || '{}');
                if (b.ein && !/^\d{2}-?\d{7}$/.test(b.ein)) return Promise.resolve(new Response(JSON.stringify({ error: 'L\'EIN ha 9 cifre, nel formato 12-3456789.' }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
                const prev = taxProfiles[id] || { legal_name: co.name, ein: null, fiscal_year_end: '12-31', country: 'US', ownership_percent: 100 };
                taxProfiles[id] = Object.assign({}, prev, b, { ein: b.ein ? b.ein.replace(/^(\d{2})-?(\d{7})$/, '$1-$2') : null, ownership_percent: Number(b.ownership_percent || 100) });
                delete taxProfiles[id].confirm_reference_id_change;
                return json({ exists: true, base_currency: co.base_currency, profile: taxProfiles[id] });
            }
            const exists = !!taxProfiles[id];
            return json({ exists, base_currency: co.base_currency, profile: taxProfiles[id] || { legal_name: co.name, ein: /^\d{2}-\d{7}$/.test(co.tax_id || '') ? co.tax_id : null, fiscal_year_end: '12-31', country: 'US', ownership_percent: 100 } });
        }
        const baseM = path.match(/^\/companies\/(\d+)\/base-currency$/);
        if (baseM && method === 'PUT') {
            const co = companies.find(c => String(c.id) === baseM[1]);
            co.base_currency = JSON.parse(opts.body || '{}').base_currency || co.base_currency;
            return json(co);
        }
        if (/^\/companies\/\d+\/audit$/.test(path)) {
            const q = new URLSearchParams(u.split('?')[1] || '');
            const ent = q.get('entity');
            return json(path.includes('/companies/2/') ? auditMock.filter(a => !ent || a.entity === ent) : []);
        }
        // Elenchi in memoria: creare, modificare ed eliminare si vede. Come il server: un rimborso salvato senza invoice_id
        // si stacca dalla fattura e perde la spesa collegata, il mese di partenza di una ricorrente non cambia, la voce di
        // una ricorrente rinasce, le ricevute sopra i 5 MB non passano.
        const LISTS = 'customers|invoices|expenses|reminders|notes|expense-notes|recurring';
        const upM = path.match(/^\/expense-notes\/(\d+)\/receipts$/);
        if (upM && method === 'POST') {
            const files = opts.body.getAll('files');
            if (files.some(f => f.size > 5 * 1024 * 1024)) return Promise.resolve(new Response('{"error":"File too large"}', { status: 400 }));
            const note = tables['expense-notes'].concat(tables2['expense-notes']).find(n => n.id === Number(upM[1]));
            if (note) note.receipts_count = (note.receipts_count || 0) + files.length;
            return json([]);
        }
        const newM = path.match(new RegExp(`^/companies/([12])/(${LISTS})$`));
        if (newM && method === 'POST') {
            const row = Object.assign({ id: madeId++ }, JSON.parse(opts.body || '{}'));
            (newM[1] === '2' ? tables2 : tables)[newM[2]].push(row);
            return json(row);
        }
        const oneM = path.match(new RegExp(`^/(${LISTS})/(\\d+)(/stop)?$`));
        const home = oneM && [tables, tables2].find(t => t[oneM[1]].some(x => x.id === Number(oneM[2])));
        if (home && method !== 'GET') {
            const list = home[oneM[1]], row = list.find(x => x.id === Number(oneM[2])), b = JSON.parse(opts.body || '{}');
            const drop = (from, test) => { for (let i = from.length - 1; i >= 0; i--) if (test(from[i])) from.splice(i, 1); };
            if (oneM[3]) { row.end_period = iso(today).slice(0, 7); return json(row); }
            if (method === 'DELETE') {
                const reborn = String(row.auto_source || '').startsWith('rule:') && home.recurring.some(r => 'rule:' + r.id === row.auto_source);
                if (!reborn) drop(list, x => x === row);
                return json({ ok: true });
            }
            if (oneM[1] === 'recurring') delete b.start_period;
            if (oneM[1] === 'expense-notes') b.invoice_id = b.invoice_id != null ? b.invoice_id : null;
            Object.assign(row, b);
            ['expense_date', 'invoice_date'].forEach(k => { if (row[k] && b.date) row[k] = b.date; });
            if (oneM[1] === 'expense-notes') {
                drop(home.expenses, x => x.expense_note_id === row.id);
                if (row.completed && row.invoice_id) home.expenses.push({ id: madeId++, date: row.date, description: `Spese rimborsate - ${row.description}`, category: 'Rimborso fatturato', amount: row.amount, expense_note_id: row.id });
            }
            return json(row);
        }
        if (failLoad && /\/expenses$/.test(path)) { failLoad = false; return Promise.resolve(new Response('{"error":"Errore nel recupero spese"}', { status: 500 })); }
        if (method !== 'GET') return json({ id: 999, ok: true });
        if (path === '/companies') return json(noCompany ? [] : companies);
        const m = path.match(/^\/companies\/([^/]+)\/([a-z-]+)$/);
        if (m && m[1] === '2' && tables2[m[2]]) return json(tables2[m[2]]);
        // La terza azienda è nuova: niente clienti, fatture, spese né scadenze.
        if (m && m[1] === '3' && tables[m[2]]) return json([]);
        if (m && tables[m[2]]) return json(empty ? [] : tables[m[2]]);
        const noteRcpt = path.match(/^\/expense-notes\/(\d+)\/receipts$/);
        if (noteRcpt && mockReceipts[noteRcpt[1]]) return json(mockReceipts[noteRcpt[1]].map(r => ({ id: r.id, filename: r.filename, size_bytes: r.size })));
        const oneRcpt = path.match(/^\/receipts\/(\d+)$/);
        if (oneRcpt) {
            const r = [].concat(...Object.values(mockReceipts)).find(x => String(x.id) === oneRcpt[1]);
            if (r) return Promise.resolve(new Response(new Blob([new Uint8Array(r.size)], { type: /\.pdf$/.test(r.filename) ? 'application/pdf' : 'image/jpeg' }), { status: 200 }));
        }
        if (/\/receipts$/.test(path)) return json([{ id: 1, filename: 'ricevuta-volo.pdf', size_bytes: 184320 }, { id: 2, filename: 'carta-imbarco.png', size_bytes: 92160 }]);
        return json([]);
    };

    // ?slow=1 fa aspettare ogni risposta un secondo e mezzo (?slow=4000 per dirlo in millisecondi).
    const wait = params.get('slow') === '1' ? 1500 : Number(params.get('slow')) || 0;
    if (wait) { const quick = window.fetch; window.fetch = (u, o) => new Promise(r => setTimeout(r, wait)).then(() => quick(u, o)); }

    // Il token finto vive solo finché la pagina è aperta.
    localStorage.setItem('token', 'preview');
    localStorage.setItem('currentCompanyId', params.get('co') || '1'); // ?co=2 apre Oakstone
    window.addEventListener('pagehide', () => {
        localStorage.removeItem('token');
        localStorage.removeItem('currentCompanyId');
    });

    // Stato iniziale da indirizzo: ?s=invoices, ?modal=invoice, ?confirm=1, ?toast=1
    document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
        const s = params.get('s');
        if (s) {
            const btn = [...document.querySelectorAll('.sidebar-nav-item')].find(b => (b.getAttribute('onclick') || '').includes("'" + s + "'"));
            if (btn) showSection(s, btn);
        }
        const openers = {
            invoice: 'openInvoiceModal', expense: 'openExpenseModal', recurring: 'openRecurringModal',
            reminder: 'openReminderModal', note: 'openNoteModal', customer: 'openCustomerModal',
            company: 'openCompanyModal', refund: 'openExpenseNoteModal', settings: 'openCompanySettings',
            wiserecipient: 'openWiseRecipientModal', wiselabels: 'openWiseLabelsModal', wisesend: '__wisesend'
        };
        if (params.get('modal') === 'wisesend' && typeof window.openWiseSend === 'function') window.openWiseSend(3);
        const opener = openers[params.get('modal')];
        if (opener && typeof window[opener] === 'function') window[opener]();
        if (params.get('confirm') === '1') showConfirm('Questa azione non si può annullare.');
        if (params.get('toast') === '1') {
            showToast('Fattura salvata', 'success');
            showToast('Errore di rete', 'error');
            showToast('Seleziona un cliente', 'info');
        }
    }, 600));
})();
