// What a kart leaves in the air and on the road: contact shadow, tyre smoke, tiered drift sparks,
// boost flames, the one-turn spin, lock-on reticle, shield and the slipstream between two karts.
import { DRAFT, DRIFT_TIERS, SPIN, TAU, clamp, lerp } from './config.js';
import { hash } from './random.js';
import { gap } from './tracks.js';
import { place } from './projection.js';
import { alpha, circle, glow, label, onGround, pen, poly, range, star } from './paint.js';

const HIT_ICONS = { sunflare: 'item-sunflare', boomerang: 'item-boomerang', slick: 'item-olive-oil' };

/** Dark under a planted kart; a hop slides it aside, wider and paler. */
export function drawShadow(ctx, at, yaw, lift) {
	const up = clamp(lift / 0.42, 0, 1);
	const moved = { ...at, x: at.x + at.scale * (0.1 + up * 0.36) };
	onGround(ctx, moved, yaw, () => {
		ctx.scale(1, 1.25);
		const r = 1.3 + up * 0.3;
		const g = ctx.createRadialGradient(0, 0, r * 0.35, 0, 0, r);
		g.addColorStop(0, `rgba(22,10,36,${0.72 - up * 0.3})`);
		g.addColorStop(0.6, `rgba(22,10,36,${0.5 - up * 0.26})`);
		g.addColorStop(1, 'rgba(22,10,36,0)');
		circle(ctx, 0, 0, r, g);
	});
}

const puff = (ctx, x, y, r, strength) => {
	glow(ctx, x, y, r * 1.25, '#fff3e2', strength);
	glow(ctx, x - r * 0.25, y - r * 0.3, r * 0.75, '#ffffff', strength * 0.8);
};

/** Curls off the loaded outer rear tyre and is left behind to the outside of the slide. */
function drawTyreSmoke(ctx, project, m, kart, time) {
	const [x, y] = project([-kart.driftDir * 1.05, 0.12, -1]);
	for (let i = 0; i < 8; i++) {
		const age = (time * 1.25 + i / 8) % 1;
		const curl = Math.sin(age * 6 + i * 2) * 0.12;
		puff(ctx, x - kart.driftDir * (0.15 + age * 1.75) * m, y - (age * 0.75 + curl) * m, (0.2 + age * 0.5) * m, 0.95 * (1 - age) ** 1.2);
	}
}

/** Sparks fly from both rear wheels; their colour is the tier you would fire right now. */
export function drawDrift(ctx, project, m, kart, time) {
	if (kart.driftDir === 0 || kart.hop > 0) return;
	drawTyreSmoke(ctx, project, m, kart, time);
	const tier = DRIFT_TIERS[kart.driftTier - 1];
	if (!tier) return;
	const next = kart.driftTier;
	// Close to the next tier, its colour starts to show among the sparks.
	const rising = DRIFT_TIERS[next];
	const nearly = rising && kart.driftCharge > tier.at + (rising.at - tier.at) * 0.55;
	for (const side of [-1, 1]) {
		const outer = side === -kart.driftDir;
		const [x, y] = project([side * 0.98, 0.08, -1.12]);
		ctx.globalCompositeOperation = 'lighter';
		glow(ctx, x, y, m * (0.62 + next * 0.16), tier.color, 0.8);
		ctx.globalCompositeOperation = 'source-over';
		const count = (outer ? 11 : 7) + next * (outer ? 6 : 3);
		for (let i = 0; i < count; i++) {
			const seed = i * 17 + side * 100;
			const age = (time * (2.6 + hash(seed)) + hash(seed + 1)) % 1;
			// A fan from straight up to just below level, on the side the tail is sliding to.
			const a = Math.PI / 2 + kart.driftDir * (0.3 + hash(seed + 2) * 1.5);
			const [c, s] = [Math.cos(a), Math.sin(a)];
			const reach = (0.2 + age * (0.95 + next * 0.42)) * m;
			const [hx, hy] = [x + c * reach, y - s * reach * 0.72 + age * age * 0.55 * m];
			const long = (0.34 + 0.3 * hash(seed + 3)) * m;
			const wide = (0.085 - age * 0.045) * m;
			const streak = (size, fill) => poly(ctx, [[hx - s * wide * size, hy - c * wide * size], [hx + c * wide * 2 * size, hy - s * wide * 2 * size], [hx + s * wide * size, hy + c * wide * size], [hx - c * long * size, hy + s * long * 0.72 * size]], fill);
			const { color } = nearly && i % 3 === 0 ? rising : tier;
			streak(1, color);
			streak(0.55, tier.core);
			if (i % 4 === 0) {
				star(ctx, hx, hy, (0.3 - age * 0.14) * m, color, 4, 0.28, i);
				star(ctx, hx, hy, (0.18 - age * 0.09) * m, '#ffffff', 4, 0.3, i);
			}
		}
		star(ctx, x, y, (0.34 + next * 0.05) * m, tier.color, 4, 0.3, time * 9);
		star(ctx, x, y, 0.22 * m, tier.core, 4, 0.34, time * 9);
	}
}

