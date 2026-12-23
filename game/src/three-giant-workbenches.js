// The circuits: each a closed 3D Catmull-Rom spline sampled evenly. `place` maps road space (s, x) to the world.
import { ROAD, clamp, lerp, smooth, spline } from './config.js';

/** Metres of main road covered per metre driven in the shortcut: the inner arc is that much shorter. */
export const SHORTCUT_GAIN = 1.28;
const LANE_HALF = 3.1;

/** Control points are [east, north, height]; the loop runs clockwise, so most bends go right. `pace` scales the rivals. */
export const CIRCUITS = [
	{
		name: 'Drafting Desk', pace: 0.993,
		points: [
			[-205, -36, 1], [-205, 4, 1], [-205, 42, 1.4], [-202, 80, 2.6], [-170, 118, 4], [-112, 124, 4.5], [-58, 92, 3.4], [-6, 62, 1.8],
			[54, 62, 1], [104, 92, 1], [160, 124, 1], [216, 108, 1], [234, 54, 1], [200, 8, 1], [146, -14, 1.6],
			[112, -58, 3], [98, -116, 4.4], [48, -146, 4.5], [-10, -128, 3], [-66, -112, 1.6], [-122, -128, 1], [-176, -120, 1], [-203, -78, 1],
		],
		shortcut: { from: 500, to: 730, peak: 17, ramp: 5, call: 'SET-SQUARE JUMP!' },
		rows: [104, 300, 556, 790, 1010],
		pads: [[190, 3], [396, -3.6], [752, -3.4], [890, 3.6], [1060, -3], [1190, 3.4]],
	},
	{
		name: "Watchmaker's Loft", pace: 0.994,
		points: [
			[-60, -142, 1], [-106, -138, 1], [-152, -124, 1.4], [-186, -92, 2.4], [-190, -46, 3.4], [-164, -8, 3.8], [-144, 30, 3], [-144, 74, 2],
			[-120, 112, 1.4], [-74, 128, 1], [-26, 112, 1], [22, 96, 1], [70, 104, 1], [120, 112, 1], [170, 100, 1], [204, 62, 1], [206, 12, 1], [176, -26, 1],
			[130, -40, 1.6], [84, -28, 2.8], [44, -8, 3.6], [6, -10, 3.4], [-20, -34, 3], [-18, -68, 2.4], [10, -90, 1.8], [48, -92, 1.4], [86, -88, 1.1], [116, -102, 1], [126, -130, 1], [110, -158, 1], [78, -168, 1], [32, -164, 1], [-14, -152, 1],
		],
		shortcut: { from: 620, to: 850, peak: 22, ramp: 0, gate: 692, call: 'GEAR GATE!' },
		paw: { s: 650, x: -9.4 },
		rows: [120, 330, 520, 740, 1000, 1300],
		pads: [[60, 3], [250, -3.4], [470, 3.2], [900, -3], [1080, 3.2]],
	},
	{
		name: "Tailor's Cutting Mat", pace: 0.984,
		points: [
			[-128, -92, 1], [-168, -46, 1], [-204, 2, 1.2], [-226, 54, 2], [-216, 106, 3], [-174, 130, 3.6], [-130, 110, 3.6], [-100, 68, 3],
			[-66, 30, 2.2], [-18, 10, 1.4], [34, 18, 1], [76, 52, 1], [104, 96, 1], [144, 128, 1], [194, 126, 1], [226, 90, 1],
			[222, 40, 1.2], [196, -6, 2], [160, -52, 3], [116, -94, 3.6], [62, -128, 3], [2, -146, 2], [-58, -138, 1.2],
		],
		shortcut: { from: 635, to: 860, peak: 20, bridge: 5, call: 'TAPE LOOP!' },
		rows: [110, 330, 540, 720, 930, 1150],
		pads: [[190, 3], [400, -3.4], [590, 3.2], [900, 3], [1060, -3.2]],
	},
];

const wrapIndex = (i, n) => ((i % n) + n) % n;

