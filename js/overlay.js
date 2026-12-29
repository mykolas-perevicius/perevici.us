// Shared helpers for the overlays (contact form, terminal, resume window)
const OPEN_OVERLAYS = '.contact-modal.active, .terminal-overlay.active, .word-modal-overlay:not(.closing, .minimized)';
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';

export function isOverlayOpen() {
    return document.querySelector(OPEN_OVERLAYS) !== null;
}

// True when a key press belongs to the browser or a form field, not to a page shortcut
export function isReservedKeyPress(e) {
    return e.ctrlKey || e.metaKey || e.altKey ||
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName);
}

// Open overlays that hold focus; the last one is on top
const holds = [];

// Move focus into an open overlay and keep Tab inside it, until a newer overlay opens on top.
// Returns a function that lets go and puts focus back where it was.
export function holdFocus(container, returnTo = document.activeElement) {
    const hold = { container };
    holds.push(hold);
    container.focus({ preventScroll: true });

    return () => {
        const index = holds.indexOf(hold);
        if (index === -1) return;
        holds.splice(index); // with anything that was still open on top of it
        returnTo?.focus({ preventScroll: true });
    };
}

// Moves focus itself instead of only catching the ends: Safari's own Tab skips buttons and links
document.addEventListener('keydown', (e) => {
    const top = holds[holds.length - 1];
    if (e.key !== 'Tab' || !top || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();

    const items = Array.from(top.container.querySelectorAll(FOCUSABLE))
        .filter(el => el.getClientRects().length > 0);
    if (items.length === 0) {
        top.container.focus();
        return;
    }

    const current = items.indexOf(document.activeElement);
    const last = items.length - 1;
    const next = e.shiftKey
        ? items[current > 0 ? current - 1 : last]
        : items[current < last ? current + 1 : 0];
    next.focus();
    if (next.tagName === 'INPUT') next.select();
});
