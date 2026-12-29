#!/usr/bin/env node
// Draws og-image.png, the picture shown with shared links: the name and the address on the
// site's dots-and-lines background. Needs nothing but Node, and gives the same pixels everywhere.
//   node scripts/generate-og.js           writes the image
//   node scripts/generate-og.js --check   fails when the image in the repo is not this one
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const FILE = path.join(__dirname, '..', 'og-image.png');
const WIDTH = 1200;
const HEIGHT = 630;

// The dark theme's colors (css/theme.css)
const BACKGROUND = [0x0a, 0x0a, 0x0a];
const TEXT = [0xf3, 0xf4, 0xf6];
const PRIMARY = [0x00, 0xd4, 0xff];
const ACCENT = [0x40, 0xe0, 0xd0];
const SPARK = [0xff, 0x00, 0xff];

// Letter outlines, 2048 units to the em, so that no font has to be installed:
// Inter Bold for the name and DejaVu Sans Mono for the address
const OUTLINES = {
    first: { width: 8456, path: 'M135 0L438 0L438 -703C438 -815 430 -1034 427 -1215C480 -1015 540 -806 575 -703L826 0L1083 0L1330 -703C1365 -809 1428 -1026 1478 -1227C1475 -1039 1467 -815 1467 -703L1467 0L1774 0L1774 -1490L1304 -1490L1066 -806C1036 -711 990 -512 956 -351C921 -513 875 -712 845 -806L603 -1490L135 -1490L135 0M2049 396C2092 413 2166 426 2245 426C2469 426 2587 313 2655 132L3130 -1118L2815 -1118L2619 -538C2587 -442 2561 -346 2538 -246C2517 -345 2497 -441 2467 -538L2279 -1118L1960 -1118L2380 3L2372 63C2359 175 2276 212 2155 179L2118 170L2049 396M3295 0L3595 0L3595 -359L3681 -456L3993 0L4346 0L3907 -633L4325 -1118L3978 -1118L3612 -688L3595 -688L3595 -1490L3295 -1490L3295 0M4937 22C5273 22 5484 -210 5484 -554C5484 -900 5273 -1132 4937 -1132C4600 -1132 4390 -900 4390 -554C4390 -210 4600 22 4937 22M4937 -214C4777 -214 4696 -360 4696 -555C4696 -753 4777 -896 4937 -896C5097 -896 5179 -752 5179 -555C5179 -360 5097 -214 4937 -214M5993 -1490L5693 -1490L5693 0L5993 0L5993 -1490M6560 22C6725 22 6833 -51 6887 -155L6897 -155L6897 0L7181 0L7181 -753C7181 -1024 6947 -1132 6707 -1132C6457 -1132 6277 -1021 6220 -827L6495 -781C6519 -853 6590 -910 6706 -910C6818 -910 6881 -856 6881 -761L6881 -756C6881 -683 6802 -675 6610 -656C6390 -635 6188 -563 6188 -313C6188 -92 6347 22 6560 22M6645 -189C6546 -189 6476 -234 6476 -321C6476 -411 6550 -454 6661 -470C6727 -479 6846 -495 6883 -521L6883 -400C6883 -282 6785 -189 6645 -189M7881 22C8174 22 8381 -125 8381 -345C8381 -504 8277 -603 8061 -647L7860 -687C7754 -709 7716 -748 7716 -804C7716 -871 7792 -917 7890 -917C7999 -917 8062 -863 8086 -787L8352 -834C8310 -1016 8151 -1132 7886 -1132C7603 -1132 7416 -1000 7416 -785C7416 -618 7522 -512 7738 -468L7931 -428C8029 -408 8075 -372 8075 -313C8075 -246 8004 -198 7890 -198C7767 -198 7695 -249 7666 -354L7387 -306C7426 -98 7611 22 7881 22' },
    last: { width: 10462, path: 'M135 0L440 0L440 -487L709 -487C1052 -487 1249 -692 1249 -987C1249 -1280 1055 -1490 716 -1490L135 -1490L135 0M440 -733L440 -1238L659 -1238C846 -1238 934 -1137 934 -987C934 -837 846 -733 660 -733L440 -733M1943 22C2203 22 2381 -99 2436 -285L2164 -336C2132 -250 2053 -204 1948 -204C1797 -204 1695 -298 1688 -481L2453 -481L2453 -565C2453 -947 2220 -1132 1928 -1132C1601 -1132 1391 -898 1391 -553C1391 -200 1601 22 1943 22M1690 -669C1702 -807 1788 -906 1931 -906C2070 -906 2149 -815 2164 -669L1690 -669M2658 0L2958 0L2958 -636C2958 -775 3059 -870 3197 -870C3241 -870 3300 -863 3327 -855L3327 -1123C3300 -1129 3261 -1133 3230 -1133C3104 -1133 3001 -1061 2960 -923L2948 -923L2948 -1118L2658 -1118L2658 0M3947 22C4207 22 4385 -99 4440 -285L4168 -336C4136 -250 4057 -204 3952 -204C3801 -204 3699 -298 3692 -481L4457 -481L4457 -565C4457 -947 4224 -1132 3932 -1132C3605 -1132 3395 -898 3395 -553C3395 -200 3605 22 3947 22M3694 -669C3706 -807 3792 -906 3935 -906C4074 -906 4153 -815 4168 -669L3694 -669M4940 0L5281 0L5694 -1118L5379 -1118L5193 -538C5162 -437 5138 -337 5115 -233C5091 -337 5066 -438 5035 -538L4847 -1118L4528 -1118L4940 0M5853 0L6153 0L6153 -1118L5853 -1118L5853 0M6003 -1264C6093 -1264 6168 -1332 6168 -1418C6168 -1503 6093 -1572 6003 -1572C5912 -1572 5838 -1503 5838 -1418C5838 -1332 5912 -1264 6003 -1264M6908 22C7176 22 7365 -123 7407 -358L7128 -409C7104 -288 7027 -214 6911 -214C6751 -214 6667 -355 6667 -555C6667 -757 6751 -896 6911 -896C7027 -896 7101 -824 7126 -708L7405 -760C7363 -990 7173 -1132 6908 -1132C6571 -1132 6361 -900 6361 -554C6361 -210 6571 22 6908 22M7613 0L7913 0L7913 -1118L7613 -1118L7613 0M7763 -1264C7853 -1264 7928 -1332 7928 -1418C7928 -1503 7853 -1572 7763 -1572C7672 -1572 7598 -1503 7598 -1418C7598 -1332 7672 -1264 7763 -1264M8553 14C8723 14 8837 -74 8900 -232L8904 0L9188 0L9188 -1118L8887 -1118L8887 -471C8887 -323 8797 -237 8670 -237C8544 -237 8468 -320 8468 -459L8468 -1118L8168 -1118L8168 -407C8168 -145 8321 14 8553 14M9887 22C10180 22 10387 -125 10387 -345C10387 -504 10283 -603 10067 -647L9866 -687C9760 -709 9722 -748 9722 -804C9722 -871 9798 -917 9896 -917C10005 -917 10068 -863 10092 -787L10358 -834C10316 -1016 10157 -1132 9892 -1132C9609 -1132 9422 -1000 9422 -785C9422 -618 9528 -512 9744 -468L9937 -428C10035 -408 10081 -372 10081 -313C10081 -246 10010 -198 9896 -198C9773 -198 9701 -249 9672 -354L9393 -306C9432 -98 9617 22 9887 22' },
    address: { width: 13563, path: 'M375 -141L375 426L190 426L190 -1120L375 -1120L375 -977Q421 -1060 497 -1103Q574 -1147 674 -1147Q877 -1147 992 -990Q1108 -833 1108 -555Q1108 -282 992 -126Q876 29 674 29Q572 29 495 -14Q419 -58 375 -141M915 -559Q915 -773 847 -882Q780 -991 647 -991Q513 -991 444 -881Q375 -772 375 -559Q375 -347 444 -237Q513 -127 647 -127Q780 -127 847 -236Q915 -345 915 -559M2345 -606L2345 -516L1548 -516L1548 -510Q1548 -327 1643 -227Q1739 -127 1913 -127Q2001 -127 2097 -155Q2193 -183 2302 -240L2302 -57Q2197 -14 2099 7Q2002 29 1911 29Q1650 29 1503 -127Q1356 -284 1356 -559Q1356 -827 1500 -987Q1644 -1147 1884 -1147Q2098 -1147 2221 -1002Q2345 -857 2345 -606M2161 -660Q2157 -822 2084 -906Q2012 -991 1876 -991Q1743 -991 1657 -903Q1571 -815 1555 -659L2161 -660M3621 -889Q3562 -935 3501 -956Q3440 -977 3367 -977Q3195 -977 3104 -869Q3013 -761 3013 -557L3013 0L2828 0L2828 -1120L3013 -1120L3013 -901Q3059 -1020 3154 -1083Q3250 -1147 3381 -1147Q3449 -1147 3508 -1130Q3567 -1113 3621 -1077L3621 -889M4811 -606L4811 -516L4014 -516L4014 -510Q4014 -327 4109 -227Q4205 -127 4379 -127Q4467 -127 4563 -155Q4659 -183 4768 -240L4768 -57Q4663 -14 4565 7Q4468 29 4377 29Q4116 29 3969 -127Q3822 -284 3822 -559Q3822 -827 3966 -987Q4110 -1147 4350 -1147Q4564 -1147 4687 -1002Q4811 -857 4811 -606M4627 -660Q4623 -822 4550 -906Q4478 -991 4342 -991Q4209 -991 4123 -903Q4037 -815 4021 -659L4627 -660M5032 -1120L5223 -1120L5548 -180L5874 -1120L6065 -1120L5667 0L5430 0L5032 -1120M6421 -1120L6892 -1120L6892 -143L7257 -143L7257 0L6343 0L6343 -143L6708 -143L6708 -977L6421 -977L6421 -1120M6708 -1556L6892 -1556L6892 -1323L6708 -1323L6708 -1556M8459 -57Q8385 -14 8306 7Q8228 29 8146 29Q7886 29 7739 -127Q7593 -283 7593 -559Q7593 -835 7739 -991Q7886 -1147 8146 -1147Q8227 -1147 8304 -1126Q8381 -1105 8459 -1061L8459 -868Q8386 -933 8312 -962Q8239 -991 8146 -991Q7973 -991 7880 -879Q7787 -767 7787 -559Q7787 -352 7880 -239Q7974 -127 8146 -127Q8242 -127 8318 -156Q8394 -186 8459 -248L8459 -57M8887 -1120L9358 -1120L9358 -143L9723 -143L9723 0L8809 0L8809 -143L9174 -143L9174 -977L8887 -977L8887 -1120M9174 -1556L9358 -1556L9358 -1323L9174 -1323L9174 -1556M10353 -305L10605 -305L10605 0L10353 0L10353 -305M11292 -424L11292 -1118L11476 -1118L11476 -424Q11476 -273 11529 -202Q11583 -131 11695 -131Q11825 -131 11894 -222Q11963 -314 11963 -485L11963 -1118L12148 -1118L12148 0L11963 0L11963 -168Q11914 -71 11829 -21Q11745 29 11632 29Q11460 29 11376 -83Q11292 -196 11292 -424M13303 -1081L13303 -901Q13224 -947 13144 -970Q13064 -993 12981 -993Q12856 -993 12794 -952Q12733 -912 12733 -829Q12733 -754 12779 -717Q12825 -680 13008 -645L13082 -631Q13219 -605 13289 -527Q13360 -449 13360 -324Q13360 -158 13242 -64Q13124 29 12914 29Q12831 29 12740 11Q12649 -6 12543 -41L12543 -231Q12646 -178 12740 -151Q12834 -125 12918 -125Q13040 -125 13107 -174Q13174 -224 13174 -313Q13174 -441 12929 -490L12921 -492L12852 -506Q12693 -537 12620 -610Q12547 -684 12547 -811Q12547 -972 12656 -1059Q12765 -1147 12967 -1147Q13057 -1147 13140 -1130Q13223 -1114 13303 -1081' },
};

