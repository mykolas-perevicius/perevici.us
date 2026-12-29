// Contact Form Module
import { holdFocus } from './overlay.js';

const CONTACT_EMAIL = 'Perevicius.Mykolas@gmail.com';

export function initContactForm() {
    const modal = document.getElementById('contactModal');
    const openBtn = document.getElementById('openContactForm');
    const closeBtn = document.getElementById('closeContactForm');
    const form = document.getElementById('contactForm');
    const formStatus = document.getElementById('formStatus');
    const copyBtn = document.getElementById('copyContactMessage');

    if (!modal || !openBtn || !closeBtn || !form) return;

    let releaseFocus = null;

    // Open modal
    openBtn.addEventListener('click', () => {
        if (modal.classList.contains('active')) return;
        setStatus('', '');
        modal.classList.add('active');
        releaseFocus = holdFocus(modal.querySelector('.contact-modal-content'), openBtn);
        document.body.style.overflow = 'hidden';
    });

    // Close modal
    const closeModal = () => {
        if (!modal.classList.contains('active')) return;
        modal.classList.remove('active');
        releaseFocus?.();
        releaseFocus = null;
        document.body.style.overflow = '';
    };

    closeBtn.addEventListener('click', closeModal);

    // Close on backdrop click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && modal.classList.contains('active')) {
            closeModal();
        }
    });

    function setStatus(kind, text) {
        if (!formStatus) return;
        formStatus.className = kind ? `form-status ${kind}` : 'form-status';
        formStatus.textContent = text;
    }

    function messageBody() {
        return `Name: ${form.name.value}\nEmail: ${form.email.value}\n\nMessage:\n${form.message.value}`;
    }

    // Hand the message to the visitor's email app. The page can't tell whether one
    // opened, so the text stays in the form and the status says what to do if not.
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(form.subject.value)}&body=${encodeURIComponent(messageBody())}`;
        setStatus('info', `Your email app should open with this message, ready to send. If it doesn't, copy the message and email it to ${CONTACT_EMAIL}.`);
    });

    copyBtn?.addEventListener('click', async () => {
        if (!form.message.reportValidity()) return;

        const text = `To: ${CONTACT_EMAIL}\nSubject: ${form.subject.value}\n\n${messageBody()}`;
        try {
            await navigator.clipboard.writeText(text);
            setStatus('success', `Message copied. Paste it into an email to ${CONTACT_EMAIL}.`);
        } catch {
            // No clipboard access: select the text so that it can be copied by hand
            form.message.focus();
            form.message.select();
            setStatus('error', `Couldn't copy automatically. Your message is selected: copy it and email it to ${CONTACT_EMAIL}.`);
        }
    });
}