const catmullRom = (points, detail) => points.flatMap((b, i) => {
	const [a, , c, d] = [-1, 0, 1, 2].map((k) => points[wrapIndex(i + k, points.length)]);
	return Array.from({ length: detail }, (_, j) => b.map((v, k) => spline(a[k], v, c[k], d[k], j / detail)));
});

/** Spaces a closed polyline evenly, one point a segment. */
function resample(points) {
	const n = points.length;
	const at = [0];
	for (let i = 0; i < n; i++) at.push(at[i] + Math.hypot(points[(i + 1) % n][0] - points[i][0], points[(i + 1) % n][1] - points[i][1]));
	const total = at[n];
	const wanted = Math.round(total / ROAD.segment);
	let i = 0;
	return Array.from({ length: wanted }, (_, k) => {
		const s = (total * k) / wanted;
		while (at[i + 1] < s) i += 1;
		const t = (s - at[i]) / (at[i + 1] - at[i]);
		return points[i].map((v, axis) => lerp(v, points[(i + 1) % n][axis], t));
	});
}

function blur(list, radius) {
	const n = list.length;
	return list.map((_, i) => {
		let sum = 0;
		for (let k = -radius; k <= radius; k++) sum += list[wrapIndex(i + k, n)];
		return sum / (radius * 2 + 1);
	});
}

const blurPoints = (points, radius) => {
	const axes = [0, 1, 2].map((axis) => blur(points.map((p) => p[axis]), radius));
	return points.map((_, i) => axes.map((axis) => axis[i]));
};

function racingLine(curve) {
	const near = blur(curve, 10);
	const far = blur(curve, 44);
	return curve.map((_, i) => 4.6 * Math.tanh((near[i] * 1.25 - far[i]) * 95));
}

function minimapLoop(points) {
	const xs = points.map((p) => p[0]);
	const ys = points.map((p) => -p[1]);
	const [left, top] = [Math.min(...xs), Math.min(...ys)];
	const [width, height] = [Math.max(...xs) - left, Math.max(...ys) - top];
	const size = Math.max(width, height);
	return points.map((_, i) => [(xs[i] - left + (size - width) / 2) / size, (ys[i] - top + (size - height) / 2) / size]);
}

export function buildTrack(index) {
	const def = CIRCUITS[index];
	const points = resample(blurPoints(blurPoints(resample(catmullRom(def.points, 48)), 7), 7));
	const n = points.length;
	const heading = [];
	for (let i = 0; i < n; i++) {
		const [a, b] = [points[wrapIndex(i - 1, n)], points[(i + 1) % n]];
		let turn = Math.atan2(b[0] - a[0], b[1] - a[1]);
		if (i) turn = heading[i - 1] + wrapAngle(turn - heading[i - 1]);
		heading.push(turn);
	}
	const curve = blur(heading.map((h, i) => wrapAngle(heading[(i + 1) % n] - heading[wrapIndex(i - 1, n)]) / (2 * ROAD.segment)), 3);
	const { from, to } = def.shortcut;
	const span = to - from;
	return {
		...def,
		index,
		length: n * ROAD.segment,
		points,
		heading,
		curve,
		// Bends lean in: `bank` is the rise per metre to the left of the centre line.
		bank: curve.map((k) => clamp(k * 4, -0.06, 0.06)),
		line: racingLine(curve),
		map: minimapLoop(points),
		shortcut: { ...def.shortcut, start: from, end: to, split: from + span * 0.11, merge: to - span * 0.11, side: 1, half: LANE_HALF },
		rows: def.rows.map((s) => ({ s, offsets: [-4.5, -1.5, 1.5, 4.5] })),
		pads: def.pads.map(([s, x]) => ({ s, x })),
		cutPads: [0.13, 0.27].map((t) => ({ s: from + span * t, x: 0 })),
	};
}

export function wrapAngle(a) {
	return Math.atan2(Math.sin(a), Math.cos(a));
}

export const wrap = (track, s) => ((s % track.length) + track.length) % track.length;

export function gap(track, a, b) {
	const d = wrap(track, a - b);
	return d > track.length / 2 ? d - track.length : d;
}

