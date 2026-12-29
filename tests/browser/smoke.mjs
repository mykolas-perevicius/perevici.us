// Opens the site in a real browser and fails on errors, sideways scrolling,
// poor contrast, focus getting lost or broken basics.
// Usage: node tests/browser/smoke.mjs [chromium|webkit]
import { spawn } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import * as playwright from 'playwright';
import { installBackgroundProbe, installPageChecks } from './page-checks.mjs';

const engine = process.argv[2] ?? 'chromium';
const PORT = 4173;
const base = `http://localhost:${PORT}/`;

// What one visit may cost, scrolled to the end, with text files gzipped like on Pages
const BUDGET = { bytes: 275 * 1024, requests: 40 };

const problems = [];
const notes = [];
let where = '';
const check = (ok, message) => { if (!ok) problems.push(`${where}: ${message}`); };
const annotate = (kind, text) => console.log(`::${kind}::${text.replace(/%/g, '%25').replace(/\r?\n/g, '%0A')}`);

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { stdio: 'ignore' });
for (let i = 0; i < 50; i++) {
  if (await fetch(base).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 100));
}

const browser = await playwright[engine].launch();

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 900 } },
  phone: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
};

async function open(options, path = '', initScript = null) {
  const context = await browser.newContext(options);
  if (engine === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.addInitScript(installPageChecks);
  if (initScript) await context.addInitScript(initScript);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => problems.push(`${where}: page error: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`${where}: console error: ${message.text()}`);
  });
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(base + path, { waitUntil: 'load' });
  return { context, page };
}

const activeIn = (page, selector) =>
  page.evaluate((s) => Boolean(document.activeElement?.closest(s)) && document.activeElement !== document.body, selector);

async function checkWidth(page, label) {
  const { inner, scroll } = await page.evaluate(() => ({
    inner: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  check(scroll <= inner + 1, `${label} is ${scroll}px wide on a ${inner}px screen`);
}

async function scrollThrough(page) {
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
      window.scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 60));
    }
  });
  await page.waitForTimeout(400);
}

async function drawsDuring(page, ms) {
  const before = await page.evaluate(() => window.__draws);
  await page.waitForTimeout(ms);
  return (await page.evaluate(() => window.__draws)) - before;
}

// Tab both ways around an open dialog: focus must stay on something inside it
async function checkTrap(page, selector, label, steps = 8) {
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press(key);
      if (!await activeIn(page, selector)) {
        const now = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 60));
        check(false, `${label}: ${key} moved focus outside, to ${now}`);
        return;
      }
    }
  }
}

async function checkContrast(page, selector, label) {
  // Settle entrance animations; the pulsing badge is measured at its faintest
  const found = await page.evaluate((s) => {
    document.getAnimations().forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
    const badge = document.querySelector('.status-badge');
    if (badge) badge.style.cssText = 'animation: none; opacity: var(--pulse-low)';
    document.querySelectorAll('.scroll-reveal, .hint-chip').forEach((el) => { el.style.cssText += '; opacity: 1; transition: none'; });
    return window.__contrastProblems(s);
  }, selector);
  for (const item of found) check(false, `low contrast in ${label}: ${item}`);
}

async function checkPage(page, { phone, reduced, theme }) {
  // Theme follows the system; the toggle is on screen, works and is remembered
  const themeNow = () => page.evaluate(() => document.documentElement.dataset.theme);
  check(await themeNow() === theme, `starts in the ${await themeNow()} theme`);
  const toggle = page.locator('#themeToggle');
  const box = await toggle.boundingBox();
  const { width } = page.viewportSize();
  check(box && box.x >= 0 && box.x + box.width <= width && box.height >= 24, 'theme toggle is not on the screen');
  await toggle.click();
  const other = theme === 'dark' ? 'light' : 'dark';
  check(await themeNow() === other, 'theme toggle does nothing');
  await page.reload({ waitUntil: 'load' });
  check(await themeNow() === other, 'theme choice is lost on reload');
  await toggle.click();

  // Background: draws only with motion allowed
  if (reduced) {
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => window.__draws) === 0, 'background draws under reduced motion');
  } else {
    await page.waitForFunction(() => window.__draws > 0, null, { timeout: 15000 })
      .catch(() => check(false, 'background never draws'));
    const before = await page.evaluate(() => window.__draws);
    // Software rendering can be slow, so wait for frames and not for a rate
    await page.waitForFunction((n) => window.__draws > n + 10, before, { timeout: 15000 })
      .catch(() => check(false, 'background does not keep moving'));
  }

  await scrollThrough(page);
  await checkWidth(page, 'page');
  const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src));
  check(broken.length === 0, `images missing: ${broken}`);
  check(!/undefined|\bNaN\b|\[object/.test(await page.innerText('body')), 'shows undefined, NaN or [object');
  if (!reduced) {
    let still = false;
    for (let i = 0; i < 20 && !still; i++) still = await drawsDuring(page, 800) === 0;
    check(still, 'background keeps drawing at the end of the page, where it is invisible');
  }
  await checkContrast(page, 'body', 'the page');
  await page.evaluate(() => document.documentElement.setAttribute('data-dos-mode', 'true'));
  await page.waitForTimeout(400);
  await checkContrast(page, 'body', 'MS-DOS mode');
  await page.evaluate(() => document.documentElement.removeAttribute('data-dos-mode'));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.keyboard.press('Tab');
  const rings = await page.evaluate(() => window.__focusRingProblems('nav a, nav button, main a, main button, footer button'));
  for (const ring of rings) check(false, ring);
}

// Each chip leaves exactly the cards tagged with its technology
async function checkFilter(page) {
  const chips = page.locator('.filter-chip');
  await chips.first().waitFor();
  const cards = () => page.locator('.project-card').evaluateAll((all) => all.map((card) => ({
    shown: card.getClientRects().length > 0 && getComputedStyle(card).opacity === '1',
    tags: [...card.querySelectorAll('.tag')].map((tag) => tag.textContent),
  })));
  const total = (await cards()).length;
  check(await chips.count() >= 3, 'project filter has too few chips');
  for (let i = 1; i < await chips.count(); i++) {
    const chip = chips.nth(i);
    const name = await chip.textContent();
    await chip.focus();
    await page.keyboard.press(i % 2 ? 'Enter' : 'Space');
    const now = await cards();
    const wrong = now.filter((card) => card.shown !== card.tags.some((tag) => tag === name || tag.startsWith(`${name} `)));
    check(wrong.length === 0, `filter ${name} is wrong for ${JSON.stringify(wrong[0])}`);
    const shown = now.filter((card) => card.shown).length;
    check(shown >= 2 && shown < total, `filter ${name} shows ${shown} of ${total}`);
    check(await chip.getAttribute('aria-pressed') === 'true', `filter ${name} is not marked as pressed`);
    check(await page.locator('.project-filter-status').textContent() === `${shown} of ${total}`, 'filter status is wrong');
    await checkWidth(page, `filter ${name}`);
  }
  await checkContrast(page, '.project-filter', 'the project filter');
  const rings = await page.evaluate(() => window.__focusRingProblems('.filter-chip'));
  for (const ring of rings) check(false, ring);
  await page.locator('.filter-chip[aria-pressed="true"]').click();
  check((await cards()).every((card) => card.shown), 'pressing the active filter again does not show all projects');
}

async function checkResume(page, { phone, reduced }) {
  const data = await (await fetch(`${base}data/resume-content.json`)).json();
  const strings = [];
  (function collect(value, key) {
    if (typeof value === 'string') { if (key !== 'href' && key !== 'linkUrl') strings.push(value.trim()); }
    else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) collect(v, k);
  })(data);
  const text = () => page.locator('.word-document-content').evaluate((el) => el.textContent);
  const missing = async () => {
    const shown = await text();
    return strings.filter((s) => !shown.includes(s));
  };
  const widget = page.locator('.resume-widget');
  const overlay = page.locator('.word-modal-overlay');

  if (phone) await widget.tap(); else await widget.click();
  await overlay.waitFor();
  await page.waitForTimeout(1000);
  await checkWidth(page, 'resume window');
  if (!reduced) check((await missing()).length > 0, 'resume does not type itself out');
  await page.locator('.word-document').click({ position: { x: 5, y: 5 } });
  await page.waitForTimeout(300);
  check((await missing()).length === 0, `resume text missing after a click: ${(await missing()).slice(0, 3).join(' / ')}`);
  await checkContrast(page, '.word-modal-overlay', 'the resume window');
  await checkTrap(page, '.word-window', 'resume window', 30);
  const rings = await page.evaluate(() => window.__focusRingProblems('.word-window a, .word-window button, .word-window select, .word-window [tabindex="0"]'));
  for (const ring of rings) check(false, `resume window: ${ring}`);
  if (phone) await page.locator('.word-close').tap(); else await page.locator('.word-close').click();
  await overlay.waitFor({ state: 'detached' });
  check(await activeIn(page, '.resume-widget'), 'focus does not return to the resume button');
  check(await page.evaluate(() => getComputedStyle(document.body).position !== 'fixed'), 'page stays locked after the resume closes');

  // Second time, from the keyboard
  await page.waitForTimeout(400);
  await widget.focus();
  await page.keyboard.press('Enter');
  await overlay.waitFor();
  await page.waitForTimeout(700);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  check((await missing()).length === 0, 'reopened resume is incomplete after a key press');

  if (!phone) {
    const dialog = page.locator('.word-dialog');
    // Every menu must be reachable by keyboard, and its dialog must hold focus
    for (const menu of ['file', 'edit', 'view', 'format', 'help']) {
      await page.evaluate(() => { Math.random = () => 0.9; }); // Help shows About, not Clippy
      const item = page.locator(`[data-menu="${menu}"]`);
      await item.evaluate((el) => el.focus());
      if (!await activeIn(page, `[data-menu="${menu}"]`)) {
        check(false, `resume ${menu} menu cannot take keyboard focus`);
        await item.click();
      } else await page.keyboard.press('Enter');
      await dialog.waitFor();
      check(!/coming soon/i.test(await dialog.innerHTML()), `resume ${menu} menu offers something that is only "coming soon"`);
      await checkContrast(page, '.word-dialog', `the resume ${menu} dialog`);
      await checkTrap(page, '.word-dialog', `resume ${menu} dialog`, 5);
      const dialogRings = await page.evaluate(() => window.__focusRingProblems('.word-dialog button, .word-dialog select'));
      for (const ring of dialogRings) check(false, `resume ${menu} dialog: ${ring}`);
      await page.keyboard.press('Escape');
      check(await dialog.count() === 0, `Escape leaves the resume ${menu} dialog open`);
      check(await overlay.count() === 1, `Escape in the resume ${menu} dialog closes the whole window`);
      check(await activeIn(page, `[data-menu="${menu}"]`), `focus does not return to the resume ${menu} menu`);
    }
    // The paper clip's button is reachable too
    await page.evaluate(() => { Math.random = () => 0.1; });
    await page.locator('[data-menu="help"]').click();
    await page.locator('.word-clippy').waitFor();
    let reached = false;
    for (let i = 0; i < 40 && !reached; i++) {
      reached = await activeIn(page, '.word-clippy');
      if (!reached) await page.keyboard.press('Shift+Tab');
    }
    check(reached, 'the paper clip\'s button cannot be reached by keyboard');
  }

  await checkWindowButtons(page, { phone });

  // Printing gives the whole resume and nothing else
  await page.emulateMedia({ media: 'print' });
  const print = await page.evaluate(() => {
    const doc = document.querySelector('.word-document');
    return {
      others: [...document.body.children].filter((el) => !el.matches('.word-modal-overlay') && el.getClientRects().length).map((el) => el.tagName),
      cut: doc.scrollHeight - doc.clientHeight,
      page: document.documentElement.scrollHeight - doc.getBoundingClientRect().bottom - window.scrollY,
    };
  });
  check(print.others.length === 0, `printing the resume also prints ${print.others}`);
  check(print.cut <= 1 && print.page > -2, `printing cuts the resume off (${JSON.stringify(print)})`);
  if (engine === 'chromium') {
    const pdf = await page.pdf({ format: 'Letter', margin: { top: '0.5in', bottom: '0.5in', left: '0.5in', right: '0.5in' } });
    const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
    check(pages >= 1 && pages <= 4, `the printed resume has ${pages} pages`);
  }
  await page.emulateMedia({ media: null });

  await page.keyboard.press('Escape');
  await overlay.waitFor({ state: 'detached' });
}

// Minimize leaves a taskbar button that brings the window back as it was; Maximize fills the screen
async function checkWindowButtons(page, { phone }) {
  const overlay = page.locator('.word-modal-overlay');
  const doc = page.locator('.word-document');
  const taskbar = page.locator('.word-taskbar-btn');
  const place = await doc.evaluate((el) => { el.scrollTop = 300; return el.scrollTop; });
  const pageLocked = () => page.evaluate(() => getComputedStyle(document.body).position === 'fixed');

  for (const how of ['press', 'keyboard']) {
    const minimize = page.locator('.word-minimize');
    if (how === 'keyboard') { await minimize.focus(); await page.keyboard.press('Enter'); }
    else if (phone) await minimize.tap(); else await minimize.click();
    check(!await overlay.isVisible(), `Minimize (${how}) leaves the resume window open`);
    check(await taskbar.count() === 1 && await activeIn(page, '.word-taskbar-btn'), `focus is lost after Minimize (${how})`);
    check(!await pageLocked(), `the page stays locked after Minimize (${how})`);
    await checkWidth(page, 'page with the resume minimized');
    await checkContrast(page, '.word-taskbar-btn', 'the taskbar button');
    const box = await taskbar.boundingBox();
    check(box.height >= 40 && box.x >= 0, 'the taskbar button is too small or off the screen');
    await page.keyboard.press('Escape');
    check(await overlay.count() === 1, 'Escape closes the minimized resume');
    const rings = await page.evaluate(() => window.__focusRingProblems('.word-taskbar-btn'));
    for (const ring of rings) check(false, ring);

    if (how === 'keyboard') await page.keyboard.press('Enter');
    else if (phone) await taskbar.tap(); else await taskbar.click();
    check(await overlay.isVisible() && await taskbar.count() === 0, `the taskbar button (${how}) does not bring the resume back`);
    check(await doc.evaluate((el) => el.scrollTop) === place, `the resume loses its place after Minimize (${how})`);
    check(await activeIn(page, '.word-document') && await pageLocked(), `the restored resume (${how}) does not take over again`);
  }

  // The button on the page restores a minimized window too, instead of opening a second one
  await page.locator('.word-minimize').click();
  await page.locator('.resume-widget').click();
  check(await overlay.count() === 1 && await overlay.isVisible(), 'the resume button does not restore the minimized window');

  const maximize = page.locator('.word-maximize');
  // The opening animation scales the window
  await page.evaluate(() => document.querySelector('.word-window').getAnimations().forEach((a) => a.finish()));
  const fills = () => page.evaluate(() => {
    const box = document.querySelector('.word-window').getBoundingClientRect();
    return Math.abs(box.width - innerWidth) < 2 && Math.abs(box.height - innerHeight) < 2;
  });
  if (phone) {
    check(!await maximize.isVisible(), 'Maximize is offered on a phone, where the window is full size already');
    check(await fills(), 'the resume window does not fill the phone');
    return;
  }
  check(!await fills(), 'the resume window starts maximized');
  await maximize.focus();
  await page.keyboard.press('Enter');
  check(await fills(), 'Maximize does not fill the screen');
  check(await maximize.getAttribute('aria-label') === 'Restore Down', 'the maximized window does not offer to restore');
  await maximize.click();
  check(!await fills(), 'Restore Down does nothing');
  await page.locator('.word-title').dblclick();
  check(await fills(), 'double-clicking the title bar does not maximize');
  await page.locator('.word-title').dblclick();
  check(!await fills(), 'double-clicking the title bar again does not restore');
}

async function checkContact(page, { phone }) {
  const button = page.locator('#openContactForm');
  const modal = page.locator('#contactModal');
  await page.waitForTimeout(300);
  await button.focus();
  await page.keyboard.press('Enter');
  await modal.waitFor();
  await page.waitForTimeout(500);
  await checkWidth(page, 'contact form');
  await checkContrast(page, '#contactModal', 'the contact form');
  await checkTrap(page, '.contact-modal-content', 'contact form', 12);
  const rings = await page.evaluate(() => window.__focusRingProblems('#contactModal button, #contactModal input, #contactModal textarea'));
  for (const ring of rings) check(false, `contact form: ${ring}`);

  await page.fill('#name', 'Test');
  await page.fill('#email', 'test@example.com');
  await page.fill('#subject', 'Hello');
  await page.fill('#message', 'A message that must not get lost');
  await page.locator('#copyContactMessage').click();
  await page.waitForTimeout(300);
  check((await page.evaluate(() => window.__copied))?.includes('A message that must not get lost'), 'copy button does not copy the message');
  const status = await page.locator('#formStatus').getAttribute('class');
  // Headless WebKit may refuse the clipboard; then the page must say so and select the text
  check(status.includes('success') || (engine === 'webkit' && status.includes('error')), `copy button reports "${status}"`);
  if (!status.includes('success')) notes.push(`${where}: clipboard refused, fallback shown`);
  await checkContrast(page, '#formStatus', 'the copy status');

  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  check(await activeIn(page, '#openContactForm'), 'focus does not return to the contact button');
  await button.click();
  check(await page.inputValue('#message') === 'A message that must not get lost', 'message is lost when the form closes');
  await page.locator('#closeContactForm').click();
  await modal.waitFor({ state: 'hidden' });
}

async function checkTerminal(page) {
  const terminal = page.locator('#terminalOverlay');
  await page.keyboard.press('`');
  await terminal.waitFor();
  check(await activeIn(page, '#terminalOverlay'), 'terminal does not take focus');
  await checkWidth(page, 'terminal');
  await checkContrast(page, '#terminalOverlay', 'the terminal');
  await checkTrap(page, '#terminalOverlay', 'terminal', 3);
  await page.keyboard.press('Escape');
  await terminal.waitFor({ state: 'hidden' });
  await page.keyboard.press('`');
  await terminal.waitFor();
  await page.keyboard.press('`');
  await terminal.waitFor({ state: 'hidden' });
}

// The page must appear even when the font host never answers
async function checkFirstPaint() {
  where = 'first paint';
  const context = await browser.newContext({ ...VIEWPORTS.desktop, colorScheme: 'light' });
  const page = await context.newPage();
  await page.route((url) => url.hostname !== 'localhost', () => {});
  await page.goto(base, { waitUntil: 'commit' });
  const painted = await page.waitForFunction(
    () => performance.getEntriesByName('first-contentful-paint')[0]?.startTime, null, { timeout: 6000 },
  ).then((h) => h.jsonValue(), () => null);
  check(painted !== null, 'nothing is painted while the font host is silent');
  if (painted !== null) notes.push(`first paint with the font host silent: ${Math.round(painted)} ms`);
  await context.close();

  // The right theme must be there before the main script runs, or light visitors see a dark flash
  const early = await browser.newContext({ ...VIEWPORTS.desktop, colorScheme: 'light' });
  const earlyPage = await early.newPage();
  await earlyPage.route('**/js/**', (route) => route.abort());
  await earlyPage.goto(base, { waitUntil: 'load' });
  check(await earlyPage.evaluate(() => document.documentElement.dataset.theme) === 'light', 'light visitors first see the dark theme');
  await early.close();
}

// The background fades out where it can no longer be seen, whatever the screen's height
// and however short the project filter makes the page
async function checkBackgroundStops() {
  const tall = { viewport: { width: 1440, height: 2560 } };
  for (const [name, options] of Object.entries({ ...VIEWPORTS, tall })) {
    where = `${name} background`;
    const { context, page } = await open({ ...options, colorScheme: 'dark' });
    await page.waitForFunction(() => window.__draws > 0, null, { timeout: 15000 });
    for (const filter of [null, '.filter-chip:nth-child(2)']) {
      if (filter) await page.locator(filter).click();
      const frames = await page.evaluate(async () => {
        const nextFrame = () => new Promise((r) => requestAnimationFrame(r));
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        // Count frames and not time: software rendering can be slow
        let drawn = 0;
        for (let still = 0, i = 0; still < 20 && i < 200; i++) {
          const before = window.__draws;
          await nextFrame();
          if (window.__draws === before) still++;
          else { still = 0; drawn++; }
        }
        return drawn;
      });
      check(frames < 100, `the background keeps drawing at the end of the ${filter ? 'filtered ' : ''}page (${frames} frames)`);
      notes.push(`${where}: ${frames} frames drawn at the end of the ${filter ? 'filtered ' : ''}page`);
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      const before = await page.evaluate(() => window.__draws);
      await page.waitForFunction((n) => window.__draws > n, before, { timeout: 15000 })
        .catch(() => check(false, 'the background does not come back at the top of the page'));
    }
    await context.close();
  }
}

// How many dots and lines, in which colors and how sharp, and when it pauses
async function checkBackgroundLook() {
  const setups = {
    'desktop dark': { ...VIEWPORTS.desktop, colorScheme: 'dark' },
    'desktop light': { ...VIEWPORTS.desktop, colorScheme: 'light' },
    'phone dark': { ...VIEWPORTS.phone, deviceScaleFactor: 3, colorScheme: 'dark' },
  };
  const colors = {
    dark: [[0, 212, 255], [64, 224, 208]],
    light: [[0, 120, 212], [0, 201, 255]],
  };
  for (const [name, options] of Object.entries(setups)) {
    where = `${name} background`;
    const phone = name.startsWith('phone');
    const { context, page } = await open(options, '', `(${installBackgroundProbe})([30])`);
    const drawn = (n) => page.waitForFunction((least) => window.__background.frames >= least, n, { timeout: 30000 });
    await drawn(60);
    const { shots, points, lines, costs, width, height } = await page.evaluate(() => {
      const { contexts: [gl], ...rest } = window.__background;
      return { ...rest, width: gl.drawingBufferWidth, height: gl.drawingBufferHeight };
    });
    check(points === (phone ? 200 : 1000), `draws ${points} dots`);
    check(phone ? lines === 0 : lines > 500 && lines < 4000, `draws ${lines} lines`);
    // Sharp on dense screens, but never more than two pixels a point
    const ratio = Math.min(options.deviceScaleFactor ?? 1, 2);
    check(width === options.viewport.width * ratio && height === options.viewport.height * ratio, `draws at ${width}x${height}`);

    // Each untouched dot has the opacity 0.6, stored as 0.6 x color and 0.6 x 0.6 alpha
    const pixels = Buffer.from(shots[30], 'base64');
    const [from, to] = colors[options.colorScheme];
    let [dots, right, faint, tinted] = [0, 0, 0, 0];
    const within = (value, a, b, slack) => value >= Math.min(a, b) - slack && value <= Math.max(a, b) + slack;
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3];
      if (Math.abs(alpha - 92) <= 1) {
        dots++;
        if ([0, 1, 2].every((c) => within(pixels[i + c] / 0.6, from[c], to[c], 4))) right++;
      } else if (!phone && alpha >= 20 && alpha <= 38) {
        faint++;
        if ([0, 1, 2].every((c) => within(pixels[i + c] / alpha * 255, from[c], from[c], 30))) tinted++;
      }
    }
    check(dots > 200 && right / dots > 0.9, `${right} of ${dots} dot pixels have the theme's colors`);
    check(phone || (faint > 1000 && tinted / faint > 0.7), `${tinted} of ${faint} line pixels have the theme's color`);

    const median = costs.slice(5).sort((a, b) => a - b)[Math.floor((costs.length - 5) / 2)];
    check(median < (phone ? 2 : 5), `a frame takes ${median.toFixed(2)} ms of script`);
    notes.push(`${where}: ${points} dots, ${lines} lines, ${right}/${dots} dot and ${tinted}/${faint} line pixels in the theme's colors, ${median.toFixed(2)} ms of script a frame`);

    // Pauses in a hidden tab, in MS-DOS mode and behind the resume, and comes back
    const pauses = {
      'a hidden tab': (on) => page.evaluate((hidden) => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
        document.dispatchEvent(new Event('visibilitychange'));
      }, on),
      'MS-DOS mode': (on) => page.evaluate((dos) => document.documentElement.toggleAttribute('data-dos-mode', dos)
        && document.documentElement.setAttribute('data-dos-mode', 'true'), on),
      'the resume window': async (on) => {
        await page.locator(on ? '.resume-widget' : '.word-close').click();
        await page.locator('.word-modal-overlay').waitFor({ state: on ? 'visible' : 'detached' });
      },
      'a lost graphics context': (on) => page.evaluate((lost) => {
        const gl = window.__background.contexts[0];
        window.__loseContext ??= gl.getExtension('WEBGL_lose_context');
        if (lost) window.__loseContext.loseContext(); else window.__loseContext.restoreContext();
      }, on),
    };
    for (const [cause, set] of Object.entries(pauses)) {
      await set(true);
      await page.waitForTimeout(500);
      check(await drawsDuring(page, 500) === 0, `keeps drawing with ${cause}`);
      await set(false);
      const before = await page.evaluate(() => window.__background.frames);
      await drawn(before + 5).catch(() => check(false, `does not come back after ${cause}`));
    }
    await context.close();
  }

  // Quietly absent without WebGL
  where = 'no WebGL';
  const { context, page } = await open(VIEWPORTS.desktop, '', () => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type.startsWith('webgl') ? null : getContext.call(this, type, ...rest);
    };
  });
  await page.locator('.filter-chip').first().waitFor();
  await page.waitForTimeout(500);
  await context.close();
}

