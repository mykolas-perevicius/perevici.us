// Shared helpers for the overlays (contact form, terminal, resume window)
const OPEN_OVERLAYS = '.contact-modal.active, .terminal-overlay.active, .word-modal-overlay:not(.closing)';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

export function isOverlayOpen() {
    return document.querySelector(OPEN_OVERLAYS) !== null;
}

// True when a key press belongs to the browser or a form field, not to a page shortcut
export function isReservedKeyPress(e) {
    return e.ctrlKey || e.metaKey || e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
}

// Move focus into an open overlay and keep Tab inside it.
// Returns a function that lets go and puts focus back where it was.
export function holdFocus(container, returnTo = document.activeElement) {
    const onKeydown = (e) => {
        if (e.key !== 'Tab') return;

        const items = Array.from(container.querySelectorAll(FOCUSABLE))
            .filter(el => el.getClientRects().length > 0);
        if (items.length === 0) {
            e.preventDefault();
            container.focus();
            return;
        }

        const first = items[0];
        const last = items[items.length - 1];
        const current = document.activeElement;
        const inside = current !== container && container.contains(current);

        if (e.shiftKey && (!inside || current === first)) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && (!inside || current === last)) {
            e.preventDefault();
            first.focus();
        }
    };

    container.focus({ preventScroll: true });
    document.addEventListener('keydown', onKeydown);

    return () => {
        document.removeEventListener('keydown', onKeydown);
        returnTo?.focus({ preventScroll: true });
    };
}