const pixels = new Float64Array(WIDTH * HEIGHT * 3);
for (let i = 0; i < pixels.length; i++) pixels[i] = BACKGROUND[i % 3];

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function paint(x, y, color, alpha) {
    if (x < 0 || y < 0 || x >= WIDTH || y >= HEIGHT || alpha <= 0) return;
    const o = (y * WIDTH + x) * 3;
    for (let i = 0; i < 3; i++) pixels[o + i] += (color[i] - pixels[o + i]) * Math.min(1, alpha);
}

// How much of the pixel that starts at `p` lies between `from` and `to`
const overlap = (p, from, to) => Math.max(0, Math.min(p + 1, to) - Math.max(p, from));

function fillRect(left, top, width, height, colorAt, alpha = 1) {
    for (let y = Math.floor(top); y < top + height; y++) {
        for (let x = Math.floor(left); x < left + width; x++) {
            paint(x, y, colorAt(x), alpha * overlap(x, left, left + width) * overlap(y, top, top + height));
        }
    }
}

// One pixel wide, softened by the distance to the middle of the line
function drawLine(x1, y1, x2, y2, color, alphaAt) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    const steep = Math.abs(y2 - y1) > Math.abs(x2 - x1);
    const [from, to] = steep ? [Math.min(y1, y2), Math.max(y1, y2)] : [Math.min(x1, x2), Math.max(x1, x2)];
    const limit = steep ? HEIGHT : WIDTH;
    for (let a = Math.max(0, Math.round(from)); a <= Math.min(limit - 1, to); a++) {
        const b = steep ? x1 + (a - y1) * (x2 - x1) / (y2 - y1) : y1 + (a - x1) * (y2 - y1) / (x2 - x1);
        for (let c = Math.floor(b) - 1; c <= Math.floor(b) + 2; c++) {
            const distance = Math.abs(c - b) * (steep ? Math.abs(y2 - y1) : Math.abs(x2 - x1)) / length;
            const [x, y] = steep ? [c, a] : [a, c];
            paint(x, y, color, alphaAt(x, y) * Math.max(0, 1 - distance));
        }
    }
}

