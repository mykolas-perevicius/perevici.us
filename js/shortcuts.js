// Vim-style keyboard shortcuts (NO "?" modal)
import { isOverlayOpen, isReservedKeyPress } from './overlay.js';

export function initShortcuts() {
    let lastKeyTime = 0;
    let lastKey = '';
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

    document.addEventListener('keydown', (e) => {
        // Leave typing, browser shortcuts (Ctrl/Cmd+C, Ctrl/Cmd+P) and open overlays alone
        if (isReservedKeyPress(e) || isOverlayOpen()) {
            return;
        }

        const currentTime = Date.now();
        const timeDiff = currentTime - lastKeyTime;

        // Vim-style navigation
        if (e.key === 'j') {
            e.preventDefault();
            window.scrollBy({ top: 100, behavior });
        } else if (e.key === 'k') {
            e.preventDefault();
            window.scrollBy({ top: -100, behavior });
        } else if (e.key === 'g' && lastKey === 'g' && timeDiff < 500) {
            e.preventDefault();
            window.scrollTo({ top: 0, behavior });
        } else if (e.key === 'G' && e.shiftKey) {
            e.preventDefault();
            window.scrollTo({ top: document.body.scrollHeight, behavior });
        } else if (e.key === 'p') {
            e.preventDefault();
            document.getElementById('projects')?.scrollIntoView({ behavior });
        } else if (e.key === 'e') {
            e.preventDefault();
            document.getElementById('experience')?.scrollIntoView({ behavior });
        } else if (e.key === 'c') {
            e.preventDefault();
            document.getElementById('contact')?.scrollIntoView({ behavior });
        }

        lastKey = e.key;
        lastKeyTime = currentTime;
    });
}
