// Surfaces that carry a racer's colours or words are painted here at boot; the rest are drawings in art/.
import * as THREE from 'three';
import { TAU } from './config.js';
import { blend, disc, fill, label, line, panel, poly } from './draw2d.js';

const GOLD = '#e2b04a';
let anisotropy = 8;
export const setAnisotropy = (value) => (anisotropy = value);

/** Paints a canvas and wraps it as a tiling texture. `flip` false puts v = 0 at the top. */
export function paint(w, h, draw, flip = true) {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	draw(canvas.getContext('2d'), w, h);
	const texture = new THREE.CanvasTexture(canvas);
	texture.colorSpace = THREE.SRGBColorSpace;
	texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
	return Object.assign(texture, { flipY: flip, anisotropy });
}

export const cog = (r, teeth) => around(teeth * 4, (k) => (k % 4 < 2 ? r : r * 0.86));
const around = (n, reach) => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TAU) * reach(k), Math.sin((k / n) * TAU) * reach(k)]);
const middle = (ctx, words, x, y, size, color, options) => label(ctx, words, x, y, size, color, { align: 'center', base: 'middle', ...options });
const count = (n, draw) => {
	for (let k = 0; k < n; k++) draw(k);
};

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

export const sign = (words, field, ink, border, [w, h, size]) => paint(w, h, (ctx) => {
	fill(ctx, field);
	ctx.strokeStyle = border;
	ctx.lineWidth = 10;
	ctx.strokeRect(20, 20, w - 40, h - 40);
	words.split('|').forEach((row, i) => middle(ctx, row, w / 2, h * (i ? 0.69 : 0.31) + 6, size, ink, { spacing: 4 }));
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
export function drawn(name, across = 1, up = 1) {
	const image = drawings[name];
	const texture = paint(image.naturalWidth, image.naturalHeight, (ctx) => ctx.drawImage(image, 0, 0));
	texture.repeat.set(across, up);
	return texture;
}

async function loadImage(name) {
	const image = Object.assign(new Image(), { name, src: `./art/${name}.svg` });
	await image.decode();
	return image;
}
