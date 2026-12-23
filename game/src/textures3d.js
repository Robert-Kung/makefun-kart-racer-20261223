// Every surface in the game, painted on canvases at boot.
import * as THREE from 'three';
import { TAU } from './config.js';
import { blend, disc, fill, label, line, panel, poly } from './draw2d.js';
import { hash } from './random.js';

const GOLD = '#e2b04a';
let anisotropy = 8;
export const setAnisotropy = (value) => (anisotropy = value);

/** Paints a canvas and wraps it as a tiling texture. `flip` false puts v = 0 at the top. */
function paint(w, h, draw, flip = true) {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	draw(canvas.getContext('2d'), w, h);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
	return Object.assign(texture, { flipY: flip, anisotropy });
}

/** Points round a gear wheel's rim. */
export const cog = (r, teeth) => around(teeth * 4, (k) => (k % 4 < 2 ? r : r * 0.86));
const around = (n, reach) => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TAU) * reach(k), Math.sin((k / n) * TAU) * reach(k)]);
const middle = (ctx, words, x, y, size, color, options) => label(ctx, words, x, y, size, color, { align: 'center', base: 'middle', ...options });
const count = (n, draw) => {
	for (let k = 0; k < n; k++) draw(k);
};

/** Rubber laid along the racing line: two soft wheel tracks inside a broad worn band. */
export const rubberGroove = (ink) => paint(256, 64, (ctx, w, h) => {
	const worn = [0, 0.12, 0.5, 0.3, 0.24, 0.3, 0.5, 0.12, 0];
	fill(ctx, blend(ctx, [0, 0, w, 0], [0, 0.16, 0.3, 0.42, 0.5, 0.58, 0.7, 0.84, 1].map((at, i) => [at, `rgba(${ink},${worn[i]})`])));
	count(9, (k) => fill(ctx, `rgba(${ink},0.2)`, (k % 2 ? 0.7 : 0.3) * w + (hash(k) - 0.5) * 44, 0, 4 + hash(k + 9) * 7, h));
});

/** Tin lithography for a kart's shell: u wraps right, top, left, under; v runs nose to tail. */
export const enamel = (racer) => paint(1024, 512, (ctx, w, h) => {
	const top = w * 0.25;
	fill(ctx, racer.color);
	fill(ctx, 'rgba(30,14,20,0.5)', w * 0.58, 0, w * 0.34, h);
	fill(ctx, racer.trim, top - 46, 0, 92, h);
	for (const side of [-1, 1]) {
		fill(ctx, GOLD, top + side * 60 - 4, 0, 8, h);
		poly(ctx, [[-26, 0.96], [-22, 0.5], [0, 0.1], [22, 0.5], [26, 0.96]].map(([x, y]) => [(side > 0 ? w / 2 : 0) + x, y * h]), racer.trim);
		count(6, (k) => fill(ctx, 'rgba(30,16,20,0.75)', top + side * 128 - 24, h * (0.3 + k * 0.032), 48, 7));
		count(20, (k) => disc(ctx, top + side * 200, h * (0.06 + k * 0.047), 3.5, 'rgba(255,240,214,0.75)'));
	}
}, false);

export const numberPlate = (racer, w = 256) => paint(w, 128, (ctx, _, h) => {
	fill(ctx, '#241a18');
	panel(ctx, 8, 8, w - 16, h - 16, w > h ? 18 : 56, '#fffaf0');
	middle(ctx, racer.number, w / 2, h / 2 + 6, w > h ? 118 : 82, '#1d1a24');
});

export const ruler = (units, words) => paint(2048, 192, (ctx, w, h) => {
	fill(ctx, blend(ctx, [0, 0, 0, h], ['#f0cf8d', '#dfb469']));
	fill(ctx, '#c08c3c', 0, h - 10, w, 10);
	const step = w / (units * 10);
	count(units * 10, (k) => fill(ctx, '#3a2614', k * step - 1.5, 0, 3, k % 10 ? (k % 5 ? 30 : 52) : 74));
	count(units, (k) => k && (!words || Math.abs(k / units - 0.5) > 0.27) && middle(ctx, String(k), k * step * 10, 118, 66, '#3a2614'));
	if (words) middle(ctx, words, w / 2, 128, 88, '#b3261e', { spacing: 6 });
});

