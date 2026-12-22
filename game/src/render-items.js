// Item boxes and everything thrown or dropped, each drawn so its target can read it in time.
import { TAU, clamp } from './config.js';
import { hash } from './random.js';
import { shortcutHeight } from './tracks.js';
import { place } from './projection.js';
import { BOX_MESH, drawMesh } from './kart-mesh.js';
import { drawFlareArc } from './kart-fx.js';
import { blob, circle, glow, label, onGround, pen, range } from './paint.js';

const deck = (view, thing) => (thing.lane === 'cut' ? shortcutHeight(view.track, thing.dist) : 0);

function drawBox(ctx, view, box, at, art) {
	const bob = Math.sin(view.time * 3 + box.x) * 0.12;
	const m = at.scale;
	onGround(ctx, at, 0, () => circle(ctx, 0.15, 0, 0.8, 'rgba(24,12,38,0.36)'));
	const y = at.y - (1.25 + bob) * m;
	glow(ctx, at.x, y, 1.8 * m, '#ffe27a', 0.75);
	drawMesh(ctx, view, at, BOX_MESH, { yaw: view.time * 1.7 + box.x, lift: 1.25 + bob }, null, 0.62);
	const size = 1.02 * m;
	if (m > 26) ctx.drawImage(art['item-mystery'], at.x - size / 2, y - size / 2, size, size);
	else label(ctx, '?', at.x, y + 0.45 * m, 1.3 * m, '#ffffff', { align: 'center', edge: '#a34712', width: 0.24 });
}

/** A flat puddle: amber caution rim, dark oil, a film of colour, wet light. */
function drawSlick(ctx, view, shot, at) {
	const seed = Math.floor(shot.x * 50);
	const edge = (r) => range(11, (k) => {
		const a = (k / 11) * TAU;
		const reach = r * (0.9 + 0.24 * hash(seed + k));
		return [Math.sin(a) * reach * 1.08, Math.cos(a) * reach];
	});
	const pulse = 0.5 + 0.5 * Math.sin(view.time * 6);
	onGround(ctx, at, 0, () => {
		blob(ctx, edge(2.5 + pulse * 0.12), `rgba(255,190,40,${0.22 + 0.16 * pulse})`);
		blob(ctx, edge(2.16), '#ffb21a');
		blob(ctx, edge(1.92), '#2a2508');
		const film = ctx.createLinearGradient(-1.7, -1.4, 1.7, 1.5);
		['#3f4a12', '#7d8a1e', '#2f8a78', '#6a4a9a', '#b5722a', '#4a4a10'].forEach((tone, k) => film.addColorStop(k / 5, tone));
		blob(ctx, edge(1.66), film);
		blob(ctx, edge(1.12), 'rgba(28,26,6,0.62)');
		ctx.lineCap = 'round';
		for (const [r, from, long, width, tone] of [[1.36, 2.2 + pulse * 0.25, 1.5, 0.17, 'rgba(255,255,240,0.95)'], [1.38, 5.3 + pulse * 0.25, 0.8, 0.11, 'rgba(255,240,170,0.85)'], [0.7, 2.5, 1, 0.12, 'rgba(230,240,190,0.7)']]) {
			pen(ctx, tone, width);
			ctx.beginPath();
			ctx.arc(0, 0, r, from - Math.PI / 4, from + long - Math.PI / 4);
			ctx.stroke();
		}
	});
}

function drawSunflare(ctx, view, race, shot, at, art) {
	const m = at.scale;
	const y = at.y - (1.2 + (shot.age < 0.55 ? 1.6 : 0)) * m;
	const target = race.karts[shot.target];
	if (target) drawFlareArc(ctx, view, { dist: shot.dist, x: shot.x, lift: deck(view, shot) }, { dist: target.dist, x: target.x, lift: deck(view, target) }, 0.9);
	for (let k = 9; k >= 1 && shot.age > 0.55; k--) {
		const back = place(view, shot.dist - k * 1.1, shot.x, 1.2 + deck(view, shot));
		if (back) glow(ctx, back.x, back.y, (0.95 - k * 0.07) * back.scale, k % 2 ? '#ff7a1c' : '#ffd23f', 0.9 - k * 0.08);
	}
	glow(ctx, at.x, y, 2.6 * m, '#ffb21a', 0.95);
	const size = 1.9 * m;
	ctx.save();
	ctx.translate(at.x, y);
	ctx.rotate(shot.age * 7);
	ctx.drawImage(art['item-sunflare'], -size / 2, -size / 2, size, size);
	ctx.restore();
}

function drawBoomerang(ctx, view, shot, at, art) {
	const m = at.scale;
	const turn = shot.age * 15;
	ctx.save();
	ctx.translate(at.x, at.y - 1.05 * m);
	ctx.scale(1, 0.62);
	ctx.lineCap = 'round';
	for (let k = 0; k < 3; k++) {
		pen(ctx, ['rgba(255,236,170,0.95)', 'rgba(230,170,50,0.8)', 'rgba(255,250,220,0.6)'][k], (0.2 - k * 0.05) * m);
		ctx.beginPath();
		ctx.arc(0, 0, (1.35 + k * 0.24) * m, turn + k * 2.1, turn + k * 2.1 + 1.7);
		ctx.stroke();
	}
	ctx.rotate(turn);
	const size = 2.3 * m;
	ctx.drawImage(art['item-boomerang'], -size / 2, -size / 2, size, size);
	ctx.restore();
	for (let k = 1; k < 7; k++) {
		const back = place(view, shot.dist - k * (shot.returning ? -1.3 : 1.3), shot.x, 1.05);
		if (back) circle(ctx, back.x, back.y, (0.3 - k * 0.035) * back.scale, `rgba(255,214,110,${clamp(0.6 - k * 0.08, 0, 1)})`);
	}
}

/** Adds item boxes and shots to the sprites through `add(at, draw)`. */
export function collectItems(add, view, race, art) {
	for (const box of race.boxes) if (box.hidden === 0) add(place(view, box.s, box.x), (ctx, at) => drawBox(ctx, view, box, at, art));
	for (const shot of race.shots) {
		add(place(view, shot.dist, shot.x, deck(view, shot)), (ctx, at) => {
			if (shot.kind === 'slick') drawSlick(ctx, view, shot, at);
			else if (shot.kind === 'sunflare') drawSunflare(ctx, view, race, shot, at, art);
			else drawBoomerang(ctx, view, shot, at, art);
		});
	}
}
