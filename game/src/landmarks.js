// The big things a driver steers by: the start gantry, the stone arch over each shortcut, corner
// boards and the marina's string lanterns. All in metres, standing on a placed road point.
import { RACERS, ROAD, clamp } from './config.js';
import { hash } from './random.js';
import { shortcutCentre, shortcutHeight, wrap } from './tracks.js';
import { place } from './projection.js';
import { blob, circle, glow, label, mix, poly, range, rgb, trace } from './paint.js';

/** The gantry stands just past the line, so the finish and its name fit one view. */
export const GANTRY = 7;
/** Metres from the shortcut's stone nose to its arch. */
export const ARCH = 10;
const [INNER, OUTER, SPRING, TOP] = [3.3, 5.3, 2.5, 6.4];

const plan = (at) => (x, y) => [at.x + x * at.scale, at.y - y * at.scale];
const slabs = (ctx, px) => (x0, y0, x1, y1, fill) => poly(ctx, [px(x0, y0), px(x1, y0), px(x1, y1), px(x0, y1)], fill);

function bunting(ctx, px, from, to, sag, count, size) {
	const at = (t) => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - Math.sin(t * Math.PI) * sag];
	for (let k = 0; k < count; k++) {
		const [[ax, ay], [bx, by]] = [at((k + 0.08) / count), at((k + 0.92) / count)];
		poly(ctx, [px(ax, ay), px(bx, by), px((ax + bx) / 2 + 0.05, (ay + by) / 2 - size)], [...RACERS.map((r) => r.color), '#fff4dc'][k % 7]);
	}
	trace(ctx, range(13, (k) => px(...at(k / 12))), '#6b4a35', Math.max(0.6, 0.05 * (px(1, 0)[0] - px(0, 0)[0])));
}

export function drawGantry(ctx, at) {
	const m = at.scale;
	const px = plan(at);
	const slab = slabs(ctx, px);
	for (const side of [-1, 1]) {
		const c = side * 9;
		slab(c - 1.2, 0, c + 1.2, 7.4, '#f6dfb4');
		slab(c + 0.45, 0, c + 1.2, 7.4, 'rgba(176,118,84,0.45)');
		slab(c - 1.4, 0, c + 1.4, 0.7, '#c9a06a');
		slab(c - 0.5, 1, c + 0.5, 3.1, '#7c3f2a');
		slab(c - 0.5, 4.6, c + 0.5, 5.9, '#8d4a30');
		slab(c - 1.6, 7.3, c + 1.6, 7.7, '#fff1d2');
		poly(ctx, [px(c - 1.8, 7.7), px(c + 1.8, 7.7), px(c, 9.5)], '#c4502c');
		poly(ctx, [px(c, 7.7), px(c + 1.8, 7.7), px(c, 9.5)], '#9f3b1f');
		poly(ctx, [px(c, 9.4), px(c, 11), px(c + 1.5, 10.55), px(c, 10.1)], side < 0 ? '#1d6fe8' : '#e63946');
	}
	slab(-7.8, 5, 7.8, 7.3, '#c4452b');
	slab(-7.8, 5, 7.8, 5.25, '#9f3420');
	slab(-7.8, 7.15, 7.8, 7.4, '#fff1d2');
	const square = 0.52;
	for (let c = 0; c < 30; c += 1) for (let r = 0; r < 2; r += 1) slab(-7.8 + c * square, 4.0 + r * square, -7.8 + (c + 1) * square, 4.0 + (r + 1) * square, (c + r) % 2 ? '#251d29' : '#fffaf0');
	label(ctx, 'TERRACOTTA GP', at.x, at.y - 5.6 * m, 1.62 * m, '#fff6e0', { align: 'center', edge: '#7d2513', width: 0.1 });
	bunting(ctx, px, [-7.8, 4], [7.8, 4], 0.35, 22, 0.5);
}

/** The arch's stone outline: two piers and a round-headed opening. */
function archPath(ctx, px, m, dx = 0) {
	ctx.beginPath();
	for (const [x, y] of [[-OUTER, 0], [-OUTER, TOP], [OUTER, TOP], [OUTER, 0], [INNER, 0], [INNER, SPRING]]) ctx.lineTo(...px(x + dx, y));
	ctx.arc(...px(dx, SPRING), INNER * m, 0, Math.PI, true);
	ctx.lineTo(...px(-INNER + dx, 0));
	ctx.closePath();
}