export function sample(track, list, s) {
	const f = wrap(track, s) / ROAD.segment;
	const i = Math.floor(f) % list.length;
	return lerp(list[i], list[(i + 1) % list.length], f % 1);
}

export function headingAt(track, s) {
	const f = wrap(track, s) / ROAD.segment;
	const i = Math.floor(f) % track.heading.length;
	const from = track.heading[i];
	return from + wrapAngle(track.heading[(i + 1) % track.heading.length] - from) * (f % 1);
}

/** The shortcut's centre as a lateral offset from the main road's centre, or null outside its span. */
export function shortcutCentre(track, s) {
	const cut = track.shortcut;
	const at = wrap(track, s);
	if (at < cut.start || at > cut.end) return null;
	const t = (at - cut.start) / (cut.end - cut.start);
	const away = smooth(0, 0.34, t) * (1 - smooth(0.66, 1, t));
	return cut.side * (4.4 + (cut.peak - 4.4) * away);
}

/** The ramp climbs from RAMP.foot to RAMP.lip of the shortcut's span; karts then fly to RAMP.land. */
export const RAMP = { foot: 0.2, lip: 0.38, land: 0.58 };

/** Height above the road beside it: of a bridge's arch, or of the ramp's deck and then a kart in the air past its lip. */
export function shortcutHeight(track, s) {
	const cut = track.shortcut;
	const t = (wrap(track, s) - cut.start) / (cut.end - cut.start);
	if (cut.bridge) return cut.bridge * smooth(0.14, 0.44, t) * (1 - smooth(0.56, 0.86, t));
	if (t < RAMP.foot || t > RAMP.land) return 0;
	const climb = (t - RAMP.foot) / (RAMP.lip - RAMP.foot);
	if (climb <= 1) return cut.ramp * climb * climb * (1.5 - 0.5 * climb);
	const fall = (t - RAMP.lip) / (RAMP.land - RAMP.lip);
	return cut.ramp * (1 + 0.9 * fall - 1.9 * fall * fall);
}

/** The gear gate ticks like an escapement: it rests with its gap in line, then turns half a circle to the next. */
const GATE = { period: 4.6, rest: 2.8 };
/** A kart meets the gate this far before its hub, with its nose at the rim. */
export const GATE_MOUTH = 17;
export const gateTurn = (time) => Math.PI * smooth(GATE.rest, GATE.period, wrapTime(time, GATE.period));
export const gateOpen = (time) => Math.abs(Math.sin(gateTurn(time))) < 0.24;
const wrapTime = (time, period) => ((time % period) + period) % period;

/** The cat's paw: `shade` gathers on the verge for 1.5 s before `down` brings the paw onto it. */
export function pawAt(time) {
	const t = wrapTime(time, 7);
	return { shade: smooth(3.8, 5.3, t) * (1 - smooth(6.4, 7, t)), down: smooth(5.3, 5.6, t) * (1 - smooth(6.2, 6.8, t)) };
}

/** World position and heading of road space (s, x): +X east, +Y up, +Z south, heading 0 north. */
export function place(track, s, x = 0, up = 0) {
	const heading = headingAt(track, s);
	const { points } = track;
	const f = wrap(track, s) / ROAD.segment;
	const i = Math.floor(f) % points.length;
	const [a, b, t] = [points[i], points[(i + 1) % points.length], f % 1];
	return {
		x: lerp(a[0], b[0], t) + Math.cos(heading) * x,
		y: lerp(a[2], b[2], t) - clamp(x, -11, 11) * sample(track, track.bank, s) + up,
		z: -lerp(a[1], b[1], t) + Math.sin(heading) * x,
		heading,
	};
}

export function laneAngle(track, s) {
	const [a, b] = [shortcutCentre(track, s - 1), shortcutCentre(track, s + 1)];
	if (a === null || b === null) return 0;
	const stretch = clamp(1 - sample(track, track.curve, s) * b, 0.3, 1);
	return Math.atan((b - a) / (2 * stretch));
}