export const checks = (columns, rows) => paint(columns * 32, rows * 32, (ctx) => {
	fill(ctx, '#fffaf0');
	count(columns * rows, (k) => (k + Math.floor(k / columns) * (columns + 1)) % 2 && fill(ctx, '#23262f', (k % columns) * 32, Math.floor(k / columns) * 32, 32, 32));
});

export const sign = (words, field, ink, border, [w, h, size]) => paint(w, h, (ctx) => {
	fill(ctx, field);
	ctx.strokeStyle = border;
	ctx.lineWidth = 10;
	ctx.strokeRect(20, 20, w - 40, h - 40);
	words.split('|').forEach((row, i) => middle(ctx, row, w / 2, h * (i ? 0.69 : 0.31) + 6, size, ink, { spacing: 4 }));
});

export const spine = (title, cloth) => paint(1024, 192, (ctx, w, h) => {
	fill(ctx, cloth);
	fill(ctx, blend(ctx, [0, 0, 0, h], ['rgba(0,0,0,0.35)', 'rgba(255,255,255,0.12)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.4)']));
	for (const x of [54, 84, 844, 954]) fill(ctx, '#e6b94f', x, 0, x % 4 ? 8 : 16, h);
	middle(ctx, title, w / 2, h / 2 + 5, 86, '#f2cc6a', { style: '700', font: 'Georgia, "Liberation Serif", serif', spacing: 3 });
});

export const softDot = () => paint(128, 128, (ctx, w) => {
	fill(ctx, blend(ctx, [64, 64, 0, 64, 64, 63], [1, 0.9, 0.65, 0.35, 0.1, 0].map((a) => `rgba(255,255,255,${a})`)));
});

/** One ball of tyre smoke, lit from above so that a cluster of them has volume. */
export const puff = () => paint(128, 128, (ctx) => {
	fill(ctx, blend(ctx, [58, 48, 4, 64, 64, 62], ['#ffffffee', '#f4f4f6c8', '#cdd2dc80', '#aab2c022', '#aab2c000']));
});

/** Words that stand in the world, over a kart. */
export const shout = (words, color) => paint(512, 192, (ctx) => middle(ctx, words, 256, 100, 150, color, { edge: '#1d2b45', style: 'italic 900', width: 0.2 }));

/** A spark: a needle of light, blunt at its head (top) and fading down its tail. */
export const needle = () => paint(32, 128, (ctx, w, h) => {
	poly(ctx, [[16, 0], [28, 26], [16, 128], [4, 26]], blend(ctx, [0, 0, 0, h], ['#ffffff', '#ffffffee', '#ffffff00']));
});

export const gridBox = (words, tint, ink) => paint(384, 512, (ctx, w, h) => {
	fill(ctx, tint, 14, 14, w - 28, h - 28);
	ctx.strokeStyle = ink;
	ctx.lineWidth = 5;
	ctx.setLineDash([26, 14]);
	ctx.strokeRect(22, 22, w - 44, h - 44);
	ctx.setLineDash([]);
	line(ctx, [[22, 200], [22, 22], [w - 22, 22], [w - 22, 200]], ink, 16);
	middle(ctx, words, w / 2, h - 92, 112, ink);
});

/** The finished drawings in art/, by name: rooms, roads and printed things, wrapped as textures on demand. */
const drawings = {};
export const loadDrawings = async (names) => {
	for (const image of await Promise.all(names.map(loadImage))) drawings[image.name] = image;
	return drawings;
};
export const drawn = (name) => paint(drawings[name].naturalWidth, drawings[name].naturalHeight, (ctx) => ctx.drawImage(drawings[name], 0, 0));

async function loadImage(name) {
	const image = Object.assign(new Image(), { name, src: `./art/${name}.svg` });
	await image.decode();
	return image;
}
