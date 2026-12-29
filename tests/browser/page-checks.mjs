// These run inside the page (added with addInitScript).

// Watches the background: what each frame draws, how long its script takes, and its pixels
// after the frames named in `shots` (kept in base64, as RGBA rows from the bottom up)
export function installBackgroundProbe(shots = []) {
  const probe = window.__background = { frames: 0, costs: [], contexts: [], shots: {}, points: 0, lines: 0, atFrame: null };
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
    const context = getContext.call(this, type, ...rest);
    if (context && type.startsWith('webgl') && !probe.contexts.includes(context)) probe.contexts.push(context);
    return context;
  };
  let drew = false;
  for (const name of ['WebGLRenderingContext', 'WebGL2RenderingContext']) {
    const proto = window[name]?.prototype;
    if (!proto) continue;
    for (const [method, countAt] of [['drawArrays', 2], ['drawElements', 1]]) {
      const original = proto[method];
      proto[method] = function (...args) {
        drew = true;
        if (args[0] === this.POINTS) probe.points = args[countAt];
        if (args[0] === this.LINES) probe.lines = args[countAt] / 2;
        return original.apply(this, args);
      };
    }
  }
  const nextFrame = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => nextFrame.call(window, (time) => {
    drew = false;
    const start = performance.now();
    callback(time);
    const cost = performance.now() - start;
    if (!drew) return;
    probe.frames++;
    probe.costs.push(cost);
    if (shots.includes(probe.frames)) {
      const gl = probe.contexts[0];
      const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
      gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      let text = '';
      for (let i = 0; i < pixels.length; i += 0x8000) text += String.fromCharCode(...pixels.subarray(i, i + 0x8000));
      probe.shots[probe.frames] = btoa(text);
    }
    probe.atFrame?.(probe.frames);
  });
}

// Contrast and visibility helpers
export function installPageChecks() {
  // Count what the background actually draws, whatever library draws it
  window.__draws = 0;
  for (const name of ['WebGLRenderingContext', 'WebGL2RenderingContext']) {
    const proto = window[name]?.prototype;
    for (const method of ['drawArrays', 'drawElements']) {
      const original = proto?.[method];
      if (!original) continue;
      proto[method] = function (...args) {
        window.__draws++;
        return original.apply(this, args);
      };
    }
  }

  // Remember what the copy button puts on the clipboard
  window.__copied = null;
  const clipboard = window.Clipboard?.prototype;
  if (clipboard?.writeText) {
    const original = clipboard.writeText;
    clipboard.writeText = function (text) {
      window.__copied = text;
      return original.call(this, text);
    };
  }

  const parseColors = (text) =>
    [...text.matchAll(/(rgba?|color)\(([^)]+)\)/g)].map(([, kind, body]) => {
      const parts = body.replace(/^srgb /, '').split(/[\s,/]+/).filter(Boolean).map(Number);
      const scale = kind === 'color' ? 255 : 1;
      return [parts[0] * scale, parts[1] * scale, parts[2] * scale, parts[3] ?? 1];
    });
  const over = (top, bottom) => {
    const [r, g, b, a] = top;
    return [0, 1, 2].map((i) => [r, g, b][i] * a + bottom[i] * (1 - a)).concat(1);
  };
  const luminance = (color) => {
    const [r, g, b] = color.map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const clipsToText = (style) =>
    (style.webkitBackgroundClip || style.backgroundClip || '').includes('text');

  // Every solid color that can be behind the element's content (one per gradient stop)
  function backgroundsOf(el) {
    const chain = [];
    for (let node = el; node; node = node.parentElement) chain.unshift(node);
    let colors = [[255, 255, 255, 1]];
    for (const node of chain) {
      const style = getComputedStyle(node);
      if (clipsToText(style)) continue;
      const own = parseColors(style.backgroundColor)[0];
      if (own && own[3] > 0) colors = colors.map((c) => over(own, c));
      const stops = style.backgroundImage.includes('gradient') ? parseColors(style.backgroundImage) : [];
      if (stops.length) colors = stops.flatMap((stop) => colors.map((c) => over(stop, c)));
      colors = [...new Map(colors.map((c) => [c.map(Math.round).join(), c])).values()];
    }
    return colors;
  }

  const opacityOf = (el) => {
    let opacity = 1;
    for (let node = el; node; node = node.parentElement) opacity *= Number(getComputedStyle(node).opacity);
    return opacity;
  };

  const worst = (colors, backgrounds) =>
    Math.min(...colors.flatMap((c) => backgrounds.map((b) => ratio(over(c, b), b))));

  // Text under the WCAG AA minimum: 4.5:1, or 3:1 when it is large
  window.__contrastProblems = (selector = 'body') => {
    const found = new Map();
    for (const el of document.querySelectorAll(`${selector}, ${selector} *`)) {
      const style = getComputedStyle(el);
      if (el.getClientRects().length === 0 || style.visibility === 'hidden') continue;
      const text = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data).join(' ').trim();
      const placeholder = el.placeholder && !el.value ? el.placeholder : '';
      if (!/[\p{L}\p{N}]/u.test(text || placeholder) || el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      const opacity = opacityOf(el);
      if (opacity < 0.05) continue;

      let colors;
      let backgrounds = backgroundsOf(el);
      if (!text && placeholder) colors = parseColors(getComputedStyle(el, '::placeholder').color);
      else if (clipsToText(style) && parseColors(style.webkitTextFillColor)[0]?.[3] === 0) {
        colors = parseColors(style.backgroundImage);
        backgrounds = backgroundsOf(el.parentElement);
      } else colors = parseColors(style.webkitTextFillColor || style.color);

      colors = colors.map(([r, g, b, a]) => [r, g, b, a * opacity]);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const value = worst(colors, backgrounds);
      if (value < (large ? 3 : 4.5)) {
        const name = `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ')[0]}` : ''}`;
        const label = `${name} "${(text || placeholder).slice(0, 24)}" ${value.toFixed(2)}:1`;
        const key = name + value.toFixed(1);
        if (!found.has(key)) found.set(key, label);
      }
    }
    return [...found.values()];
  };

  // Focus rings that are missing, thin or under 3:1. Call after a key press.
  window.__focusRingProblems = (selector) => {
    const found = [];
    // Rings fade in on some elements; read their final color
    const still = document.head.appendChild(document.createElement('style'));
    still.textContent = '*, *::before, *::after { transition: none !important; }';
    for (const el of document.querySelectorAll(selector)) {
      if (el.getClientRects().length === 0) continue;
      el.focus({ preventScroll: true });
      if (document.activeElement !== el) continue;
      const style = getComputedStyle(el);
      const name = `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${el.className ? `.${String(el.className).split(' ')[0]}` : ''}`;
      if (style.outlineStyle === 'none' || parseFloat(style.outlineWidth) < 2) {
        found.push(`${name} has no focus ring`);
        continue;
      }
      const behind = parseFloat(style.outlineOffset) < 0 ? el : el.parentElement;
      const value = worst(parseColors(style.outlineColor), backgroundsOf(behind));
      if (value < 3) found.push(`${name} focus ring ${value.toFixed(2)}:1`);
    }
    still.remove();
    return [...new Set(found)];
  };
}
