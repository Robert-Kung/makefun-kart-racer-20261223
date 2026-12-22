// The driver and everything soft or round about them, drawn over the solid mesh: helmet with its
// wrapped stripe and visor, gloved arms on the wheel, the chrome roll hoop and the silk scarf.
import { TAU, clamp } from './config.js';
import { circle, hex, mix, pen, poly, range, rgb, trace } from './paint.js';

const HEAD = [0, 1.58, -0.2];
const RADIUS = 0.37;
const INK = 'rgba(30,14,40,0.85)';
/** How far the chase camera looks down on a helmet. */
const [PITCH_COS, PITCH_SIN] = [Math.cos(0.3), Math.sin(0.3)];

/** Paints the visible part of a band on the helmet; `at(u, side)` is its edges on a unit ball. */
function wrapBand(ctx, ball, at, steps, fill) {
	const seen = (v) => {
		const [x, y, z] = ball.turn(v);
		return { p: [ball.x + x * ball.r, ball.y - (y * PITCH_COS + z * PITCH_SIN) * ball.r], near: y * PITCH_SIN - z * PITCH_COS };
	};
	for (let i = 0; i < steps; i++) {
		const quad = [at(i / steps, 0), at((i + 1) / steps, 0), at((i + 1) / steps, 1), at(i / steps, 1)].map(seen);
		if (quad.some((q) => q.near < -0.05)) continue;
		poly(ctx, quad.map((q) => q.p), fill);
		pen(ctx, fill, 0.7);
		ctx.stroke();
	}
}

/** A band between two latitudes, from one longitude to another; 0 is straight ahead. */
const belt = (from, to, low, high) => (u, side) => {
	const lon = from + (to - from) * u;
	const lat = side ? high : low;
	return [Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)];
};
const crown = (x0, x1) => (u, side) => {
	const x = side ? x1 : x0;
	const flat = Math.sqrt(1 - x * x);
	const a = -0.5 + u * (Math.PI + 1);
	return [x, flat * Math.sin(a), flat * Math.cos(a)];
};

/** The turn, -1..1: the driver leans into it, the scarf streams out of it. */
export const turnOf = (kart) => (kart.driftDir ? kart.driftDir * 0.9 + kart.steer * 0.1 : kart.steer * 0.6);

function drawHelmet(ctx, m, project, kart, time, turn) {
	const { color, trim } = kart.racer;
	const [x, y] = project([HEAD[0] + turnOf(kart) * 0.1, HEAD[1], HEAD[2]]);
	const r = RADIUS * m;
	const base = hex(color);
	const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.45, r * 0.1, x, y, r * 1.02);
	g.addColorStop(0, rgb(mix(base, [255, 255, 255], 0.38)));
	g.addColorStop(0.45, color);
	g.addColorStop(1, rgb(mix(base, [40, 10, 50], 0.42)));
	circle(ctx, x, y, r * 1.08, INK);
	circle(ctx, x, y, r, g);
	const ball = { x, y, r, turn };
	wrapBand(ctx, ball, crown(-0.2, 0.2), 14, trim);
	wrapBand(ctx, ball, crown(-0.33, -0.27), 14, trim);
	wrapBand(ctx, ball, crown(0.27, 0.33), 14, trim);
	// Goggles: strap all the way round, a buckle at the back, tinted glass with the sky in it.
	wrapBand(ctx, ball, belt(-Math.PI, Math.PI, 0.02, 0.24), 22, '#2a2233');
	wrapBand(ctx, ball, belt(Math.PI - 0.17, Math.PI + 0.17, -0.02, 0.28), 2, '#f2c14e');
	wrapBand(ctx, ball, belt(-1.32, 1.32, -0.2, 0.46), 12, '#fff4dc');
	wrapBand(ctx, ball, belt(-1.22, 1.22, -0.12, 0.38), 12, '#173a5e');
	wrapBand(ctx, ball, belt(-1.1, 1.1, 0.14, 0.32), 10, '#6cc7f0');
	wrapBand(ctx, ball, belt(-0.75, -0.3, -0.06, 0.3), 3, '#e9fbff');
	ctx.save();
	ctx.translate(x - r * 0.42, y - r * 0.52);
	ctx.rotate(-0.7);
	ctx.scale(1, 0.5);
	circle(ctx, 0, 0, r * 0.26, 'rgba(255,255,255,0.88)');
	ctx.restore();
}

