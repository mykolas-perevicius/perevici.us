// Main initialization - Critical modules only
import { saveSetting } from './storage.js';

// Theme Management
function initTheme() {
    // A script in the page's head has already picked the saved or the system theme
    updateThemeIcon(document.documentElement.getAttribute('data-theme'));

    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme);
    }
}

function updateThemeIcon(theme) {
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`);
    }
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    updateThemeIcon(newTheme);
    saveSetting('localStorage', 'theme', newTheme);
}

// Typing Animation
function initTypingAnimation() {
    const roles = [
        'Full-Stack Engineer',
        'GPU Computing Enthusiast',
        'Systems Builder',
        'Open Source Contributor',
        'Problem Solver',
        'Production Shipper'
    ];

    // Leave the static role from the HTML in place when reduced motion is requested
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let roleIndex = 0;
    let charIndex = 0;
    let isDeleting = false;
    let typeSpeed = 100;

    const typeRole = () => {
        const roleText = document.getElementById('roleText');
        if (!roleText) return;

        const currentRole = roles[roleIndex];

        if (isDeleting) {
            roleText.textContent = currentRole.substring(0, charIndex - 1);
            charIndex--;
            typeSpeed = 50;
        } else {
            roleText.textContent = currentRole.substring(0, charIndex + 1);
            charIndex++;
            typeSpeed = 100;
        }

        if (!isDeleting && charIndex === currentRole.length) {
            typeSpeed = 2000;
            isDeleting = true;
        } else if (isDeleting && charIndex === 0) {
            isDeleting = false;
            roleIndex = (roleIndex + 1) % roles.length;
            typeSpeed = 500;
        }

        setTimeout(typeRole, typeSpeed);
    };

    setTimeout(typeRole, 1000);
}

// Scroll Reveal Animation
function initScrollReveal() {
    const observerOptions = {
        threshold: 0.1,
        rootMargin: '0px 0px -100px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            const el = entry.target;
            el.classList.add('active');
            observer.unobserve(el);
            // Once it is in, drop the entrance delay, which would also hold back hover effects
            el.addEventListener('transitionend', function done(e) {
                if (e.target !== el || e.propertyName !== 'opacity') return;
                el.removeEventListener('transitionend', done);
                el.classList.remove('scroll-reveal');
            });
        });
    }, observerOptions);

    document.querySelectorAll('.scroll-reveal').forEach(el => observer.observe(el));
}

// Console Easter Egg
function initConsoleMessage() {
    console.log(`
%c🚀 Welcome to Mykolas's Portfolio! 🚀

%cLooking for something interesting? Try these:
%c  • Press \` (backtick) for terminal mode
%c  • Konami Code: ↑ ↑ ↓ ↓ ← → ← → B A
%c  • Click C:\\>_ for MS-DOS mode

%c📧 Email: Perevicius.Mykolas@gmail.com
%c🔗 GitHub: github.com/mykolas-perevicius

`,
        'color: #00d4ff; font-size: 20px; font-weight: bold;',
        'color: #40e0d0; font-size: 14px;',
        'color: #8b92b9; font-size: 12px;',
        'color: #8b92b9; font-size: 12px;',
        'color: #8b92b9; font-size: 12px;',
        'color: #8b92b9; font-size: 12px;',
        'color: #8b92b9; font-size: 12px;'
    );
}

// Safari has no requestIdleCallback; fall back to a short timeout
function onIdle(callback, options) {
    if ('requestIdleCallback' in window) {
        window.requestIdleCallback(callback, options);
    } else {
        setTimeout(callback, 1);
    }
}

// Initialize everything with lazy loading
document.addEventListener('DOMContentLoaded', async () => {
    // Critical: Initialize immediately
    initTheme();
    initTypingAnimation();
    initScrollReveal();
    initConsoleMessage();

    // High priority: Load after critical content
    onIdle(() => {
        Promise.all([
            import('./shortcuts.js').then(m => m.initShortcuts()),
            import('./swipe-gestures.js').then(m => m.initSwipeGestures()),
            import('./project-filter.js').then(m => m.initProjectFilter())
        ]);
    });

    // Medium priority: Load when user might need them
    onIdle(() => {
        Promise.all([
            import('./contact-form.js').then(m => m.initContactForm()),
            import('./word-window.js').then(m => m.initWordWindow()),
            import('./hints.js').then(m => m.initHints())
        ]);
    }, { timeout: 2000 });

    // Low priority: Load when browser is truly idle
    onIdle(() => {
        Promise.all([
            import('./three-background.js').then(m => m.initThreeBackground()),
            import('./terminal.js').then(m => m.initTerminal()),
            import('./konami.js').then(m => m.initKonami()),
            import('./dos-mode.js').then(m => m.initDosMode())
        ]);
    }, { timeout: 3000 });
});
