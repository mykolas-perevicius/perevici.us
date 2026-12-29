// Three.js 3D Background Module
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';

const PARTICLE_COUNT = 1000;
const SMALL_SCREEN_PARTICLE_COUNT = 200; // drawn without lines
const HALF_EXTENT = 10;    // particles drift inside a cube from -10 to 10
const LINE_DISTANCE = 2;   // particles closer than this are joined by a line
const MAX_LINES = 4000;    // about twice what 1000 particles usually need

// Decorative only: skip the download entirely when reduced motion is requested,
// and carry on without it when the CDN or WebGL is unavailable.
export async function initThreeBackground() {
    const canvas = document.getElementById('threejsBackground');
    if (!canvas) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    try {
        await loadThree();
        startBackground(canvas, window.THREE);
    } catch (error) {
        console.warn('Background animation unavailable:', error.message);
    }
}

function loadThree() {
    if (window.THREE) return Promise.resolve();
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = THREE_URL;
        script.onload = resolve;
        script.onerror = () => reject(new Error('could not load Three.js'));
        document.head.appendChild(script);
    });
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

    // Writes the end points of each line into `out` and returns the number of lines
    return function findLines(positions, out) {
        const maxLines = out.length / 6;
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

                            const o = lines * 6;
                            out[o] = x;
                            out[o + 1] = y;
                            out[o + 2] = z;
                            out[o + 3] = positions[j * 3];
                            out[o + 4] = positions[j * 3 + 1];
                            out[o + 5] = positions[j * 3 + 2];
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

function startBackground(canvas, THREE) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const smallScreen = window.matchMedia('(max-width: 768px)');

    // Section-based opacity targets for depth effect
    const SECTION_OPACITY = {
        hero: 1.0,       // 100% - full vibrancy at top
        projects: 0.3,   // 30% - dimmed for content focus
        experience: 0.1, // 10% - subtle background
        footer: 0.0      // 0% - solid background
    };

    let currentOpacity = 1.0;
    let targetOpacity = 1.0;
    let currentLineOpacity = 0.15;
    let targetLineOpacity = 0.15;

    // Scene setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({
        canvas: canvas,
        alpha: true,
        antialias: true
    });

    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    camera.position.z = 5;

    // Create particle system
    const particleCount = PARTICLE_COUNT;
    const particles = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);

    // Get theme colors
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const primaryColor = new THREE.Color(isDark ? 0x00d4ff : 0x0078d4);
    const accentColor = new THREE.Color(isDark ? 0x40e0d0 : 0x00c9ff);

    for (let i = 0; i < particleCount; i++) {
        // Random positions
        positions[i * 3] = (Math.random() - 0.5) * 20;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 20;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 20;

        // Random velocities
        velocities[i * 3] = (Math.random() - 0.5) * 0.02;
        velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.02;
        velocities[i * 3 + 2] = (Math.random() - 0.5) * 0.02;

        // Gradient colors between primary and accent
        const mixRatio = Math.random();
        const color = new THREE.Color().lerpColors(primaryColor, accentColor, mixRatio);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
    }

    particles.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    particles.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const particleMaterial = new THREE.PointsMaterial({
        size: 0.05,
        vertexColors: true,
        transparent: true,
        opacity: 0.6,
        blending: THREE.AdditiveBlending
    });

    const particleSystem = new THREE.Points(particles, particleMaterial);
    scene.add(particleSystem);

    // Create connecting lines between nearby particles
    const lineGeometry = new THREE.BufferGeometry();
    const lineMaterial = new THREE.LineBasicMaterial({
        color: isDark ? 0x00d4ff : 0x0078d4,
        transparent: true,
        opacity: 0.15
    });
    // One buffer for all frames; only the part in use is drawn
    const linePositions = new Float32Array(MAX_LINES * 6);
    const lineAttribute = new THREE.BufferAttribute(linePositions, 3);
    lineAttribute.setUsage(THREE.DynamicDrawUsage);
    lineGeometry.setAttribute('position', lineAttribute);
    const lineSegments = new THREE.LineSegments(lineGeometry, lineMaterial);
    lineSegments.frustumCulled = false;
    scene.add(lineSegments);
    const findLines = createLineFinder(particleCount);

    // Far fewer particles and no lines on small screens
    let activeCount = particleCount;
    function applyScreenSize() {
        activeCount = smallScreen.matches ? SMALL_SCREEN_PARTICLE_COUNT : particleCount;
        particles.setDrawRange(0, activeCount);
        lineSegments.visible = !smallScreen.matches;
    }
    applyScreenSize();
    smallScreen.addEventListener?.('change', applyScreenSize);

    // Animation loop
    let mouseX = 0;
    let mouseY = 0;
    let targetRotationX = 0;
    let targetRotationY = 0;

    // The loop runs only while there is something to see
    let frameId = null;
    let canvasShown = true;

    function shouldRun() {
        const fadedOut = targetOpacity === 0 && currentOpacity === 0;
        return !document.hidden && canvasShown && !reducedMotion.matches && !fadedOut;
    }

    function updateLoop() {
        if (shouldRun()) {
            if (frameId === null) frameId = requestAnimationFrame(animate);
        } else if (frameId !== null) {
            cancelAnimationFrame(frameId);
            frameId = null;
        }
    }

    function animate() {
        frameId = null;

        const positions = particleSystem.geometry.attributes.position.array;

        // Update particle positions
        for (let i = 0; i < activeCount; i++) {
            positions[i * 3] += velocities[i * 3];
            positions[i * 3 + 1] += velocities[i * 3 + 1];
            positions[i * 3 + 2] += velocities[i * 3 + 2];

            // Bounce particles at boundaries
            if (Math.abs(positions[i * 3]) > 10) velocities[i * 3] *= -1;
            if (Math.abs(positions[i * 3 + 1]) > 10) velocities[i * 3 + 1] *= -1;
            if (Math.abs(positions[i * 3 + 2]) > 10) velocities[i * 3 + 2] *= -1;
        }

        // Draw lines between nearby particles
        if (lineSegments.visible) {
            lineGeometry.setDrawRange(0, findLines(positions, linePositions) * 2);
            lineAttribute.needsUpdate = true;
        }

        particleSystem.geometry.attributes.position.needsUpdate = true;

        // Smooth camera rotation based on mouse
        targetRotationX += (mouseY * 0.001 - targetRotationX) * 0.05;
        targetRotationY += (mouseX * 0.001 - targetRotationY) * 0.05;

        particleSystem.rotation.x = targetRotationX;
        particleSystem.rotation.y = targetRotationY;
        lineSegments.rotation.x = targetRotationX;
        lineSegments.rotation.y = targetRotationY;

        // Auto-rotate slowly
        particleSystem.rotation.y += 0.0005;
        lineSegments.rotation.y += 0.0005;

        // Smoothly interpolate opacity based on scroll position
        currentOpacity += (targetOpacity - currentOpacity) * 0.1;
        currentLineOpacity += (targetLineOpacity - currentLineOpacity) * 0.1;

        // Finish the fade, so that the last frame before the loop stops is blank
        if (targetOpacity === 0 && currentOpacity < 0.005) {
            currentOpacity = 0;
            currentLineOpacity = 0;
        }

        particleMaterial.opacity = currentOpacity * 0.6; // Base opacity was 0.6
        lineMaterial.opacity = currentLineOpacity;

        renderer.render(scene, camera);
        updateLoop();
    }

    // Mouse interaction
    document.addEventListener('mousemove', (event) => {
        mouseX = event.clientX - window.innerWidth / 2;
        mouseY = event.clientY - window.innerHeight / 2;
    });

    // Linear interpolation helper
    function lerp(start, end, t) {
        return start + (end - start) * t;
    }

    function updateScrollOpacity() {
        const scrollY = window.scrollY;
        const windowHeight = window.innerHeight;

        // Get section positions (with fallbacks)
        const heroSection = document.querySelector('.hero');
        const projectsSection = document.getElementById('projects');
        const experienceSection = document.getElementById('experience');
        const footerSection = document.querySelector('.footer');

        const heroEnd = heroSection ? heroSection.offsetTop + heroSection.offsetHeight : windowHeight;
        const projectsEnd = projectsSection ? projectsSection.offsetTop + projectsSection.offsetHeight : heroEnd + windowHeight;
        const experienceEnd = experienceSection ? experienceSection.offsetTop + experienceSection.offsetHeight : projectsEnd + windowHeight;

        // Calculate which section we're in and interpolate
        if (scrollY < heroEnd * 0.7) {
            // In hero
            targetOpacity = SECTION_OPACITY.hero;
            targetLineOpacity = 0.15;
        } else if (scrollY < projectsEnd * 0.8) {
            // In projects - interpolate from hero to projects
            const progress = (scrollY - heroEnd * 0.7) / (projectsEnd * 0.8 - heroEnd * 0.7);
            targetOpacity = lerp(SECTION_OPACITY.hero, SECTION_OPACITY.projects, Math.min(progress, 1));
            targetLineOpacity = lerp(0.15, 0.05, Math.min(progress, 1));
        } else if (scrollY < experienceEnd * 0.9) {
            // In experience
            const progress = (scrollY - projectsEnd * 0.8) / (experienceEnd * 0.9 - projectsEnd * 0.8);
            targetOpacity = lerp(SECTION_OPACITY.projects, SECTION_OPACITY.experience, Math.min(progress, 1));
            targetLineOpacity = lerp(0.05, 0.02, Math.min(progress, 1));
        } else {
            // Footer
            targetOpacity = SECTION_OPACITY.footer;
            targetLineOpacity = 0;
        }
        updateLoop();
    }

    // Throttled scroll handler for depth-aware opacity
    let scrollTicking = false;
    window.addEventListener('scroll', () => {
        if (!scrollTicking) {
            requestAnimationFrame(() => {
                updateScrollOpacity();
                scrollTicking = false;
            });
            scrollTicking = true;
        }
    });

    // Initial call to set opacity on load
    updateScrollOpacity();

    // Handle window resize
    function handleResize() {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    }

    window.addEventListener('resize', handleResize);

    // Handle theme changes
    function updateTheme() {
        const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
        const primaryColor = new THREE.Color(isDark ? 0x00d4ff : 0x0078d4);
        const accentColor = new THREE.Color(isDark ? 0x40e0d0 : 0x00c9ff);

        const colors = particleSystem.geometry.attributes.color.array;
        for (let i = 0; i < particleCount; i++) {
            const mixRatio = Math.random();
            const color = new THREE.Color().lerpColors(primaryColor, accentColor, mixRatio);
            colors[i * 3] = color.r;
            colors[i * 3 + 1] = color.g;
            colors[i * 3 + 2] = color.b;
        }
        particleSystem.geometry.attributes.color.needsUpdate = true;

        lineMaterial.color.set(isDark ? 0x00d4ff : 0x0078d4);
    }

    // Watch for theme changes
    const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
            if (mutation.attributeName === 'data-theme') {
                updateTheme();
            }
        });
    });

    observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
    });

    document.addEventListener('visibilitychange', updateLoop);
    reducedMotion.addEventListener?.('change', updateLoop);
    if ('IntersectionObserver' in window) {
        // Reports the canvas as gone while MS-DOS mode hides it
        new IntersectionObserver((entries) => {
            canvasShown = entries[entries.length - 1].isIntersecting;
            updateLoop();
        }).observe(canvas);
    }

    updateLoop();
}
