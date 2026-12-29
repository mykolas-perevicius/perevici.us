// Word Window Easter Eggs
import { holdFocus } from './overlay.js';

let clippyActive = false;
let wordOverlay = null;
let closeOpenDialog = null;

export function initWordEasterEggs(overlay) {
    wordOverlay = overlay;
    clippyActive = false;
    closeOpenDialog = null;

    // Menu item clicks
    const menuItems = overlay.querySelectorAll('.word-menu-item');
    menuItems.forEach(item => {
        item.addEventListener('click', (e) => handleMenuClick(e.currentTarget.dataset.menu));
    });

    // Toolbar button clicks
    const formatBtns = overlay.querySelectorAll('[data-format]');
    formatBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const format = e.currentTarget.dataset.format;
            handleFormatClick(format);
        });
    });

    // Other toolbar buttons
    const toolBtns = overlay.querySelectorAll('.word-tool-btn:not([data-format])');
    toolBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const title = btn.getAttribute('title');
            handleToolbarClick(title);
        });
    });
}

function handleMenuClick(menu) {
    switch(menu) {
        case 'file':
            showFileMenu();
            break;
        case 'edit':
            showDialog('Edit', "You can't edit a resume this good!");
            break;
        case 'format':
            showFontDialog();
            break;
        case 'help':
            showHelpMenu();
            break;
        default:
            showDialog('Microsoft Word', `The ${menu.charAt(0).toUpperCase() + menu.slice(1)} menu is currently unavailable.`);
    }
}

function showFileMenu() {
    openDialog('File Menu', '', [
        { label: '🖨️ Print', run: printResume },
        { label: '❌ Close', run: () => wordOverlay.querySelector('.word-close').click() }
    ]);
}

// The click that got here also finishes the typing; print once the text is in place
function printResume() {
    setTimeout(() => window.print(), 0);
}

function showFontDialog() {
    openDialog('Font', `
        <p style="margin-bottom: 10px;">Choose a font:</p>
        <select aria-label="Font" style="padding: 5px; margin-bottom: 15px;">
            <option>Comic Sans MS</option>
            <option>Wingdings</option>
        </select>
        <br>
    `, [{ label: 'OK', run: () => alert('Nice try.') }]);
}

function showHelpMenu() {
    const choice = Math.random();

    if (choice < 0.5) {
        // Show Clippy
        showClippy();
    } else {
        // Show About dialog
        showAboutWord();
    }
}

function showClippy() {
    if (clippyActive) return;

    clippyActive = true;
    const messages = [
        'It looks like you\'re trying to hire me. Would you like help with that?',
        'I see you\'re viewing a resume. Did you know I\'m available for interviews?',
        'Tip: This resume is best viewed with coffee and an open req.',
        'Looking for a full-stack engineer? You found one!',
        'Pro tip: Email Perevicius.Mykolas@gmail.com to get started!'
    ];

    const message = messages[Math.floor(Math.random() * messages.length)];

    const clippy = document.createElement('div');
    clippy.className = 'word-clippy';
    clippy.innerHTML = `
        <div class="word-clippy-character">📎</div>
        <div class="word-clippy-bubble">
            <div>${message}</div>
            <button type="button">Got it</button>
        </div>
    `;

    // Inside the window, so that Tab reaches its button
    wordOverlay.querySelector('.word-window').appendChild(clippy);

    const dismiss = () => {
        if (!clippy.isConnected) return;
        const hadFocus = clippy.contains(document.activeElement);
        clippy.remove();
        clippyActive = false;
        if (hadFocus) wordOverlay.querySelector('[data-menu="help"]').focus();
    };
    clippy.querySelector('button').addEventListener('click', dismiss);

    // Auto-dismiss after 10 seconds
    setTimeout(dismiss, 10000);
}

function showAboutWord() {
    showDialog('About Microsoft Word', `
        <div style="text-align: center; padding: 10px;">
            <div style="font-size: 32px; margin-bottom: 10px;">📘</div>
            <div style="font-weight: bold; margin-bottom: 5px;">Microsoft Word 2003</div>
            <div style="margin-bottom: 10px;">Build 11.0.5329</div>
            <div style="margin-bottom: 5px;">Licensed to: Mykolas Perevicius</div>
            <div style="font-size: 10px; color: #666;">This product is for portfolio demonstration purposes</div>
        </div>
    `);
}

function handleFormatClick(format) {
    const messages = {
        'bold': "Your resume is already bold enough!",
        'italic': "Let's not get carried away",
        'underline': "Underlining is so 2003... wait"
    };

    showDialog('Format', messages[format] || 'This formatting option is unavailable.');
}

function handleToolbarClick(title) {
    const responses = {
        'Cut': "You can't edit this document!",
        'Copy': "Copying my resume? I'm flattered!",
        'Paste': "Nothing to paste here.",
        'Undo': "There's nothing to undo - it's perfect as-is!",
        'Redo': "Can't improve on perfection.",
        'Print': null // Let browser print work
    };

    if (title === 'Print') {
        printResume();
        return;
    }

    const message = responses[title] || `${title} is not available in this view.`;
    showDialog('Microsoft Word', message);
}

function showDialog(title, content) {
    openDialog(title, `${content}<br><br>`, [{ label: 'OK' }]);
}

// Closes the open dialog; returns false when there was none
export function closeWordDialog() {
    if (!closeOpenDialog) return false;
    closeOpenDialog();
    return true;
}

// Dialogs live inside the Word window, so they close with it. They keep focus until then.
function openDialog(title, content, buttons) {
    closeWordDialog();

    const overlay = document.createElement('div');
    overlay.className = 'word-dialog-overlay';
    overlay.innerHTML = `
        <div class="word-dialog" role="dialog" aria-modal="true" aria-label="${title}" tabindex="-1">
            <div class="word-dialog-titlebar">
                <span>${title}</span>
                <button type="button" aria-label="Close">×</button>
            </div>
            <div class="word-dialog-content">
                <div style="padding: 20px; text-align: center;">${content}</div>
            </div>
        </div>
    `;
    for (const { label, run } of buttons) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'word-dialog-btn';
        button.textContent = label;
        button.addEventListener('click', () => {
            closeWordDialog();
            run?.();
        });
        overlay.querySelector('.word-dialog-content > div').appendChild(button);
    }
    overlay.querySelector('.word-dialog-titlebar button').addEventListener('click', closeWordDialog);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeWordDialog();
    });

    // Safari doesn't focus a clicked button, so fall back to the text
    const opener = wordOverlay.contains(document.activeElement)
        ? document.activeElement
        : wordOverlay.querySelector('.word-document');
    wordOverlay.appendChild(overlay);
    const releaseFocus = holdFocus(overlay.querySelector('.word-dialog'), opener);
    overlay.querySelector('.word-dialog-btn').focus();

    closeOpenDialog = () => {
        closeOpenDialog = null;
        overlay.remove();
        releaseFocus();
    };
}
