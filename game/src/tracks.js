// The three circuits. A circuit is a list of sections [length m, turn °, rise m]; positive turns go
// right. buildTrack samples them into curvature, height, a racing line and a minimap loop.
import { ROAD, clamp, smooth } from './config.js';

/** Metres of main road covered per metre driven in a shortcut: the chord is shorter than the arc. */
export const SHORTCUT_GAIN = 1.28;
const LANE_HALF = 2.9;

export const CIRCUITS = [
	{
		id: 'coast',
		name: 'Terracotta Coast',
		blurb: 'Sunlit cliffs, a vineyard hairpin',
		crest: 'crest-coast',
		sections: [[200, 0, 0], [160, 74, 5], [80, 0, 3], [112, -48, 0], [184, 158, -3], [140, 6, -5], [120, -62, 3], [152, 112, 0], [120, 0, -3], [164, 120, 0]],
		shortcut: { section: 4, name: 'Vineyard Cut', peak: 17 },
		rows: [150, 400, 588, 850, 1180],
		pads: [[272, 3], [568, 1.2], [930, -3.8], [1050, 4], [1336, 4]],
	},
	{
		id: 'viaduct',
		name: 'Solarium Viaduct',
		blurb: 'Limestone canyon, aqueduct cut',
		crest: 'crest-viaduct',
		sections: [[180, 0, 0], [140, 88, 4], [100, 0, 7], [120, -80, 0], [96, 0, -4], [140, 128, -5], [128, 0, 0], [196, 172, 6], [108, -58, -4], [100, 0, -4], [148, 110, 0]],
		shortcut: { section: 7, name: 'Aqueduct Cut', peak: 18 },
		rows: [140, 370, 590, 850, 1290],
		pads: [[244, 3.8], [476, -4], [700, 4.4], [1140, -4], [1372, 4]],
	},
	{
		id: 'marina',
		name: 'Lantern Marina',
		blurb: 'Golden-hour quay, pier jump',
		crest: 'crest-marina',
		sections: [[208, 0, 0], [112, 92, 0], [72, 0, 0], [108, 84, 2], [88, 0, 0], [92, -76, 0], [96, -30, 0], [180, 164, -2], [104, 0, 0], [100, -54, 0], [160, 0, 0], [152, 180, 0]],
		shortcut: { section: 7, name: 'Pier Jump', peak: 17, ramp: 2.4 },
		rows: [160, 360, 640, 836, 1210],
		pads: [[252, 4.4], [440, 4.4], [620, -4.4], [1096, -3.8], [1384, 4.6]],
	},
];

/** Outside, apex, outside: where the corner's own pull beats its surroundings' the line dives inside. */
function racingLine(curve) {
	const n = curve.length;
	const blur = (i, radius) => {
		let sum = 0;
		for (let k = -radius; k <= radius; k++) sum += curve[(i + k + n) % n];
		return sum / (radius * 2 + 1);
	};
	return curve.map((_, i) => 4.9 * Math.tanh((blur(i, 5) * 1.25 - blur(i, 22)) * 95));
}

/** Integrates headings into a loop and spreads the closing error along it, then fits it in 0..1. */
function minimapLoop(curve) {
	const points = [];
	let heading = 0;
	let x = 0;
	let y = 0;
	for (const k of curve) {
		points.push([x, y]);
		heading += k * ROAD.segment;
		x += Math.sin(heading) * ROAD.segment;
		y -= Math.cos(heading) * ROAD.segment;
	}
	const n = points.length;
	points.forEach((p, i) => {
		p[0] -= (x * i) / n;
		p[1] -= (y * i) / n;
	});
	const xs = points.map((p) => p[0]);
	const ys = points.map((p) => p[1]);
	const left = Math.min(...xs);
	const top = Math.min(...ys);
	const width = Math.max(...xs) - left;
	const height = Math.max(...ys) - top;
	const size = Math.max(width, height);
	return points.map(([px, py]) => [(px - left + (size - width) / 2) / size, (py - top + (size - height) / 2) / size]);
}

export function buildTrack(index) {
	const def = CIRCUITS[index];
	const curve = [];
	const height = [];
	const starts = [];
	let base = 0;
	for (const [length, turn, rise] of def.sections) {
		const count = length / ROAD.segment;
		starts.push(curve.length * ROAD.segment);
		// A trapezoid: curvature eases in over the first 30 % and out over the last 30 %.
		const peak = ((turn * Math.PI) / 180) / (length * 0.7);
		for (let i = 0; i < count; i++) {
			const t = (i + 0.5) / count;
			curve.push(peak * clamp(Math.min(t, 1 - t) / 0.3, 0, 1));
			height.push(base + rise * smooth(0, 1, i / count));
		}
		base += rise;
	}
	const length = curve.length * ROAD.segment;
	const cut = def.shortcut;
	const start = starts[cut.section] - 12;
	const end = start + def.sections[cut.section][0] + 24;
	const span = end - start;
	const heading = [];
	curve.reduce((sum, k) => (heading.push(sum), sum + k * ROAD.segment), 0);
	return {
		...def,
		index,
		length,
		curve,
		height,
		heading,
		line: racingLine(curve),
		map: minimapLoop(curve),
		shortcut: {
			...cut,
			start,
			end,
			split: start + span * 0.17,
			merge: end - span * 0.17,
			side: Math.sign(def.sections[cut.section][1]),
			half: LANE_HALF,
		},
		rows: def.rows.map((s) => ({ s, offsets: [-4.5, -1.5, 1.5, 4.5] })),
		pads: def.pads.map(([s, x]) => ({ s, x, half: 1.5, length: 7 })),
		// Two strips in the shortcut, one through its arch: x is metres from the lane's own centre.
		cutPads: [0.21, 0.52].map((t) => ({ s: start + span * t, x: 0, half: 1.5, length: 7 })),
	};
}

export const wrap = (track, s) => ((s % track.length) + track.length) % track.length;

export function gap(track, a, b) {
	const d = wrap(track, a - b);
	return d > track.length / 2 ? d - track.length : d;
}

export function sample(track, list, s) {
	const f = wrap(track, s) / ROAD.segment;
	const i = Math.floor(f) % list.length;
	const a = list[i];
	return a + (list[(i + 1) % list.length] - a) * (f - Math.floor(f));
}

/** The shortcut's centre as a lateral offset from the main road's centre, or null outside its span. */
export function shortcutCentre(track, s) {
	const cut = track.shortcut;
	const at = wrap(track, s);
	if (at < cut.start || at > cut.end) return null;
	const t = (at - cut.start) / (cut.end - cut.start);
	const away = smooth(0, 0.34, t) * (1 - smooth(0.66, 1, t));
	return cut.side * (4.6 + (cut.peak - 4.6) * away);
}

/** Height of the shortcut's deck above the road beside it: only the pier ramp leaves the ground. */
export function shortcutHeight(track, s) {
	const cut = track.shortcut;
	if (!cut.ramp) return 0;
	const t = (wrap(track, s) - cut.start) / (cut.end - cut.start);
	return cut.ramp * smooth(0.24, 0.6, t) * (1 - smooth(0.6, 0.76, t));
}