// Everything must keep working, for this visit, when the browser blocks storage
async function checkBlockedStorage() {
  where = 'storage blocked';
  const { context, page } = await open({ ...VIEWPORTS.desktop, colorScheme: 'dark', reducedMotion: 'reduce' }, '', () => {
    for (const name of ['localStorage', 'sessionStorage']) {
      Object.defineProperty(window, name, { get() { throw new DOMException('Storage is blocked', 'SecurityError'); } });
    }
  });
  await page.waitForTimeout(1500);
  const root = () => page.evaluate(() => ({ ...document.documentElement.dataset }));
  const toggle = page.locator('#themeToggle');
  for (const [now, next] of [['light', 'dark'], ['dark', 'light']]) {
    await toggle.click();
    check((await root()).theme === now, `theme toggle does not switch to ${now}`);
    const label = await toggle.getAttribute('aria-label');
    check(label === `Switch to ${next} mode`, `theme toggle is named "${label}" in the ${now} theme`);
  }
  const dos = page.locator('#dosModeToggle');
  await dos.click();
  check((await root()).dosMode === 'true', 'the DOS button does nothing');
  check(await dos.textContent() === 'EXIT', 'the DOS button does not offer a way out');
  await page.waitForTimeout(3500); // the start-up screen covers the button
  await dos.click();
  check((await root()).dosMode === undefined, 'MS-DOS mode cannot be left');
  await context.close();
}

