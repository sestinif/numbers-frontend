// Numbers — i «?» che spiegano le funzioni (pagine Wise, Form 5472 e Activity).
// Un solo fumetto per tutta la pagina: col mouse compare passandoci sopra, dal telefono toccando il «?».
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else { root.Help = api; if (root.document) api.mount(root.document, root); }
})(typeof self !== 'undefined' ? self : this, function () {

    const TEXTS = {
        // Wise
        'wl-sync': 'Rilegge adesso il conto Wise di questa azienda e aggiunge i movimenti nuovi. Lo fa anche da solo quando apri la pagina.',
        'wl-year': 'L\'anno fiscale da guardare. Elenco e totali cambiano con lui.',
        'wl-unclassified': 'Movimenti che non hanno ancora un tipo. Finché ce ne sono, il registro può essere incompleto.',
        'wl-type': 'Dici a Numbers che cos\'è il movimento.\n• Conferimento: soldi del proprietario messi nell\'azienda.\n• Distribuzione: soldi dell\'azienda presi dal proprietario.\n• Prestito / Rimborso prestito: soldi che il proprietario presta e che poi riprende.\n• Entrata cliente: ti paga un cliente.\n• Spesa: l\'azienda paga un fornitore.\n• Commissione Wise: quello che si trattiene Wise.\n• Conversione: sposti soldi tra i tuoi saldi Wise.\n• Giroconto: sposti soldi tra Wise e un altro conto dell\'azienda, come Mercury.\nCarta, commissioni e conversioni si riconoscono da sole. I bonifici verso i tuoi conti e verso Mercury si riconoscono dai «Nomi beneficiari» della pagina Pagamenti.',
        'wl-register': 'I soldi passati tra te e l\'azienda nell\'anno, cioè quello che va dichiarato nel Form 5472. Si compila da solo con i tipi che dai ai movimenti.',
        'wl-owner': 'Scrivi il tuo nome come compare su Wise. I soldi che arrivano da quel nome diventano conferimenti, quelli che vanno a quel nome distribuzioni, anche sui movimenti già letti. Un tipo scelto a mano resta quello.',
        'wl-contributions': 'Soldi che il proprietario ha messo nell\'azienda, per esempio la ricarica del conto.',
        'wl-distributions': 'Soldi usciti dall\'azienda verso il proprietario.',
        'wl-loans-received': 'Soldi che il proprietario ha prestato all\'azienda e che si aspetta indietro. Si segnano a mano, dal tipo del movimento.',
        'wl-loans-repaid': 'Soldi che l\'azienda ha ridato al proprietario per un suo prestito.',
        'wl-loan-balances': 'Quanto l\'azienda ti doveva a inizio anno e a fine anno, più gli eventuali interessi. Si scrivono a mano. Se non ci sono prestiti, lascia vuoto.',
        // Form 5472
        'pk-year': 'L\'anno fiscale di cui prepari i dati.',
        'pk-tax': 'I dati fissi di azienda e proprietario (EIN, indirizzi, date). Si compilano una volta e si aggiornano se cambiano.',
        'pk-csv': 'Scarica tutti i dati di questa pagina in un file che si apre con Excel o Fogli, per esempio da girare al commercialista.',
        'pk-print': 'Stampa la pagina o la salva in PDF. Non invia niente al fisco: i moduli si compilano a mano.',
        'pk-checks': 'Cosa manca o va ricontrollato prima di ricopiare i dati nei moduli.',
        'pk-pro-forma-1120': 'Il modulo 1120 compilato solo nell\'intestazione: fa da copertina al Form 5472.',
        'pk-part-1': 'I dati della tua LLC.',
        'pk-part-2': 'I dati del proprietario straniero, cioè chi ha almeno il 25% dell\'azienda.',
        'pk-part-3': 'La «parte correlata», cioè chi ha fatto operazioni con l\'azienda. Con un solo proprietario sei sempre tu.',
        'pk-part-4': 'I totali dei soldi passati tra te e l\'azienda nell\'anno. Arrivano dal registro della pagina Wise.',
        'pk-fx': 'Come sono stati portati in dollari i movimenti fatti in un\'altra valuta, e da dove viene il cambio.',
        // Activity
        'activity': 'Lo storico di chi ha creato, modificato o eliminato cosa. Serve come prova in caso di controllo e non si può cambiare.'
    };

    // Il bottone «?» per una voce; stringa vuota se la voce non ha una spiegazione.
    function dot(key) {
        return TEXTS[key] ? `<button type="button" class="help-dot" data-help="${key}" aria-label="Che cos'è?">?</button>` : '';
    }

    function mount(doc, win) {
        let tip = null, owner = null, pinned = false;
        const dotOf = target => target && target.closest ? target.closest('.help-dot') : null;
        const canHover = () => win.matchMedia && win.matchMedia('(hover: hover)').matches;

        function hide() {
            if (!tip) return;
            tip.classList.remove('is-open');
            if (owner) owner.removeAttribute('aria-describedby');
            owner = null; pinned = false;
        }
        function show(button) {
            const text = TEXTS[button.dataset.help];
            if (!text) return;
            if (!tip) {
                tip = doc.createElement('div');
                tip.id = 'helpTip';
                tip.className = 'help-tip';
                tip.setAttribute('role', 'tooltip');
                doc.body.appendChild(tip);
            }
            if (owner && owner !== button) owner.removeAttribute('aria-describedby');
            owner = button;
            tip.textContent = text;
            button.setAttribute('aria-describedby', 'helpTip');
            // Sotto il «?», dentro lo schermo; se sotto non ci sta, sopra.
            const r = button.getBoundingClientRect();
            const w = tip.offsetWidth, h = tip.offsetHeight, gap = 8, edge = 12;
            const left = Math.max(edge, Math.min(r.left + r.width / 2 - w / 2, win.innerWidth - w - edge));
            const below = r.bottom + gap;
            const top = below + h > win.innerHeight - edge && r.top - gap - h > edge ? r.top - gap - h : below;
            tip.style.left = left + 'px';
            tip.style.top = top + 'px';
            tip.classList.add('is-open');
        }

        // In cattura: il «?» dentro un'intestazione o una scheda non deve far scattare altro.
        doc.addEventListener('click', e => {
            const button = dotOf(e.target);
            if (!button) { hide(); return; }
            e.preventDefault();
            e.stopPropagation();
            if (owner === button && pinned) { hide(); return; }
            show(button); pinned = true;
        }, true);
        doc.addEventListener('mouseover', e => { const b = dotOf(e.target); if (b && canHover() && !(pinned && owner === b)) { show(b); pinned = false; } });
        doc.addEventListener('mouseout', e => { if (dotOf(e.target) && canHover() && !pinned) hide(); });
        doc.addEventListener('focusin', e => { const b = dotOf(e.target); if (b && b.matches(':focus-visible')) show(b); });
        doc.addEventListener('focusout', e => { if (dotOf(e.target) === owner) hide(); });
        doc.addEventListener('keydown', e => { if (e.key === 'Escape') hide(); });
        win.addEventListener('scroll', hide, true);
        win.addEventListener('resize', hide);
    }

    return { TEXTS, dot, mount };
});