// Straight edges for an outline, curves cut into short pieces
function edgesOf(outline, scale, left, baseline) {
    const edges = [];
    let start = [0, 0];
    let at = [0, 0];
    const to = (point) => { edges.push([...at, ...point]); at = point; };
    for (const [, command, body] of outline.matchAll(/([MLQC])([^MLQC]*)/g)) {
        const n = body.trim().split(/\s+/).map(Number);
        const points = [at];
        for (let i = 0; i < n.length; i += 2) points.push([left + n[i] * scale, baseline + n[i + 1] * scale]);
        if (command === 'M') {
            if (at !== start) to(start);
            start = at = points[1];
        } else if (command === 'L') {
            to(points[1]);
        } else {
            const steps = 12;
            for (let step = 1; step <= steps; step++) {
                let curve = points;
                while (curve.length > 1) curve = curve.slice(1).map((p, i) => mix(curve[i], p, step / steps));
                to(curve[0]);
            }
        }
    }
    if (at !== start) to(start);
    return edges;
}

function drawText({ width, path: outline }, size, center, baseline, colorAt) {
    const scale = size / 2048;
    const left = center - (width * scale) / 2;
    const edges = edgesOf(outline, scale, left, baseline);
    const rows = 8; // samples per pixel row; across, the coverage is exact

    for (let y = Math.floor(baseline - size); y < baseline + size * 0.4; y++) {
        const coverage = new Float64Array(WIDTH);
        for (let row = 0; row < rows; row++) {
            const sampleY = y + (row + 0.5) / rows;
            const crossings = [];
            for (const [x1, y1, x2, y2] of edges) {
                if ((y1 <= sampleY) === (y2 <= sampleY)) continue;
                crossings.push([x1 + (sampleY - y1) * (x2 - x1) / (y2 - y1), y2 > y1 ? 1 : -1]);
            }
            crossings.sort((a, b) => a[0] - b[0]);
            let winding = 0;
            for (let i = 0; i < crossings.length - 1; i++) {
                winding += crossings[i][1];
                if (winding === 0) continue;
                const [from, to] = [crossings[i][0], crossings[i + 1][0]];
                for (let x = Math.floor(from); x < to; x++) coverage[x] += overlap(x, from, to) / rows;
            }
        }
        for (let x = 0; x < WIDTH; x++) paint(x, y, colorAt(x), coverage[x]);
    }
}

