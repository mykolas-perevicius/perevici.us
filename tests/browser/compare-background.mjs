// One-time check: the new background against the Three.js one, frame by frame with the same
// random numbers. Usage: node tests/browser/compare-background.mjs [chromium|webkit]
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import * as playwright from 'playwright';
import { installBackgroundProbe } from './page-checks.mjs';

const engine = process.argv[2] ?? 'chromium';
const base = 'http://localhost:4174/';
const server = spawn('python3', ['-m', 'http.server', '4174', '--bind', '127.0.0.1'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !await fetch(base).then((r) => r.ok, () => false); i++) await new Promise((r) => setTimeout(r, 100));

const SHOTS = [1, 60, 130];
const LAST = 130;
const setups = {
  'desktop dark': { viewport: { width: 1280, height: 900 }, colorScheme: 'dark' },
  'desktop light': { viewport: { width: 1280, height: 900 }, colorScheme: 'light' },
  'desktop dark 2x': { viewport: { width: 1280, height: 900 }, colorScheme: 'dark', deviceScaleFactor: 2 },
  'phone dark': { viewport: { width: 390, height: 844 }, colorScheme: 'dark', deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  'phone light': { viewport: { width: 390, height: 844 }, colorScheme: 'light', deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

// Gives both versions the same places, speeds and colors, though they ask for them in another order
function installSameRandom(old) {
  let seed = 99;
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const list = (n) => Array.from({ length: n }, random);
  const [places, speeds, mixes] = [list(3000), list(3000), list(1000)];
  const real = Math.random;
  let calls = 0;
  Math.random = () => {
    const caller = new Error().stack.split('\n').find((line) => line.includes('http')) ?? '';
    if (!caller.includes('/background.js')) return real();
    const k = calls++;
    if (k >= 7000) return mixes[(k - 7000) % 1000];
    if (old) {
      const [i, slot] = [Math.floor(k / 7), k % 7];
      return slot < 3 ? places[i * 3 + slot] : slot < 6 ? speeds[i * 3 + slot - 3] : mixes[i];
    }
    return k < 6000 ? (k % 2 ? speeds : places)[k >> 1] : mixes[k - 6000];
  };
}

const problems = [];
const browser = await playwright[engine].launch();
async function record(options, old) {
  const context = await browser.newContext(options);
  await context.addInitScript(installSameRandom, old);
  await context.addInitScript(installBackgroundProbe, SHOTS);
  await context.addInitScript(() => {
    window.__background.atFrame = (n) => {
      if (n === 130) window.__counts = [window.__background.points, window.__background.lines];
      if (n === 20) document.dispatchEvent(new MouseEvent('mousemove', { clientX: innerWidth * 0.9, clientY: innerHeight * 0.2, bubbles: true }));
      if (n === 90) document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    };
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  if (old) await page.route('**/js/background.js', (route) => route.fulfill({ contentType: 'text/javascript', body: readFileSync('tests/browser/old-background.js') }));
  await page.goto(base);
  await page.waitForFunction((n) => window.__background.frames >= n, LAST, { timeout: 240000 });
  const result = await page.evaluate(() => {
    const [points, lines] = window.__counts;
    const { shots, costs, contexts: [gl] } = window.__background;
    return { shots, points, lines, costs, size: [gl.drawingBufferWidth, gl.drawingBufferHeight], samples: gl.getParameter(gl.SAMPLES) };
  });
  await context.close();
  for (const n of SHOTS) result.shots[n] = Buffer.from(result.shots[n], 'base64');
  const costs = result.costs.slice(10).sort((a, b) => a - b);
  result.median = costs[costs.length >> 1];
  result.p95 = costs[Math.floor(costs.length * 0.95)];
  return result;
}

const lines = [];
for (const [name, options] of Object.entries(setups)) {
  const [before, after] = [await record(options, true), await record(options, false)];
  if (`${before.size}` !== `${after.size}`) problems.push(`${name}: size ${before.size} is now ${after.size}`);
  if (before.points !== after.points || before.lines !== after.lines) problems.push(`${name}: ${before.points} points and ${before.lines} lines are now ${after.points} and ${after.lines}`);
  const shots = SHOTS.map((n) => {
    const [a, b] = [before.shots[n], after.shots[n]];
    let [lit, differ, worst, sumA, sumB] = [0, 0, 0, 0, 0];
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]));
      if (a[i + 3] || b[i + 3]) lit++;
      if (d > 4) differ++;
      worst = Math.max(worst, d);
      sumA += a[i] + a[i + 1] + a[i + 2];
      sumB += b[i] + b[i + 1] + b[i + 2];
    }
    if (lit < 500) problems.push(`${name}: frame ${n} is empty`);
    if (differ > lit * 0.02) problems.push(`${name}: frame ${n} differs in ${differ} of ${lit} lit pixels`);
    return `frame ${n}: ${differ} of ${lit} lit pixels differ by more than 4 of 255 (most ${worst}), light ${(100 * sumB / sumA).toFixed(2)}%`;
  });
  lines.push(`${name} ${after.size.join('x')} (samples ${before.samples}/${after.samples}), ${after.points} points, ${after.lines} lines; ${shots.join('; ')}; script per frame ${before.median.toFixed(2)} -> ${after.median.toFixed(2)} ms, p95 ${before.p95.toFixed(2)} -> ${after.p95.toFixed(2)} ms`);
}
// Did the version before this branch's fix stop at the end of the page?
for (const [name, viewport] of Object.entries({ phone: { width: 390, height: 844 }, desktop: { width: 1280, height: 900 }, portrait: { width: 1440, height: 2560 } })) {
  const context = await browser.newContext({ viewport, isMobile: name === 'phone', hasTouch: name === 'phone' });
  await context.addInitScript(installBackgroundProbe, []);
  const page = await context.newPage();
  await page.route('**/js/background.js', (route) => route.fulfill({ contentType: 'text/javascript', body: readFileSync('tests/browser/original-background.js') }));
  await page.goto(base);
  await page.waitForFunction(() => window.__background.frames > 0, null, { timeout: 30000 });
  const after = await page.evaluate(async () => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    const start = window.__background.frames;
    for (let i = 0; i < 250; i++) await new Promise((r) => requestAnimationFrame(r));
    return window.__background.frames - start;
  });
  lines.push(`original at the end of the page, ${name}: ${after} of 250 frames drawn`);
  await context.close();
}
await browser.close();
server.kill();
console.log(lines.join('\n'));
console.log(`::notice::${lines.join('%0A')}`);
if (problems.length) {
  console.log(`::error::${[...new Set(problems)].join('%0A')}`);
  process.exit(1);
}