// What search engines and link previews read, and the page for addresses that don't exist
async function checkSharing() {
  where = 'search and sharing';
  const home = 'https://perevici.us/';
  const file = async (path) => {
    const response = await fetch(base + path);
    check(response.ok, `${path} is missing`);
    return Buffer.from(await response.arrayBuffer());
  };
  const { context, page } = await open({ ...VIEWPORTS.desktop, reducedMotion: 'reduce' });
  const head = await page.evaluate(() => ({
    canonical: [...document.querySelectorAll('link[rel="canonical"]')].map((el) => el.href),
    meta: [...document.querySelectorAll('meta[name], meta[property]')].map((el) => [el.getAttribute('name') ?? el.getAttribute('property'), el.content]),
    data: [...document.querySelectorAll('script[type="application/ld+json"]')].map((el) => el.textContent),
  }));
  check(head.canonical.length === 1 && head.canonical[0] === home, `canonical link is ${head.canonical}`);
  const meta = new Map(head.meta);
  check(meta.size === head.meta.length, 'a meta tag appears twice');
  for (const name of ['description', 'og:title', 'og:description', 'og:url', 'og:type', 'og:image', 'og:image:alt', 'twitter:card', 'twitter:title', 'twitter:image']) {
    check(meta.get(name), `meta tag ${name} is missing or empty`);
  }
  for (const text of head.data) {
    try { JSON.parse(text); } catch (error) { check(false, `structured data is broken: ${error.message}`); }
  }
  const image = await file(meta.get('og:image').replace(home, ''));
  const size = `${image.readUInt32BE(16)}x${image.readUInt32BE(20)}`;
  check(size === '1200x630' && size === `${meta.get('og:image:width')}x${meta.get('og:image:height')}`, `the preview image is ${size}`);
  check(image.length < 300 * 1024, `the preview image weighs ${image.length} bytes`);
  const sitemap = String(await file('sitemap.xml'));
  check([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]).join() === home, 'the sitemap does not list the home page alone');
  const robots = String(await file('robots.txt'));
  check(robots.includes(`Sitemap: ${home}sitemap.xml`) && !/^Disallow: *\//m.test(robots), 'robots.txt blocks pages or does not name the sitemap');
  await context.close();

  const missing = await file('404.html');
  for (const [device, options] of Object.entries(VIEWPORTS)) {
    for (const colorScheme of ['dark', 'light']) {
      where = `404 ${device} ${colorScheme}`;
      const lost = await open({ ...options, colorScheme }, '404.html');
      // As on Pages: served at an address some folders deep
      await lost.page.route('**/no/such/page', (route) => route.fulfill({ contentType: 'text/html', body: missing }));
      await lost.page.goto(`${base}no/such/page`, { waitUntil: 'load' });
      check(await lost.page.evaluate(() => getComputedStyle(document.querySelector('.link-button')).minHeight) === '48px', 'has no styles');
      check(await lost.page.evaluate(() => document.documentElement.dataset.theme) === colorScheme, 'has the wrong theme');
      await checkWidth(lost.page, 'page');
      await checkContrast(lost.page, 'body', 'the page');
      check(await lost.page.evaluate(() => document.querySelector('.link-button').href) === base, 'has no way to the home page');
      await lost.context.close();
    }
  }
}