// The same cube of dots as on the page, seen by the same camera, at a fixed moment
function drawBackground() {
    let seed = 7;
    const random = () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const zoom = HEIGHT / 2 / Math.tan((75 / 2) * Math.PI / 180);
    const dots = Array.from({ length: 1000 }, () => {
        const [x, y, z] = [0, 0, 0].map(() => (random() - 0.5) * 20);
        const depth = 5 - z;
        return { x, y, z, depth, left: WIDTH / 2 + (x * zoom) / depth, top: HEIGHT / 2 - (y * zoom) / depth, color: mix(PRIMARY, ACCENT, random()) };
    }).filter((dot) => dot.depth > 2.5);

    // Quieter behind the words
    const clear = (x, y) => Math.min(1, 0.12 + Math.hypot((x - WIDTH / 2) / 520, (y - HEIGHT / 2) / 270) ** 3);
    dots.forEach((a, i) => {
        for (const b of dots.slice(0, i)) {
            if ((a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 >= 4) continue;
            drawLine(a.left, a.top, b.left, b.top, PRIMARY, (x, y) => 0.2 * clear(x, y));
        }
    });
    for (const { left, top, depth, color } of dots) {
        const size = Math.max(1.5, (0.07 * HEIGHT / 2) / depth);
        fillRect(left - size / 2, top - size / 2, size, size, () => color, 0.8 * clear(left, top));
    }
}

// The heading's gradient, laid once across both lines of the name
function nameColor(x) {
    const stops = [[0, TEXT], [0.45, PRIMARY], [0.55, SPARK], [0.65, PRIMARY], [1, TEXT]];
    const at = Math.min(1, Math.max(0, (x - 220) / 760));
    const next = Math.max(1, stops.findIndex(([position]) => position >= at));
    const [[from, a], [to, b]] = [stops[next - 1], stops[next]];
    return mix(a, b, (at - from) / (to - from));
}

function encode() {
    const stride = WIDTH * 3 + 1;
    const raw = Buffer.alloc(stride * HEIGHT);
    const value = (x, y) => (x < 0 || y < 0 ? 0 : Math.round(pixels[y * WIDTH * 3 + x]));
    for (let y = 0; y < HEIGHT; y++) {
        raw[y * stride] = 2; // each row stored as the difference to the one above
        for (let x = 0; x < WIDTH * 3; x++) raw[y * stride + 1 + x] = value(x, y) - value(x, y - 1);
    }
    return raw;
}

function crc32(buffer) {
    let crc = 0xffffffff;
    for (const byte of buffer) {
        crc ^= byte;
        for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
    const body = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    const crc = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, crc]);
}