/** Weathered courses of limestone, clipped to the arch and shaded away from the sun. */
function drawMasonry(ctx, px, m, stone) {
	ctx.save();
	archPath(ctx, px, m);
	ctx.fillStyle = rgb(mix(stone, [110, 70, 50], 0.42));
	ctx.fill();
	ctx.clip();
	const [bw, bh] = [1.02, 0.58];
	for (let row = 0; row < TOP / bh; row++) {
		for (let col = -6; col < 6; col++) {
			const x = col * bw + (row % 2) * bw * 0.5;
			const tone = mix(stone, hash(row * 31 + col) > 0.5 ? [255, 246, 220] : [176, 120, 78], hash(row * 17 + col * 5) * 0.34);
			poly(ctx, [px(x + 0.03, row * bh + 0.03), px(x + bw - 0.03, row * bh + 0.03), px(x + bw - 0.05, row * bh + bh - 0.03), px(x + 0.05, row * bh + bh - 0.03)], rgb(tone));
		}
	}
	const [left, right] = [px(-OUTER, 0)[0], px(OUTER, 0)[0]];
	const light = ctx.createLinearGradient(left, 0, right, 0);
	light.addColorStop(0, 'rgba(255,240,200,0.28)');
	light.addColorStop(0.5, 'rgba(255,240,200,0)');
	light.addColorStop(1, 'rgba(90,40,70,0.3)');
	ctx.fillStyle = light;
	ctx.fillRect(left, px(0, TOP)[1], right - left, TOP * m);
	ctx.restore();
}

/** Tuscan stone over the shortcut's mouth, its name carved in terracotta. */
export function drawArch(ctx, at, theme, name, lit) {
	const m = at.scale;
	const px = plan(at);
	const { stone } = theme;
	const slab = slabs(ctx, px);
	archPath(ctx, px, m, 0.75);
	ctx.fillStyle = rgb(mix(stone, [84, 44, 58], 0.55));
	ctx.fill();
	drawMasonry(ctx, px, m, stone);
	const wedges = 13;
	for (let k = 0; k < wedges; k++) {
		const [a, b] = [(k / wedges) * Math.PI + 0.012, ((k + 1) / wedges) * Math.PI - 0.012];
		const key = k === (wedges - 1) / 2;
		const reach = INNER + (key ? 1.35 : 0.95);
		const ring = (t, r) => px(Math.cos(t) * r, SPRING + Math.sin(t) * r);
		poly(ctx, [ring(a, INNER - (key ? 0.12 : 0)), ring(b, INNER - (key ? 0.12 : 0)), ring(b, reach), ring(a, reach)], key ? '#c4502c' : rgb(mix(stone, k % 2 ? [255, 250, 232] : [196, 132, 84], 0.42)));
	}
	for (const side of [-1, 1]) {
		const [lo, hi] = side < 0 ? [-OUTER, -INNER] : [INNER, OUTER];
		slab(lo - 0.2, 0, hi + 0.2, 0.55, rgb(mix(stone, [120, 80, 60], 0.35)));
		slab(lo - 0.14, SPRING - 0.16, hi + 0.14, SPRING + 0.16, rgb(mix(stone, [255, 250, 235], 0.6)));
	}
	slab(-OUTER - 0.4, TOP - 0.1, OUTER + 0.7, TOP + 0.22, rgb(mix(stone, [255, 250, 235], 0.7)));
	// The lintel plaque: a sunk terracotta panel, letters cut in with a dark upper lip.
	slab(-OUTER, TOP + 0.22, OUTER + 0.4, TOP + 2.2, '#8f3a20');
	slab(-OUTER + 0.14, TOP + 0.36, OUTER - 0.14, TOP + 2.06, '#d4633a');
	slab(-OUTER + 0.3, TOP + 0.5, OUTER - 0.3, TOP + 1.92, '#b84a27');
	for (const [lift, tone] of [[0.07, '#6b2412'], [0, '#fff3d6']]) label(ctx, name.toUpperCase(), at.x, at.y - (TOP + 0.72 + lift) * m, 1.32 * m, tone, { align: 'center' });
	for (let k = 0; k < 18; k++) {
		const x = -OUTER - 0.3 + k * 0.64;
		slab(x, TOP + 2.2, x + 0.58, TOP + 2.62, k % 2 ? '#c4502c' : '#dc6e42');
		circle(ctx, ...px(x + 0.29, TOP + 2.24), 0.29 * m, k % 2 ? '#a83f20' : '#c4502c');
	}
	bunting(ctx, px, [-OUTER, TOP - 0.05], [0, TOP - 0.05], 0.4, 7, 0.62);
	bunting(ctx, px, [0, TOP - 0.05], [OUTER, TOP - 0.05], 0.4, 7, 0.62);
	slab(OUTER + 4.9, 0, OUTER + 5.08, 5.4, '#7a5238');
	bunting(ctx, px, [OUTER + 0.5, TOP], [OUTER + 5, 5.3], 0.9, 7, 0.66);
	if (lit) {
		for (const x of [-4.3, 4.3]) {
			glow(ctx, ...px(x, 3.7), 2.2 * m, theme.glow, 0.95);
			blob(ctx, [px(x - 0.34, 3.2), px(x - 0.38, 4.2), px(x + 0.38, 4.2), px(x + 0.34, 3.2)], '#fff2c0');
		}
		return;
	}
	for (let k = 0; k < 24; k++) {
		const [x, y] = [-OUTER - 0.25 + hash(k) * 1.5 * hash(k + 60), 6 - hash(k + 30) * 4.4];
		circle(ctx, ...px(x, y), (0.2 + hash(k + 9) * 0.24) * m, ['#3f7a35', '#d9347f', '#f062a0'][k % 3]);
	}
}

