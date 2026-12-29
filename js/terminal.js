// Terminal functionality
import { holdFocus, isOverlayOpen, isReservedKeyPress } from './overlay.js';

export function initTerminal() {
    const terminalOverlay = document.getElementById('terminalOverlay');
    const terminalBody = document.getElementById('terminalBody');

    if (!terminalOverlay || !terminalBody) return;

    let releaseFocus = null;

    function closeTerminal() {
        terminalOverlay.classList.remove('active');
        releaseFocus?.();
        releaseFocus = null;
    }

    // Toggle terminal
    window.toggleTerminal = () => {
        if (terminalOverlay.classList.contains('active')) {
            closeTerminal();
        } else if (!isOverlayOpen()) {
            terminalOverlay.classList.add('active');
            releaseFocus = holdFocus(terminalBody);
        }
    };

    // Close on outside click
    terminalOverlay.addEventListener('click', (e) => {
        if (e.target === terminalOverlay) {
            closeTerminal();
        }
    });

    // Terminal key listener
    document.addEventListener('keydown', (e) => {
        if (e.key === '`' && !isReservedKeyPress(e)) {
            e.preventDefault();
            window.toggleTerminal();
        }

        if (e.key === 'Escape' && terminalOverlay.classList.contains('active')) {
            closeTerminal();
        }
    });
}