function png(raw) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(WIDTH, 0);
    header.writeUInt32BE(HEIGHT, 4);
    header.set([8, 2], 8); // 8 bits a channel, no transparency
    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk('IHDR', header),
        chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
        chunk('IEND', Buffer.alloc(0)),
    ]);
}

// The pixel rows inside a file written by png(), whatever zlib version packed them
function rowsIn(file) {
    for (let at = 8; at < file.length; at += 12 + file.readUInt32BE(at)) {
        if (file.toString('latin1', at + 4, at + 8) === 'IDAT') {
            return zlib.inflateSync(file.subarray(at + 8, at + 8 + file.readUInt32BE(at)));
        }
    }
    return Buffer.alloc(0);
}

drawBackground();
drawText(OUTLINES.first, 148, WIDTH / 2, 252, nameColor);
drawText(OUTLINES.last, 148, WIDTH / 2, 402, nameColor);
fillRect(WIDTH / 2 - 45, 456, 90, 5, (x) => mix(PRIMARY, ACCENT, (x - WIDTH / 2 + 45) / 90));
drawText(OUTLINES.address, 46, WIDTH / 2, 526, () => PRIMARY);
const raw = encode();

if (process.argv.includes('--check')) {
    if (!rowsIn(fs.readFileSync(FILE)).equals(raw)) {
        console.error('og-image.png is out of date: run node scripts/generate-og.js');
        process.exit(1);
    }
    console.log('og-image.png is up to date.');
} else {
    fs.writeFileSync(FILE, png(raw));
    console.log('Wrote og-image.png');
}