/** Twin flames from the exhausts, for any boost and for the winner's lap of honour. */
export function drawFlames(ctx, project, m, kart, time) {
	const party = kart.finished && kart.place === 1;
	if (kart.boostTime <= 0 && !party) return;
	const strength = party ? 0.95 : clamp(kart.boostTime / kart.boostSpan, 0.55, 1) * (kart.boostKind === 'pad' ? 0.85 : 1);
	const tones = kart.boostKind === 'slipstream' ? ['#3fa9ff', '#a6e8ff', '#ffffff'] : ['#ff4a1c', '#ffb02e', '#fffbd0'];
	for (const side of [-0.28, 0.28]) {
		const [x, y] = project([side, 0.6, -1.7]);
		ctx.globalCompositeOperation = 'lighter';
		glow(ctx, x, y, m * 1.15 * strength, tones[0], 0.6);
		ctx.globalCompositeOperation = 'source-over';
		tones.forEach((tone, k) => {
			const long = (1.35 - k * 0.38) * strength * (0.85 + 0.3 * hash(Math.floor(time * 40) + k + side * 10));
			const wide = (0.25 - k * 0.07) * m;
			const [tx, ty] = project([side * 1.35, 0.6, -1.7 - long]);
			const bend = y + (ty - y) * 0.5 + long * 0.1 * m;
			ctx.fillStyle = tone;
			ctx.beginPath();
			ctx.moveTo(x - wide, y);
			ctx.quadraticCurveTo(x - wide * 1.1, bend, tx, ty + long * 0.24 * m);
			ctx.quadraticCurveTo(x + wide * 1.1, bend, x + wide, y);
			ctx.arc(x, y, wide, 0, Math.PI, true);
			ctx.fill();
		});
	}
}

export function drawLaunchSmoke(ctx, project, m, kart, time) {
	for (const side of [-0.95, 0.95]) {
		const [x, y] = project([side, 0.15, -1.2]);
		for (let i = 0; i < 7; i++) {
			const age = (time * 1.6 + hash(i + kart.id * 9 + side)) % 1;
			puff(ctx, x + side * age * 0.9 * m, y - age * 0.55 * m, (0.2 + age * 0.45) * m, 0.8 * (1 - age) * (1 - time / 1.2));
		}
	}
}

/** Half of the spin's ring: a white circle, and a gold swoosh closing round it once. */
export function drawSwoosh(ctx, at, kart, near) {
	const m = at.scale;
	const squash = clamp(-at.wy / at.z, 0.22, 0.6);
	const steps = 56;
	const from = near ? 0 : Math.PI;
	const point = (a, r) => [at.x + Math.cos(a) * r * m, at.y - 0.55 * m + Math.sin(a) * r * m * squash];
	const arc = (a, b, wa, wb, fill) => poly(ctx, [point(a, 2.1 - wa), point(b, 2.1 - wb), point(b, 2.1 + wb), point(a, 2.1 + wa)], fill);
	const started = Math.PI / 2;
	for (const [spare, fill, whole] of [[0.05, '#ffffff', true], [0.05, '#ffffff', false], [-0.02, '#ffc21f', false]]) {
		for (let k = 0; k < steps / 2; k++) {
			const a = from + (k / steps) * TAU;
			const b = from + ((k + 1.15) / steps) * TAU;
			const run = (a - started + TAU) % TAU;
			if (!whole && run > kart.spinAngle) continue;
			const wide = (t) => (whole ? 0.02 : 0.05 + 0.25 * (t / Math.max(kart.spinAngle, 0.1))) + spare;
			arc(a, b, Math.max(0.01, wide(run)), Math.max(0.01, wide(run + 0.1)), fill);
		}
	}
	const tip = started + kart.spinAngle;
	if (Math.sin(tip) >= 0 !== near) return;
	for (const [size, fill] of [[1.3, '#ffffff'], [1, '#ffc21f']]) poly(ctx, [point(tip, 2.1 - 0.5 * size), point(tip + 0.34 * size, 2.1), point(tip, 2.1 + 0.5 * size)], fill);
}

export function drawScuff(ctx, at, kart) {
	onGround(ctx, at, 0, () => {
		ctx.lineCap = 'round';
		for (const [r, w] of [[1.3, 0.3], [0.75, 0.2]]) {
			pen(ctx, 'rgba(18,10,24,0.6)', w);
			ctx.beginPath();
			ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 - kart.spinAngle, true);
			ctx.stroke();
		}
	});
}

