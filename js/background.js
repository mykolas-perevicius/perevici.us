// The dots and lines behind the page, drawn with plain WebGL
const PARTICLE_COUNT = 1000;
const SMALL_SCREEN_PARTICLE_COUNT = 200; // drawn without lines
const HALF_EXTENT = 10;    // particles drift inside a cube from -10 to 10
const LINE_DISTANCE = 2;   // particles closer than this are joined by a line
const MAX_LINES = 4000;    // about twice what 1000 particles usually need

const PARTICLE_SIZE = 0.05;
const PARTICLE_OPACITY = 0.6;
const LINE_OPACITY = 0.15;
const CAMERA_DISTANCE = 5;
const FIELD_OF_VIEW = 75;  // degrees, from top to bottom
const MAX_PIXEL_RATIO = 2;

const THEME_COLORS = {
    dark: { primary: 0x00d4ff, accent: 0x40e0d0 },
    light: { primary: 0x0078d4, accent: 0x00c9ff }
};

// One program draws both: points take their color from the particle, lines from a constant
const VERTEX_SHADER = `
    attribute vec3 position;
    attribute vec3 color;
    uniform mat3 rotation;
    uniform vec2 zoom;
    uniform float pointSize;
    varying vec3 vColor;

    const float near = 0.1;
    const float far = 1000.0;

    void main() {
        vec3 p = rotation * position;
        float depth = ${CAMERA_DISTANCE.toFixed(1)} - p.z;
        gl_Position = vec4(p.xy * zoom, (depth * (far + near) - 2.0 * far * near) / (far - near), depth);
        gl_PointSize = pointSize / depth;
        vColor = color;
    }
`;
const FRAGMENT_SHADER = `
    precision mediump float;
    uniform float opacity;
    varying vec3 vColor;

    void main() {
        gl_FragColor = vec4(vColor, opacity);
    }
`;

// Decorative only: nothing is set up when reduced motion is requested,
// and the page carries on without it when WebGL is unavailable.
export function initBackground() {
    const canvas = document.getElementById('backgroundCanvas');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
        startBackground(canvas);
    } catch (error) {
        console.warn('Background animation unavailable:', error.message);
    }
}

const themeColors = () => THEME_COLORS[document.documentElement.dataset.theme] ?? THEME_COLORS.light;

// Red, green and blue from 0 to 1
const channels = (hex) => [16, 8, 0].map((shift) => ((hex >> shift) & 255) / 255);

// Mixes by brightness of light, not by the stored numbers, so that no mixture looks darker than its ends
const toLight = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLight = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

function colorParticles(colors) {
    const { primary, accent } = themeColors();
    const from = channels(primary).map(toLight);
    const to = channels(accent).map(toLight);
    for (let i = 0; i < colors.length; i += 3) {
        const mixRatio = Math.random();
        for (let c = 0; c < 3; c++) colors[i + c] = fromLight(from[c] + (to[c] - from[c]) * mixRatio);
    }
}

// Sorts particles into cells as wide as the line distance, so each one is only
// compared with those in its own and the neighboring cells, not with all others.
function createLineFinder(particleCount) {
    const size = Math.ceil((HALF_EXTENT * 2) / LINE_DISTANCE);
    const newestInCell = new Int16Array(size ** 3);
    const nextInCell = new Int16Array(particleCount);
    // Particles overshoot the cube slightly before they bounce, hence the clamp
    const cellOf = (value) =>
        Math.min(size - 1, Math.max(0, Math.floor((value + HALF_EXTENT) / LINE_DISTANCE)));

    // Writes the two particle numbers of each line into `out` and returns the number of lines
    return function findLines(positions, out) {
        const maxLines = out.length / 2;
        let lines = 0;
        newestInCell.fill(-1);

        for (let i = 0; i < particleCount; i++) {
            const x = positions[i * 3];
            const y = positions[i * 3 + 1];
            const z = positions[i * 3 + 2];
            const cx = cellOf(x);
            const cy = cellOf(y);
            const cz = cellOf(z);

            for (let gx = Math.max(0, cx - 1); gx <= Math.min(size - 1, cx + 1); gx++) {
                for (let gy = Math.max(0, cy - 1); gy <= Math.min(size - 1, cy + 1); gy++) {
                    for (let gz = Math.max(0, cz - 1); gz <= Math.min(size - 1, cz + 1); gz++) {
                        // Cells hold only earlier particles, so each pair comes up once
                        let j = newestInCell[(gx * size + gy) * size + gz];
                        for (; j !== -1; j = nextInCell[j]) {
                            const dx = x - positions[j * 3];
                            const dy = y - positions[j * 3 + 1];
                            const dz = z - positions[j * 3 + 2];
                            if (dx * dx + dy * dy + dz * dz >= LINE_DISTANCE * LINE_DISTANCE) continue;
                            if (lines === maxLines) return lines;

                            out[lines * 2] = i;
                            out[lines * 2 + 1] = j;
                            lines++;
                        }
                    }
                }
            }

            const cell = (cx * size + cy) * size + cz;
            nextInCell[i] = newestInCell[cell];
            newestInCell[cell] = i;
        }
        return lines;
    };
}

