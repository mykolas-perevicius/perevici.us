// Swipe Gestures for Mobile Navigation
import { isOverlayOpen } from './overlay.js';

export function initSwipeGestures() {
    let touchStartX = 0;
    let touchStartY = 0;
    let touchEndX = 0;
    let touchEndY = 0;

    const minSwipeDistance = 50; // Minimum distance for a swipe
    const maxVerticalDistance = 100; // Max vertical movement to still count as horizontal swipe

    // Get all main sections
    const sections = Array.from(document.querySelectorAll('section[id]'));
    const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';

    // Last section that starts above the middle of the screen, or -1 in the hero
    // (sections are taller than a phone screen, so visible ratios don't work here)
    function getCurrentSectionIndex() {
        const middle = window.innerHeight / 2;
        return sections.filter(section => section.getBoundingClientRect().top <= middle).length - 1;
    }

    // Touch event handlers
    function handleTouchStart(e) {
        touchStartX = e.changedTouches[0].screenX;
        touchStartY = e.changedTouches[0].screenY;
    }

    function handleTouchEnd(e) {
        touchEndX = e.changedTouches[0].screenX;
        touchEndY = e.changedTouches[0].screenY;
        handleSwipe();
    }

    function handleSwipe() {
        const horizontalDistance = touchEndX - touchStartX;
        const verticalDistance = Math.abs(touchEndY - touchStartY);

        // Only process if it's a primarily horizontal swipe on the page itself
        if (verticalDistance > maxVerticalDistance ||
            verticalDistance > Math.abs(horizontalDistance) ||
            isOverlayOpen()) {
            return;
        }

        const currentSectionIndex = getCurrentSectionIndex();

        // Swipe left (next section)
        if (horizontalDistance < -minSwipeDistance) {
            navigateToSection(currentSectionIndex + 1, 'next');
        }

        // Swipe right (previous section)
        if (horizontalDistance > minSwipeDistance) {
            navigateToSection(currentSectionIndex - 1, 'prev');
        }
    }

    function navigateToSection(index, direction) {
        if (index < 0 || index >= sections.length) {
            return; // Out of bounds
        }

        const section = sections[index];
        section.scrollIntoView({
            behavior,
            block: 'start'
        });

        // Show visual feedback
        showSwipeFeedback(direction);
    }

    function showSwipeFeedback(direction) {
        // Create or get existing feedback element
        let feedback = document.getElementById('swipe-feedback');

        if (!feedback) {
            feedback = document.createElement('div');
            feedback.id = 'swipe-feedback';
            feedback.className = 'swipe-feedback';
            feedback.setAttribute('aria-hidden', 'true');
            document.body.appendChild(feedback);
        }

        // Set direction
        feedback.className = `swipe-feedback ${direction}`;
        feedback.textContent = direction === 'next' ? '→' : '←';

        // Remove after animation
        setTimeout(() => {
            feedback.className = 'swipe-feedback';
        }, 300);
    }

    // Add event listeners
    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Also handle modal swipe to close
    const modals = document.querySelectorAll('.contact-modal');

    modals.forEach(modal => {
        let modalTouchStartY = 0;

        modal.addEventListener('touchstart', (e) => {
            // Only track the modal content or backdrop, and only when the form is
            // scrolled to the top, so scrolling back up doesn't close it
            const content = modal.querySelector('.contact-modal-content');
            if ((e.target === modal || e.target === content) && content.scrollTop === 0) {
                modalTouchStartY = e.changedTouches[0].screenY;
            }
        }, { passive: true });

        modal.addEventListener('touchend', (e) => {
            if (modalTouchStartY === 0) return;

            const touchEndY = e.changedTouches[0].screenY;
            const swipeDistance = touchEndY - modalTouchStartY;

            // Swipe down to close
            if (swipeDistance > 100) {
                if (modal.classList.contains('contact-modal')) {
                    document.getElementById('closeContactForm')?.click();
                }
            }

            modalTouchStartY = 0;
        }, { passive: true });
    });
}
