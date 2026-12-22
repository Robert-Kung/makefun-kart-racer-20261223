// Everything beyond the road: sky, sun, clouds, headlands and the sea. The panorama is painted once
// per circuit and slid sideways as the road turns.
import { hash } from './random.js';
import { alpha, circle, glow, mix, poly, rgb } from './paint.js';
import { bearing } from './projection.js';

const PAN = 4096;
const TALL = 350;
const SEA_LINE = 330;

function cloud(ctx, x, y, size, color, seed) {
	for (let i = 0; i < 11; i++) {
		const a = (i / 10) * 2 - 1;
		const r = size * (0.34 + 0.3 * hash(seed + i)) * (1.05 - Math.abs(a) * 0.65);
		circle(ctx, x + a * size * 1.7, y - r * 0.5, r, color);
	}
	ctx.fillRect(x - size * 1.7, y - size * 0.2, size * 3.4, size * 0.3);
}

function ridge(ctx, base, height, step, color, seed, gapEvery) {
	ctx.fillStyle = color;
	ctx.beginPath();
	ctx.moveTo(0, base);
	const count = PAN / step;
	for (let i = 0; i <= count; i++) {
		const k = i % count;
		const land = Math.sin((k / count) * Math.PI * 2 * gapEvery + seed);
		const h = Math.max(0, land * 0.75 + 0.35) * height * (0.55 + 0.6 * hash(seed + k) * 0.6 + 0.3 * hash(seed + (k >> 2)));
		ctx.lineTo(i * step, base - h);
	}
	ctx.lineTo(PAN, base);
	ctx.fill();
}

/** Little hill towns: stacked cream and terracotta houses along the nearest headland. */
function village(ctx, x, y, seed) {
	for (let i = 0; i < 26; i++) {
		const row = Math.floor(i / 9);
		const hx = x + (hash(seed + i) - 0.5) * (190 - row * 44);
		const hy = y - row * 15 - hash(seed + i * 3) * 6;
		const w = 10 + hash(seed + i * 5) * 9;
		ctx.fillStyle = ['#fff1d6', '#ffe0b0', '#f7c79a', '#fbe9d0'][i % 4];
		ctx.fillRect(hx, hy - 14, w, 16);
		ctx.fillStyle = '#c65a34';
		ctx.fillRect(hx - 1, hy - 17, w + 2, 4);
		ctx.fillStyle = '#5b6b80';
		ctx.fillRect(hx + w * 0.3, hy - 9, 2.4, 4);
	}
}

function lighthouse(ctx, x, y) {
	ctx.fillStyle = '#8a5a48';
	ctx.beginPath();
	ctx.ellipse(x, y + 2, 46, 11, 0, Math.PI, 0);
	ctx.fill();
	for (let k = 0; k < 6; k++) {
		const [low, high] = [7 - k * 0.5, 6.5 - k * 0.5];
		poly(ctx, [[x - low, y - 8 - k * 11], [x + low, y - 8 - k * 11], [x + high, y - 19 - k * 11], [x - high, y - 19 - k * 11]], k % 2 ? '#fff6e4' : '#d8402c');
	}
	glow(ctx, x, y - 80, 26, '#fff0b0', 0.95);
	ctx.fillStyle = '#fff3c0';
	ctx.fillRect(x - 4, y - 84, 8, 10);
	poly(ctx, [[x - 7, y - 84], [x + 7, y - 84], [x, y - 94]], '#b8321f');
}

function sailboat(ctx, x, y, size) {
	poly(ctx, [[x, y - size], [x, y - size * 0.15], [x - size * 0.5, y - size * 0.15]], '#fff8ea');
	poly(ctx, [[x + size * 0.06, y - size * 0.85], [x + size * 0.06, y - size * 0.15], [x + size * 0.4, y - size * 0.15]], '#e2603a');
	poly(ctx, [[x - size * 0.45, y - size * 0.1], [x + size * 0.45, y - size * 0.1], [x + size * 0.3, y + size * 0.08], [x - size * 0.3, y + size * 0.08]], '#5a3040');
}

function aqueduct(ctx, x, y, spans, stone) {
	const [wide, tall] = [34, 62];
	ctx.fillStyle = rgb(mix(stone, [160, 110, 90], 0.25));
	ctx.beginPath();
	ctx.rect(x, y - tall, spans * wide + 8, tall + 4);
	for (let k = 0; k < spans; k++) {
		const left = x + 8 + k * wide;
		ctx.moveTo(left, y + 4);
		ctx.lineTo(left, y - 32);
		ctx.arc(left + 13, y - 32, 13, Math.PI, 0);
		ctx.lineTo(left + 26, y + 4);
	}
	ctx.fill('evenodd');
	ctx.fillStyle = 'rgba(255,250,230,0.8)';
	ctx.fillRect(x - 3, y - tall - 4, spans * wide + 14, 5);
}