// Compiles the program and creates the buffers; runs again after the browser drops the context
function createRenderer(gl, positions, colors, lineEnds) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'position');
    gl.bindAttribLocation(program, 1, 'color');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
        throw new Error(`shaders do not work: ${gl.getProgramInfoLog(program)}`);
    }
    gl.useProgram(program);

    const uniform = Object.fromEntries(['rotation', 'zoom', 'pointSize', 'opacity']
        .map((name) => [name, gl.getUniformLocation(program, name)]));
    const createBuffer = (target, data, usage) => {
        const buffer = gl.createBuffer();
        gl.bindBuffer(target, buffer);
        gl.bufferData(target, data, usage);
        return buffer;
    };

    const colorBuffer = createBuffer(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    createBuffer(gl.ELEMENT_ARRAY_BUFFER, lineEnds, gl.DYNAMIC_DRAW);
    // Bound last, and left bound for the update in each frame
    const positionBuffer = createBuffer(gl.ARRAY_BUFFER, positions, gl.DYNAMIC_DRAW);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(0);

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.BLEND);

    return {
        updateColors() {
            gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, colors);
            gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
        },

        resize(width, height, pixelRatio) {
            gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
            const zoom = 1 / Math.tan((FIELD_OF_VIEW / 2) * Math.PI / 180);
            gl.uniform2f(uniform.zoom, zoom * height / width, zoom);
            gl.uniform1f(uniform.pointSize, PARTICLE_SIZE * pixelRatio * height / 2);
            gl.lineWidth(pixelRatio); // most browsers draw lines one pixel wide regardless
        },

        draw({ particleCount, lineCount, rotationX, rotationY, opacity, lineOpacity }) {
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions.subarray(0, particleCount * 3));

            const [sinX, cosX, sinY, cosY] = [Math.sin(rotationX), Math.cos(rotationX), Math.sin(rotationY), Math.cos(rotationY)];
            gl.uniformMatrix3fv(uniform.rotation, false, [
                cosY, sinX * sinY, -cosX * sinY,
                0, cosX, sinX,
                sinY, -sinX * cosY, cosX * cosY
            ]);

            // Overlapping dots add up to brighter ones
            gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
            gl.enableVertexAttribArray(1);
            gl.uniform1f(uniform.opacity, opacity);
            gl.drawArrays(gl.POINTS, 0, particleCount);

            if (lineCount === 0) return;
            gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
            gl.disableVertexAttribArray(1);
            gl.vertexAttrib3f(1, ...channels(themeColors().primary));
            gl.uniform1f(uniform.opacity, lineOpacity);
            gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, lineEnds.subarray(0, lineCount * 2));
            gl.drawElements(gl.LINES, lineCount * 2, gl.UNSIGNED_SHORT, 0);
        }
    };
}