async function measureWeight(name, options) {
  where = `${name} weight`;
  const context = await browser.newContext({ ...options, colorScheme: 'dark' });
  const page = await context.newPage();
  const responses = [];
  page.on('requestfinished', (request) => responses.push(request));
  await page.addInitScript(() => {
    window.__shift = 0;
    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__shift += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    } catch { /* WebKit has no layout-shift entries */ }
  });
  await page.goto(base, { waitUntil: 'load' });
  await page.waitForTimeout(2500);
  const shift = await page.evaluate(() => window.__shift);
  await scrollThrough(page);
  await page.waitForTimeout(1000);

  const groups = {};
  let bytes = 0;
  for (const request of responses) {
    const response = await request.response();
    if (!response || request.url().startsWith('data:')) continue;
    const local = request.url().startsWith(base);
    const isText = /javascript|css|html|json|svg/.test(response.headers()['content-type'] ?? '');
    const size = local && isText
      ? gzipSync(await response.body()).length
      : (await request.sizes()).responseBodySize;
    const group = local ? request.resourceType() : new URL(request.url()).hostname;
    groups[group] = (groups[group] ?? 0) + size;
    bytes += size;
  }
  const requests = responses.filter((r) => !r.url().startsWith('data:')).length;
  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
  notes.push(`${name}: ${kb(bytes)} in ${requests} requests, layout shift ${shift.toFixed(3)} (${Object.entries(groups).map(([k, v]) => `${k} ${kb(v)}`).join(', ')})`);
  check(bytes <= BUDGET.bytes, `page weighs ${kb(bytes)}, budget ${kb(BUDGET.bytes)}`);
  check(requests <= BUDGET.requests, `page makes ${requests} requests, budget ${BUDGET.requests}`);
  check(shift < 0.1, `layout shifts by ${shift.toFixed(3)}, limit 0.1`);
  await context.close();
}

