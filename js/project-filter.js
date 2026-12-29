// Filter the project cards by the technologies already tagged on them
const MIN_CARDS = 2; // a technology on a single card is no filter

// "React 19" and "React", "Tailwind CSS" and "Tailwind" are the same technology
const baseName = (label) => label.trim().replace(/ (\d+|CSS)$/, '');

export function initProjectFilter() {
    const grid = document.querySelector('.projects-grid');
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll('.project-card'), (element) => ({
        element,
        technologies: new Set(Array.from(element.querySelectorAll('.tag'), (tag) => baseName(tag.textContent)))
    }));

    const counts = new Map();
    for (const { technologies } of cards) {
        for (const name of technologies) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
    const names = [...counts.keys()]
        .filter(name => counts.get(name) >= MIN_CARDS)
        .sort((a, b) => counts.get(b) - counts.get(a));
    if (names.length < 2) return;

    const bar = document.createElement('div');
    bar.className = 'project-filter';
    bar.setAttribute('role', 'group');
    bar.setAttribute('aria-label', 'Filter projects by technology');

    const status = document.createElement('span');
    status.className = 'project-filter-status';
    status.setAttribute('role', 'status');

    const buttons = ['All', ...names].map((label) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'filter-chip';
        button.textContent = label;
        button.addEventListener('click', () => {
            const isOn = button.getAttribute('aria-pressed') === 'true';
            show(label === 'All' || isOn ? null : label);
        });
        bar.appendChild(button);
        return button;
    });

    // Shows the cards with this technology, or all of them for null
    function show(name) {
        let shown = 0;
        for (const { element, technologies } of cards) {
            element.hidden = name !== null && !technologies.has(name);
            element.classList.remove('scroll-reveal'); // appear at once from now on
            if (!element.hidden) shown++;
        }
        grid.classList.toggle('filtered', name !== null);
        for (const button of buttons) {
            button.setAttribute('aria-pressed', String(button.textContent === (name ?? 'All')));
        }
        status.textContent = name === null ? '' : `${shown} of ${cards.length}`;
    }

    buttons[0].setAttribute('aria-pressed', 'true');
    buttons.slice(1).forEach(button => button.setAttribute('aria-pressed', 'false'));
    bar.appendChild(status);
    grid.before(bar);
}