export function drawSpinMarks(ctx, at, kart, art) {
	const t = 1 - kart.spinTimer / SPIN.time;
	const m = at.scale;
	for (let i = 0; i < 3; i++) {
		const a = i * (TAU / 3) + t * TAU;
		const [x, y] = [at.x + Math.cos(a) * 1.05 * m, at.y - (2.3 - Math.sin(a) * 0.24) * m];
		star(ctx, x, y, 0.34 * m, '#b5530f');
		star(ctx, x, y, 0.27 * m, '#ffe066');
	}
	const size = clamp(1.05 * m, 24, 90);
	const y = at.y - 3.15 * m;
	const icon = size * 1.05;
	ctx.drawImage(art[HIT_ICONS[kart.hitBy]], at.x - size * 1.15 - icon * 0.9, y - size * 0.86, icon, icon);
	label(ctx, 'SPIN!', at.x + size * 0.25, y, size, '#ffffff', { align: 'center', edge: '#d3262f', italic: true, width: 0.24 });
}

export function drawShield(ctx, at, time) {
	const m = at.scale;
	const y = at.y - 0.95 * m;
	const g = ctx.createRadialGradient(at.x, y, m * 0.8, at.x, y, m * 1.85);
	g.addColorStop(0, 'rgba(120,205,255,0)');
	g.addColorStop(0.85, 'rgba(140,215,255,0.3)');
	g.addColorStop(1, 'rgba(235,250,255,0.85)');
	circle(ctx, at.x, y, m * 1.85, g);
	for (let i = 0; i < 7; i++) star(ctx, at.x + Math.cos(i * 0.9 + time * 3) * 1.75 * m, y + Math.sin(i * 0.9 + time * 3) * 1.75 * m, 0.17 * m, '#fff8cc');
}

/** Amber crosshairs on whoever a Sunflare is hunting, from the moment it is thrown. */
export function drawReticle(ctx, at, time) {
	const m = at.scale;
	const y = at.y - 0.95 * m;
	const r = (1.85 + 0.2 * Math.sin(time * 14)) * m;
	for (const [ink, width] of [['rgba(70,26,6,0.8)', 0.24], ['#ffb21a', 0.13]]) {
		pen(ctx, ink, clamp(width * m, 1.6, width * 42));
		ctx.lineCap = 'round';
		for (let k = 0; k < 4; k++) {
			const a = k * (Math.PI / 2) + Math.PI / 4;
			const [c, s] = [Math.cos(a - Math.PI / 4), Math.sin(a - Math.PI / 4)];
			ctx.beginPath();
			ctx.arc(at.x, y, r, a - 0.5, a + 0.5);
			ctx.moveTo(at.x + c * r * 0.8, y + s * r * 0.8);
			ctx.lineTo(at.x + c * r * 1.2, y + s * r * 1.2);
			ctx.stroke();
		}
	}
}

/** A ribbon through road-space points [dist, x, height], `half(t)` metres to each side. */
function ribbon(ctx, view, points, half, fill) {
	const spine = points.map(([d, x, y]) => place(view, d, x, y)).filter(Boolean);
	if (spine.length < 2) return;
	const side = (sign) => spine.map((p, k) => [p.x + sign * half(k / spine.length) * p.scale * 0.5, p.y + sign * half(k / spine.length) * p.scale]);
	poly(ctx, [...side(-1), ...side(1).reverse()], fill);
}

/** The Sunflare's flight, lit from thrower or shot to target: who fired, and at whom. */
export function drawFlareArc(ctx, view, from, to, strength) {
	const span = gap(view.track, to.dist, from.dist);
	if (span < 1.5) return;
	const points = range(19, (k) => {
		const t = k / 18;
		return [from.dist + span * t, lerp(from.x, to.x, t), lerp(from.lift, to.lift, t) + 1.2 + Math.sin(t * Math.PI) * Math.min(2.4, span * 0.13)];
	});
	for (const [size, tone, a] of [[0.42, '#ff7a1c', 0.42], [0.24, '#ffb21a', 0.75], [0.1, '#fffbe0', 1]]) ribbon(ctx, view, points, (t) => size * (0.35 + 0.65 * t), alpha(tone, a * strength));
}

/** Slipstream: wind between two karts, bright once the tow pays. */
export function drawTow(ctx, view, kart, leader, lift, time) {
	const span = gap(view.track, leader.dist, kart.dist);
	const built = clamp(kart.draftTime / DRAFT.charge, 0, 1);
	for (let j = 0; j < 3; j++) {
		const across = j - 1;
		const points = range(15, (k) => {
			const t = k / 14;
			const wave = Math.sin(t * 7 + time * 16 + j * 1.9) * 0.16;
			return [kart.dist + 1 + (span - 2.2) * t, lerp(kart.x, leader.x, t) + across * (1.25 - 0.45 * t) + wave, lift + 1.25 - Math.abs(across) * 0.45 + wave * 0.6];
		});
		ribbon(ctx, view, points, (t) => 0.07 * Math.sin(Math.PI * clamp(t, 0.06, 1)) * (0.4 + built), `rgba(255,255,255,${0.2 + 0.5 * built ** 2})`);
	}
}