export function paintPanorama(theme) {
	const canvas = document.createElement('canvas');
	canvas.width = PAN;
	canvas.height = TALL;
	const ctx = canvas.getContext('2d');
	for (let i = 0; i < 17; i++) cloud(ctx, 120 + i * 240, 70 + hash(i * 9) * 150, 26 + hash(i) * 44, theme.cloud, i * 31);
	ridge(ctx, SEA_LINE, 92, 32, theme.far[0], 3, 3);
	ridge(ctx, SEA_LINE, 70, 24, theme.far[1], 11, 4);
	ridge(ctx, SEA_LINE + 2, 44, 16, theme.far[2], 23, 5);
	// Air between here and there: the farther the hills, the more of the sky is in them.
	const air = ctx.createLinearGradient(0, SEA_LINE - 80, 0, SEA_LINE);
	air.addColorStop(0, rgb(theme.haze, 0));
	air.addColorStop(1, rgb(theme.haze, 0.62));
	ctx.globalCompositeOperation = 'source-atop';
	ctx.fillStyle = air;
	ctx.fillRect(0, SEA_LINE - 80, PAN, 82);
	ctx.globalCompositeOperation = 'source-over';
	ridge(ctx, SEA_LINE + 2, 26, 12, theme.far[2], 41, 5);
	for (let i = 0; i < 5; i++) village(ctx, 270 + i * 819, SEA_LINE - 2, i * 71);
	if (theme.skyline === 'aqueduct') for (let i = 0; i < 4; i++) aqueduct(ctx, 420 + i * 1024, SEA_LINE, 11, theme.stone);
	else {
		for (let i = 0; i < 4; i++) lighthouse(ctx, 640 + i * 1024, SEA_LINE);
		for (let i = 0; i < 14; i++) sailboat(ctx, 90 + i * 292 + hash(i) * 90, SEA_LINE + 7 + hash(i + 5) * 5, 17 + hash(i + 9) * 13);
	}
	return canvas;
}

export function drawBackdrop(ctx, view, theme, panorama) {
	const { width, height, horizon } = view;
	const sky = ctx.createLinearGradient(0, 0, 0, horizon);
	theme.sky.forEach((color, i) => sky.addColorStop([0, 0.6, 1][i], color));
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, width, horizon + 2);
	const [sx, sy, sunColor, sunSize] = theme.sun;
	glow(ctx, width * sx, height * sy, height * 0.4, sunColor, 0.85);
	circle(ctx, width * sx, height * sy, height * sunSize, sunColor);
	const sea = ctx.createLinearGradient(0, horizon, 0, height);
	theme.sea.forEach((color, i) => sea.addColorStop([0, 0.25, 1][i], color));
	ctx.fillStyle = sea;
	ctx.fillRect(0, horizon, width, height - horizon);
	drawGlints(ctx, view, theme);
	const scale = height / 800;
	const span = PAN * scale;
	let x = -((((bearing(view) * span) % span) + span) % span);
	for (; x < width; x += span) ctx.drawImage(panorama, x, horizon - SEA_LINE * scale, span, TALL * scale);
}

function drawGlints(ctx, view, theme) {
	ctx.fillStyle = alpha(theme.glint ?? theme.sun[2], 0.5);
	for (let i = 0; i < 90; i++) {
		const depth = hash(i * 13) ** 2;
		const y = view.horizon + 3 + depth * (view.height - view.horizon) * 0.7;
		const x = ((hash(i * 7) + view.time * 0.004 * (1 + depth)) % 1) * view.width;
		const w = (6 + 60 * depth) * (0.6 + 0.4 * Math.sin(view.time * 2 + i));
		ctx.fillRect(x, y, w, 1 + depth * 3);
	}
	if (theme.skyline === 'aqueduct') return;
	ctx.fillStyle = alpha(theme.sun[2], 0.72);
	for (let i = 0; i < 110; i++) {
		const depth = hash(i * 17 + 1) ** 1.6;
		const y = view.horizon + 1 + depth * (view.height - view.horizon) * 0.62;
		const spread = view.height * (theme.sun[3] * 1.1 + depth * 0.13);
		const x = theme.sun[0] * view.width + (hash(i * 23) - 0.5) * 2 * spread * hash(i * 29);
		const w = (10 + 40 * depth) * (0.45 + 0.55 * Math.sin(view.time * 3 + i * 2) ** 2);
		ctx.fillRect(x - w / 2, y, w, 1.2 + depth * 3);
	}
}