async function step(name, run) {
  try {
    await run();
  } catch (error) {
    problems.push(`${where}: ${name} stopped: ${error.message.split('\n').slice(0, 3).join(' ')}`);
  }
}

for (const [device, options] of Object.entries(VIEWPORTS)) {
  for (const theme of ['dark', 'light']) {
    for (const reduced of [false, true]) {
      where = `${device} ${theme}${reduced ? ' reduced-motion' : ''}`;
      const state = { phone: device === 'phone', theme, reduced };
      const { context, page } = await open({ ...options, colorScheme: theme, reducedMotion: reduced ? 'reduce' : 'no-preference' });
      for (const [name, run] of Object.entries({ page: checkPage, filter: checkFilter, resume: checkResume, contact: checkContact, terminal: checkTerminal })) {
        await step(name, () => run(page, state));
      }
      await context.close();
    }
  }
}

where = 'other widths';
await step('widths', async () => {
  const { context, page } = await open({ reducedMotion: 'reduce' });
  for (const width of [320, 360, 768, 775, 1024, 1920]) {
    await page.setViewportSize({ width, height: 800 });
    await page.waitForTimeout(150);
    await checkWidth(page, `page at ${width}px`);
  }
  await context.close();
});

await step('first paint', checkFirstPaint);
await step('background', checkBackgroundStops);
await step('background look', checkBackgroundLook);
await step('storage', checkBlockedStorage);
await step('sharing', checkSharing);
if (engine === 'chromium') {
  for (const [name, options] of Object.entries(VIEWPORTS)) await step('weight', () => measureWeight(name, options));
}

await browser.close();
server.kill();
// GitHub shows at most ten annotations per step, so send them as one
annotate('notice', notes.join('\n'));
if (problems.length) {
  // Name each problem once, with the setups that show it
  const setups = new Map();
  for (const problem of problems) {
    const at = problem.indexOf(': ');
    const text = problem.slice(at + 2);
    setups.set(text, [...new Set([...(setups.get(text) ?? []), problem.slice(0, at)])]);
  }
  const lines = [...setups].map(([text, places]) => `${text} [${places.join(', ')}]`);
  for (const line of lines) console.log(`PROBLEM ${line}`);
  annotate('error', lines.join('\n').slice(0, 60000));
  process.exit(1);
}
console.log(`Browser check passed in ${engine}.`);