function startBackground(canvas) {
    const gl = canvas.getContext('webgl', { antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL');

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const smallScreen = window.matchMedia('(max-width: 768px)');

    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const velocities = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    for (let i = 0; i < positions.length; i++) {
        positions[i] = (Math.random() - 0.5) * 2 * HALF_EXTENT;
        velocities[i] = (Math.random() - 0.5) * 0.02;
    }
    colorParticles(colors);

    const lineEnds = new Uint16Array(MAX_LINES * 2);
    const findLines = createLineFinder(PARTICLE_COUNT);
    let renderer = createRenderer(gl, positions, colors, lineEnds);

    // The page's scroll position sets the targets; each frame moves a step closer
    let opacity = 1;
    let targetOpacity = 1;
    let lineOpacity = LINE_OPACITY;
    let targetLineOpacity = LINE_OPACITY;

    // The view turns slightly towards the mouse
    let mouseX = 0;
    let mouseY = 0;
    let rotationX = 0;
    let rotationY = 0;

    // The loop runs only while there is something to see
    let frameId = null;
    let canvasShown = true;
    let sizeChanged = true;

    function shouldRun() {
        const fadedOut = targetOpacity === 0 && opacity === 0;
        const behindResume = document.documentElement.classList.contains('word-modal-open');
        return !document.hidden && canvasShown && !reducedMotion.matches && !fadedOut &&
            !behindResume && !gl.isContextLost();
    }

    function updateLoop() {
        if (shouldRun()) {
            if (frameId === null) frameId = requestAnimationFrame(animate);
        } else if (frameId !== null) {
            cancelAnimationFrame(frameId);
            frameId = null;
        }
    }

    // Resizing clears the canvas, so it waits for the next frame to be drawn
    function applySize() {
        const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO);
        const { clientWidth: width, clientHeight: height } = canvas;
        if (width === 0 || height === 0) return; // hidden by MS-DOS mode; try again when it is back
        sizeChanged = false;
        canvas.width = Math.floor(width * pixelRatio);
        canvas.height = Math.floor(height * pixelRatio);
        renderer.resize(width, height, pixelRatio);
    }

    function animate() {
        frameId = null;
        if (sizeChanged) applySize();

        // Far fewer particles and no lines on small screens
        const particleCount = smallScreen.matches ? SMALL_SCREEN_PARTICLE_COUNT : PARTICLE_COUNT;
        for (let i = 0; i < particleCount * 3; i++) {
            positions[i] += velocities[i];
            // Bounce at the sides of the cube
            if (Math.abs(positions[i]) > HALF_EXTENT) velocities[i] *= -1;
        }

        rotationX += (mouseY * 0.001 - rotationX) * 0.05;
        rotationY += (mouseX * 0.001 - rotationY) * 0.05;
        opacity += (targetOpacity - opacity) * 0.1;
        lineOpacity += (targetLineOpacity - lineOpacity) * 0.1;

        // Finish the fade, so that the last frame before the loop stops is blank
        if (targetOpacity === 0 && opacity < 0.005) {
            opacity = 0;
            lineOpacity = 0;
        }

        renderer.draw({
            particleCount,
            lineCount: smallScreen.matches ? 0 : findLines(positions, lineEnds),
            rotationX,
            rotationY,
            opacity: opacity * PARTICLE_OPACITY,
            lineOpacity
        });
        updateLoop();
    }

    // Full strength in the hero, dimmer along the experience and projects, and gone once the
    // contact section, which is opaque, covers half the screen or the page ends
    function updateScrollOpacity() {
        const viewport = window.innerHeight;
        const hero = document.querySelector('.hero');
        const contact = document.getElementById('contact');
        const pageEnd = document.documentElement.scrollHeight - viewport;

        const start = (hero ? hero.offsetTop + hero.offsetHeight : viewport) * 0.7;
        const end = Math.min(pageEnd - 2, contact ? contact.offsetTop - viewport / 2 : Infinity);

        if (window.scrollY > 0 && window.scrollY >= end) {
            targetOpacity = 0;
            targetLineOpacity = 0;
        } else {
            const progress = Math.min(1, Math.max(0, (window.scrollY - start) / Math.max(1, end - start)));
            targetOpacity = 1 - 0.7 * progress;
            targetLineOpacity = LINE_OPACITY - 0.1 * progress;
        }
        updateLoop();
    }

    let scrollTicking = false;
    window.addEventListener('scroll', () => {
        if (scrollTicking) return;
        scrollTicking = true;
        requestAnimationFrame(() => {
            scrollTicking = false;
            updateScrollOpacity();
        });
    }, { passive: true });

    window.addEventListener('resize', () => {
        sizeChanged = true;
        updateScrollOpacity();
    });
    // The project filter changes the page's length without a scroll or a resize
    if ('ResizeObserver' in window) new ResizeObserver(updateScrollOpacity).observe(document.body);

    document.addEventListener('mousemove', (event) => {
        mouseX = event.clientX - window.innerWidth / 2;
        mouseY = event.clientY - window.innerHeight / 2;
    });

    // Follow the theme, and pause behind the resume window
    new MutationObserver((changes) => {
        if (changes.some((change) => change.attributeName === 'data-theme')) {
            colorParticles(colors);
            renderer.updateColors();
        }
        updateLoop();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] });

    document.addEventListener('visibilitychange', updateLoop);
    reducedMotion.addEventListener?.('change', updateLoop);
    if ('IntersectionObserver' in window) {
        // Reports the canvas as gone while MS-DOS mode hides it
        new IntersectionObserver((entries) => {
            canvasShown = entries[entries.length - 1].isIntersecting;
            updateLoop();
        }).observe(canvas);
    }

    // Phones drop the context of a page that was in the background for a while
    canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault(); // allows the browser to restore it
        updateLoop();
    });
    canvas.addEventListener('webglcontextrestored', () => {
        renderer = createRenderer(gl, positions, colors, lineEnds);
        sizeChanged = true;
        updateLoop();
    });

    updateScrollOpacity();
}
