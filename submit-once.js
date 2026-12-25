// Numbers — un modulo si salva una volta sola.
// Finché il salvataggio è in corso il tasto resta spento e un secondo invio non parte: con un doppio Invio
// la stessa spesa finiva scritta due volte.
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.SubmitOnce = api;
})(typeof self !== 'undefined' ? self : this, function () {

    // handler: la funzione che salva. Il modulo si riaccende quando finisce, anche se va in errore.
    function bind(form, handler) {
        let busy = false;
        form.addEventListener('submit', async function (e) {
            e.preventDefault();
            if (busy) return;
            busy = true;
            const btn = form.querySelector('button[type="submit"]');
            if (btn) btn.disabled = true;
            try {
                await handler.call(form, e);
            } finally {
                busy = false;
                if (btn) btn.disabled = false;
            }
        });
    }

    return { bind };
});
