// Small drawing helpers shared by every renderer: colour mixing, polygons, text and image loading.

export const rgb = (c, alpha = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const hex = (color) => [1, 3, 5].map((i) => Number.parseInt(color.slice(i, i + 2), 16));
export const alpha = (color, a) => rgb(hex(color), a);

export const range = (count, make) => Array.from({ length: count }, (_, k) => make(k));

export function pen(ctx, color, width) {
	ctx.strokeStyle = color;
	ctx.lineWidth = width;
}

export function trace(ctx, points, color, width, closed = false) {
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	pen(ctx, color, width);
	ctx.beginPath();
	for (const p of points) ctx.lineTo(...p);
	if (closed) ctx.closePath();
	ctx.stroke();
}

export function poly(ctx, points, fill) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
	ctx.closePath();
	ctx.fill();
}

export function circle(ctx, x, y, r, fill) {
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
	ctx.fill();
}

export function glow(ctx, x, y, r, color, strength = 1) {
	const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(r, 0.1));
	g.addColorStop(0, alpha(color, strength));
	g.addColorStop(0.4, alpha(color, strength * 0.45));
	g.addColorStop(1, alpha(color, 0));
	circle(ctx, x, y, r, g);
}

export function blob(ctx, points, fill) {
	const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
	ctx.fillStyle = fill;
	ctx.beginPath();
	ctx.moveTo(...mid(points.at(-1), points[0]));
	points.forEach((p, i) => ctx.quadraticCurveTo(...p, ...mid(p, points[(i + 1) % points.length])));
	ctx.fill();
}

/** A star of `tips` points; `waist` is how far in it pinches between them. */
export function star(ctx, x, y, r, fill, tips = 5, waist = 0.45, turn = 0) {
	poly(ctx, range(tips * 2, (k) => {
		const a = turn + (k * Math.PI) / tips;
		const reach = k % 2 ? r * waist : r;
		return [x + Math.sin(a) * reach, y - Math.cos(a) * reach];
	}), fill);
}

/** Runs `draw` in a kart's own ground plane: x metres to its right, y metres ahead of it. */
export function onGround(ctx, at, yaw, draw) {
	const flat = -at.wy / at.z;
	const [c, s] = [Math.cos(yaw) * at.scale, Math.sin(yaw) * at.scale];
	ctx.save();
	ctx.transform(c, s * flat, s, -c * flat, at.x, at.y);
	draw(ctx);
	ctx.restore();
}

const pane = typeof document === 'undefined' ? null : document.createElement('canvas');

/** Frosted glass: the scene behind the card, shrunk and stretched back soft, under a tint. */
export function frost(ctx, x, y, w, h, r, tint, stroke, line = 2) {
	const { a, e, f } = ctx.getTransform();
	pane.width = Math.max(1, Math.round(w / 9));
	pane.height = Math.max(1, Math.round(h / 9));
	pane.getContext('2d').drawImage(ctx.canvas, x * a + e, y * a + f, w * a, h * a, 0, 0, pane.width, pane.height);
	ctx.save();
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.clip();
	ctx.drawImage(pane, x, y, w, h);
	ctx.restore();
	panel(ctx, x, y, w, h, r, tint, stroke, line);
}

export function panel(ctx, x, y, w, h, r, fill, stroke, line = 2) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	ctx.fillStyle = fill;
	ctx.fill();
	if (!stroke) return;
	pen(ctx, stroke, line);
	ctx.stroke();
}

const FONT = '"Avenir Next Condensed", "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';

/** Bold text, outlined when `edge` is given so it reads over any scenery. */
export function label(ctx, text, x, y, size, fill, { align = 'left', edge = null, italic = false, width = 0.16 } = {}) {
	ctx.font = `${italic ? 'italic ' : ''}900 ${size}px ${FONT}`;
	ctx.textAlign = align;
	ctx.textBaseline = 'alphabetic';
	if (edge) {
		ctx.lineJoin = 'round';
		pen(ctx, edge, size * width);
		ctx.strokeText(text, x, y);
	}
	ctx.fillStyle = fill;
	ctx.fillText(text, x, y);
}

const ART = ['item-espresso', 'item-sunflare', 'item-olive-oil', 'item-boomerang', 'item-slipstream', 'item-mystery', 'props-coast', 'props-viaduct', 'props-marina'];

/** Loads the canvas art from art/. Scenery atlases are baked to bitmaps at three sizes so they draw fast. */
export async function loadArt() {
	const art = {};
	await Promise.all(ART.map(async (name) => {
		const image = new Image();
		image.src = `./art/${name}.svg`;
		await image.decode();
		art[name] = name.startsWith('props-') ? bakeSizes(image) : image;
	}));
	return art;
}

function bakeSizes(image) {
	return [512, 256, 128].map((cell) => {
		const canvas = document.createElement('canvas');
		canvas.width = cell * 4;
		canvas.height = cell * 2;
		canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
		return { canvas, cell };
	});
}

/** Draws one atlas cell standing on (x, y), `size` pixels square. */
export function drawCell(ctx, sizes, col, row, x, y, size, flip) {
	const { canvas, cell } = sizes[size > 300 ? 0 : size > 110 ? 1 : 2];
	ctx.save();
	ctx.translate(x, y);
	if (flip) ctx.scale(-1, 1);
	ctx.drawImage(canvas, col * cell, row * cell, cell, cell, -size / 2, -size, size, size);
	ctx.restore();
}