/** Red and white chevrons outside the corners that need slowing or drifting. */
export function drawCornerBoard(ctx, at, direction) {
	const px = plan(at);
	const slab = slabs(ctx, px);
	for (const x of [-1.4, 1.2]) slab(x, 0, x + 0.16, 1, '#5d4334');
	slab(-1.7, 0.9, 1.7, 2.3, '#fffaf0');
	for (const c of [-1.1, 0, 1.1]) poly(ctx, [[-0.5, 1], [0, 1], [0.45, 1.6], [0, 2.2], [-0.5, 2.2], [-0.05, 1.6]].map(([x, y]) => px(c + x * direction, y)), '#d63a26');
}

function drawString(ctx, points, color) {
	trace(ctx, points.map((p) => [p.x, p.y]), 'rgba(70,40,50,0.8)', Math.max(0.6, points[0].scale * 0.04));
	for (const p of points) {
		const y = p.y + 0.18 * p.scale;
		glow(ctx, p.x, y, 1.05 * p.scale, color, 0.9);
		circle(ctx, p.x, y, Math.max(1, 0.17 * p.scale), '#fff6d2');
	}
}

function drawMast(ctx, foot, tall) {
	ctx.fillStyle = '#5a3a34';
	ctx.fillRect(foot.x - 0.07 * foot.scale, foot.y - tall * foot.scale, 0.14 * foot.scale, tall * foot.scale);
}

/** Lantern strings along the quay and over the road, lamps down the pier. */
export function collectLanterns(add, view, theme) {
	const { track } = view;
	const cut = track.shortcut;
	const reach = 130;
	const row = (count, spot) => range(count + 1, (k) => spot(k / count)).filter(Boolean);
	const hang = (points) => points.length > 2 && add(points[points.length >> 1], (ctx) => drawString(ctx, points, theme.glow));
	for (let s = Math.ceil(view.camera.dist / 36) * 36 + 6; s < view.camera.dist + reach; s += 36) {
		const here = wrap(track, s);
		const beside = here > cut.start - 40 && here < cut.end + 8;
		for (const side of [-1, 1]) {
			if (beside && side === cut.side) continue;
			const x = side * (ROAD.wall + 0.5);
			add(place(view, s, x), (ctx, at) => drawMast(ctx, at, 5));
			hang(row(9, (t) => place(view, s + 36 * t, x, 4.9 - Math.sin(t * Math.PI) * 1.5)));
		}
		if (!beside) hang(row(10, (t) => place(view, s, (t * 2 - 1) * (ROAD.wall + 0.5), 5 + Math.abs(t - 0.5) * 2.2)));
	}
	for (let s = Math.ceil(cut.split / 9) * 9; s < cut.merge; s += 9) {
		for (const side of [-1, 1]) {
			const x = shortcutCentre(track, s) + side * (cut.half + 0.55);
			add(place(view, s, x, shortcutHeight(track, s)), (ctx, at) => {
				if (at.z > reach) return;
				const m = at.scale;
				ctx.globalAlpha = clamp((at.z - 4) / 3, 0, 1);
				drawMast(ctx, at, 2);
				glow(ctx, at.x, at.y - 2.1 * m, 1.3 * m, theme.glow, 0.95);
				circle(ctx, at.x, at.y - 2.1 * m, 0.24 * m, '#fff6d2');
				ctx.globalAlpha = 1;
			});
		}
	}
}
