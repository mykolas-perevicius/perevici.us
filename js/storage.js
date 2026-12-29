// Settings kept in the browser. Where storage is blocked or full, they last for this visit.
const thisVisit = new Map();

// `area` is 'localStorage' or 'sessionStorage'; even reading that property throws when blocked
export function readSetting(area, key) {
    try {
        return window[area].getItem(key) ?? thisVisit.get(key) ?? null;
    } catch {
        return thisVisit.get(key) ?? null;
    }
}

export function saveSetting(area, key, value) {
    thisVisit.set(key, value);
    try {
        window[area].setItem(key, value);
    } catch { /* kept above */ }
}