/** Two silk tails that lag behind the kart and swing to the outside of every turn. */
function drawScarf(ctx, m, project, kart, time) {
	const { color, trim } = kart.racer;
	const pace = clamp(kart.v / 40, 0.5, 1.15);
	const swing = -turnOf(kart) * 0.95 + 0.55 * (1 - Math.abs(turnOf(kart)));
	const steps = 9;
	for (const [tail, tone, stripe] of [[1, rgb(mix(hex(trim), [60, 30, 80], 0.22)), color], [0, trim, color]]) {
		const spine = range(steps, (k) => {
			const t = k / (steps - 1);
			const flap = Math.sin(time * 15 + kart.id * 2 - k * 0.95 + tail) * 0.13 * t;
			const long = (1.55 - tail * 0.3) * pace;
			return project([swing * long * t, 1.3 + flap + (0.3 - tail * 0.3) * t, -0.42 - long * 0.42 * t]);
		});
		const half = (k) => (0.085 + 0.075 * (k / steps)) * m;
		const side = (sign) => spine.map(([x, y], k) => [x, y + sign * half(k)]);
		const shape = [...side(-1), ...side(1).reverse()];
		poly(ctx, shape, tone);
		pen(ctx, INK, Math.max(0.6, 0.022 * m));
		ctx.stroke();
		for (const k of [5, 7]) poly(ctx, [[spine[k][0], spine[k][1] - half(k)], [spine[k + 1][0], spine[k + 1][1] - half(k + 1)], [spine[k + 1][0], spine[k + 1][1] + half(k + 1)], [spine[k][0], spine[k][1] + half(k)]], stripe);
	}
	const [x, y] = project([0, 1.27, -0.38]);
	ctx.beginPath();
	ctx.ellipse(x, y, 0.21 * m, 0.09 * m, 0, 0, TAU);
	ctx.fillStyle = trim;
	ctx.fill();
	ctx.stroke();
}

/** Steering wheel points: `a` runs round the rim, which turns with the steering. */
const rim = (kart, a) => {
	const t = a - turnOf(kart) * 0.9;
	return [Math.cos(t) * 0.25, 0.98 + Math.sin(t) * 0.2, 0.5 - Math.sin(t) * 0.12];
};

function drawSteeringWheel(ctx, m, project, kart) {
	const ring = range(16, (k) => project(rim(kart, (k / 16) * TAU)));
	trace(ctx, ring, '#1f1a26', 0.075 * m, true);
	trace(ctx, ring, kart.racer.color, 0.025 * m, true);
	for (const k of [0, 5, 11]) trace(ctx, [ring[k], project([0, 0.98, 0.5])], '#cfd4de', 0.04 * m);
}

function drawArms(ctx, m, project, kart) {
	const suit = rgb(mix(hex(kart.racer.trim), [120, 90, 120], 0.12));
	for (const side of [-1, 1]) {
		const hand = project(rim(kart, side > 0 ? 0 : Math.PI));
		const arm = [project([side * 0.36, 1.1, -0.16]), project([side * 0.56, 0.95, 0.14]), hand];
		trace(ctx, arm, INK, 0.2 * m);
		trace(ctx, arm, suit, 0.16 * m);
		trace(ctx, arm, kart.racer.color, 0.045 * m);
		circle(ctx, ...hand, 0.105 * m, INK);
		circle(ctx, ...hand, 0.085 * m, '#8a4a2a');
	}
}

/** The chrome roll-over hoop behind the seat, its shine sliding along the bend. */
function drawHoop(ctx, m, project) {
	const bow = [[-0.41, 0.7]];
	for (let k = 0; k <= 10; k++) bow.push([-0.41 * Math.cos((k / 10) * Math.PI), 1.2 + 0.27 * Math.sin((k / 10) * Math.PI)]);
	bow.push([0.41, 0.7]);
	const points = bow.map(([x, y]) => project([x, y, -0.66]));
	trace(ctx, points, INK, 0.115 * m);
	trace(ctx, points, '#aab3c4', 0.08 * m);
	trace(ctx, points.map(([x, y]) => [x - 0.012 * m, y - 0.012 * m]), '#ffffff', 0.034 * m);
}

export const SOFT_PARTS = { helmet: drawHelmet, scarf: drawScarf, arms: drawArms, 'wheel-rim': drawSteeringWheel, hoop: drawHoop };
