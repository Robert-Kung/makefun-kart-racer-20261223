// The road and what stands on it: ground, cliffs, crisp kerbs, the shortcut lane, painted markings,
// boost strips, cast shadows and roadside props. Far to near, so near things cover far ones.
import { ROAD, TAU, clamp } from './config.js';
import { hash } from './random.js';
import { shortcutCentre, shortcutHeight } from './tracks.js';
import { edge, place } from './projection.js';
import { roadside } from './themes.js';
import { ARCH, GANTRY, collectLanterns, drawArch, drawCornerBoard, drawGantry } from './landmarks.js';
import { drawCell, label, mix, poly, range, rgb } from './paint.js';

const FAR = 288;
const KERB = [[214, 58, 38], [255, 246, 228]];
const LINE = [255, 248, 234];

function strip(ctx, view, a, b, x0, x1, fill, y = 0) {
	poly(ctx, [edge(view, a, x0, y), edge(view, a, x1, y), edge(view, b, x1, y), edge(view, b, x0, y)], fill);
}

function drawSide(ctx, view, theme, a, b, side, tint) {
	const s = a.i * ROAD.segment;
	const land = roadside(view.track, s, side);
	const cut = view.track.shortcut;
	const band = Math.floor(a.i / 3) % 2;
	// Ground starts under the kerb: where the shortcut's mouth has no kerb, none is missed.
	const kerb = side * ROAD.half;
	if (land.kind === 'field') {
		strip(ctx, view, a, b, side * (ROAD.wall + 0.8), side * 420, tint(theme.field[band]));
		strip(ctx, view, a, b, kerb, side * (ROAD.wall + 0.8), tint(theme.shoulder[band]));
		if (a.z < 85) drawTufts(ctx, view, theme, a, side, tint);
		return;
	}
	const x = side * land.x;
	if (land.kind === 'drop') {
		const layers = theme.cliff.length;
		for (let k = 0; k < layers; k++) {
			const top = (-land.depth * k) / layers;
			const low = (-land.depth * (k + 1)) / layers;
			const out = (d) => x + side * -d * 0.12;
			poly(ctx, [edge(view, a, out(top), top), edge(view, b, out(top), top), edge(view, b, out(low), low), edge(view, a, out(low), low)], tint(theme.cliff[k], 0.9 + 0.2 * hash(a.i * 3 + k)));
		}
	}
	strip(ctx, view, a, b, kerb, x, tint(theme.shoulder[band]));
	if (land.kind === 'wall') drawCanyon(ctx, view, theme, a, b, x, land.height, tint);
	else if (!(side === cut.side && Math.abs(side * shortcutCentre(view.track, s) - land.x) < cut.half + 1)) drawBalustrade(ctx, view, theme, a, b, x, tint);
}

function drawTufts(ctx, view, theme, a, side, tint) {
	for (let k = 0; k < 9; k++) {
		const seed = a.i * 18 + k * 2 + (side > 0 ? 1 : 0);
		const at = place(view, a.dist + hash(seed) * 4, side * (ROAD.wall + 1.2 + hash(seed + 40) * 16));
		if (!at) continue;
		const [m, r] = [at.scale, 0.09 + hash(seed + 80) * 0.13];
		const tone = tint(theme.tufts[k % theme.tufts.length]);
		for (const lean of [-0.7, 0, 0.7]) poly(ctx, [[at.x - r * 0.35 * m, at.y], [at.x + lean * r * m, at.y - r * (1.9 - Math.abs(lean)) * m], [at.x + r * 0.35 * m, at.y]], tone);
	}
}

function drawCanyon(ctx, view, theme, a, b, x, height, tint) {
	const ha = height + hash(a.i) * 1.6;
	const hb = height + hash(b.i) * 1.6;
	const cuts = [0, 0.3, 0.42, 0.78, 1];
	const tones = [theme.cliff[1], theme.cliff[2], theme.cliff[1], theme.cliff[0]];
	const lean = Math.sign(x) * 0.18;
	tones.forEach((tone, k) => {
		const at = (p, h, c) => edge(view, p, x + lean * h * c, h * c);
		poly(ctx, [at(a, ha, cuts[k]), at(b, hb, cuts[k]), at(b, hb, cuts[k + 1]), at(a, ha, cuts[k + 1])], tint(tone, 0.92 + 0.14 * hash(a.i * 5 + k)));
	});
}

function drawBalustrade(ctx, view, theme, a, b, x, tint) {
	const rail = [250, 236, 208];
	const panelOf = (y0, y1, tone) => poly(ctx, [edge(view, a, x, y0), edge(view, b, x, y0), edge(view, b, x, y1), edge(view, a, x, y1)], tint(tone));
	panelOf(0, 0.22, [226, 204, 168]);
	panelOf(0.74, 1, rail);
	if (a.z > 110 || a.z < 2) return;
	for (let k = 0; k < 4; k++) {
		const at = place(view, a.dist + k, x);
		if (!at) continue;
		ctx.fillStyle = tint(k === 0 ? rail : [214, 188, 150]);
		const w = at.scale * (k === 0 ? 0.42 : 0.2);
		ctx.fillRect(at.x - w / 2, at.y - at.scale * (k === 0 ? 1.12 : 0.76), w, at.scale * (k === 0 ? 1.12 : 0.6));
	}
}

function drawLane(ctx, view, theme, a, b, tint) {
	const track = view.track;
	const ca = shortcutCentre(track, a.dist);
	const cb = shortcutCentre(track, b.dist);
	if (ca === null || cb === null) return;
	const ya = shortcutHeight(track, a.dist);
	const yb = shortcutHeight(track, b.dist);
	const half = track.shortcut.half;
	const quad = (x0, x1, fill) => poly(ctx, [edge(view, a, ca + x0, ya), edge(view, a, ca + x1, ya), edge(view, b, cb + x1, yb), edge(view, b, cb + x0, yb)], fill);
	if (track.id === 'marina') {
		for (const side of [-1, 1]) {
			const p = edge(view, a, ca + side * half * 0.9, ya);
			const q = edge(view, a, ca + side * half * 0.9, -3);
			ctx.fillStyle = tint([112, 70, 48]);
			const w = (view.f / Math.max(a.z, 2)) * 0.3;
			ctx.fillRect(p[0] - w / 2, p[1], w, q[1] - p[1]);
		}
	}
	quad(-half - 0.45, half + 0.45, tint(a.i % 2 ? [150, 104, 66] : [250, 236, 206]));
	quad(-half, half, tint(theme.lane[a.i % 2]));
	for (const x of [-1.1, 0.7]) quad(x, x + 0.45, tint(theme.lane[a.i % 2], 0.86));
}

function drawRoad(ctx, view, theme, a, b, tint) {
	const track = view.track;
	const lane = shortcutCentre(track, a.dist);
	const cut = track.shortcut;
	for (const side of [-1, 1]) {
		const mouth = lane !== null && side === cut.side && Math.abs(lane) - cut.half < ROAD.half + 0.7;
		if (mouth) continue;
		const parts = a.z < 90 ? 2 : 1;
		for (let k = parts - 1; k >= 0; k--) {
			const p = parts === 1 ? a : between(a, b, k / 2);
			const q = parts === 1 ? b : between(a, b, (k + 1) / 2);
			strip(ctx, view, p, q, side * ROAD.half, side * (ROAD.half + ROAD.kerb), tint(KERB[(parts === 1 ? a.i : a.i * 2 + k) % 2]));
		}
	}
	strip(ctx, view, a, b, -ROAD.half, ROAD.half, tint(theme.asphalt[Math.floor(a.i / 2) % 2]));
	// Sun on the crown of the tarmac, stronger toward the horizon where the angle is low.
	const sheen = 0.03 + 0.16 * clamp(a.z / 130, 0, 1);
	for (const [x0, x1] of [[-5.4, -3.8], [0.4, 3]]) strip(ctx, view, a, b, x0, x1, rgb(theme.sheen, sheen));
	// The rubbered-in racing line: a dark groove with two tyre tracks in it.
	const ga = track.line[a.i];
	const gb = track.line[b.i];
	for (const [x0, x1, dark] of [[-1.5, 1.5, 0.15], [-1.2, -0.45, 0.24], [0.45, 1.2, 0.24]]) poly(ctx, [edge(view, a, ga + x0), edge(view, a, ga + x1), edge(view, b, gb + x1), edge(view, b, gb + x0)], `rgba(20,14,28,${dark})`);
	for (const side of [-1, 1]) if (!(lane !== null && side === cut.side)) strip(ctx, view, a, b, side * (ROAD.half - 0.38), side * (ROAD.half - 0.12), tint(LINE));
	if (a.i % 4 < 2) strip(ctx, view, a, b, -0.12, 0.12, tint(LINE, 0.92));
}

function between(a, b, t) {
	const at = (key) => a[key] + (b[key] - a[key]) * t;
	return { i: a.i, dist: at('dist'), z: at('z'), y: at('y'), bend: at('bend'), bleed: a.bleed };
}

export function drawTrack(ctx, view, theme) {
	for (let n = view.points.length - 2; n >= 0; n--) {
		const a = view.points[n];
		const b = view.points[n + 1];
		if (b.z < 1.6) continue;
		// `bleed` tucks each quad's near edge under the next one, so no seam shows between them.
		const near = { ...(a.z < 1.6 ? between(a, b, (1.6 - a.z) / (b.z - a.z)) : a), bleed: 0.9 };
		const fog = clamp((a.z - 70) / (FAR * 1.15), 0, 0.72);
		const tint = (tone, light = 1) => rgb(mix([tone[0] * light, tone[1] * light, tone[2] * light], theme.haze, fog));
		drawSide(ctx, view, theme, near, b, -1, tint);
		drawSide(ctx, view, theme, near, b, 1, tint);
		drawLane(ctx, view, theme, near, b, tint);
		drawRoad(ctx, view, theme, near, b, tint);
	}
}

/** A flat shape painted on the asphalt, given as [metres ahead, metres right] corners. */
export function decal(ctx, view, dist, x, corners, fill, lift = 0) {
	const points = [];
	for (const [ahead, right] of corners) {
		const p = place(view, dist + ahead, x + right, lift);
		if (!p || p.y > p.clip + 2) return;
		points.push([p.x, p.y]);
	}
	poly(ctx, points, fill);
}

function drawGrid(ctx, view, slots) {
	for (let col = 0; col < 14; col++) {
		for (let row = 0; row < 3; row++) {
			const w = (ROAD.half * 2) / 14;
			const x = -ROAD.half + col * w;
			decal(ctx, view, row * 0.9, x, [[0, 0], [0, w], [0.9, w], [0.9, 0]], (col + row) % 2 ? '#2a2430' : '#fffaf0');
		}
	}
	slots.forEach((slot, i) => {
		const line = 'rgba(255,250,236,0.95)';
		const [front, back, side] = [1.75, -1.7, 1.55];
		decal(ctx, view, slot.dist, slot.x, [[front, -side], [front, side], [front - 0.28, side], [front - 0.28, -side]], line);
		for (const k of [-1, 1]) decal(ctx, view, slot.dist, slot.x, [[front, k * side], [front, k * (side - 0.17)], [back, k * (side - 0.17)], [back, k * side]], line);
		const at = place(view, slot.dist - 2.1, slot.x);
		if (at && at.y < at.clip + 2) {
			ctx.save();
			ctx.translate(at.x, at.y);
			ctx.scale(1, 0.42);
			label(ctx, `P${i + 1}`, 0, 0, at.scale * 0.95, line, { align: 'center' });
			ctx.restore();
		}
	});
}

/** Boost strips: gold chevrons running forward in a glowing amber bed. */
function drawPads(ctx, view) {
	const { track } = view;
	const beat = view.time * 2.6;
	const all = [...track.pads.map((pad) => [pad, false]), ...track.cutPads.map((pad) => [pad, true])];
	for (const [{ s, x, length }, lane] of all) {
		// Each corner is placed on its own, so a strip bends and climbs with its lane.
		const lay = (corners, fill) => {
			const points = corners.map(([ahead, right]) => {
				const d = s + ahead;
				return place(view, d, (lane ? shortcutCentre(track, d) : 0) + x + right, lane ? shortcutHeight(track, d) : 0);
			});
			if (points.every((p) => p && p.y <= p.clip + 2)) poly(ctx, points.map((p) => [p.x, p.y]), fill);
		};
		const bed = (half, spare, fill) => lay([0, 0.25, 0.5, 0.75, 1].map((t) => t * (length + spare * 2) - spare).flatMap((d, k, all) => [[d, -half], [all.at(-1 - k), half]]).sort((p, q) => p[1] - q[1]), fill);
		bed(2.15, 0.7, `rgba(255,190,50,${0.24 + 0.1 * Math.sin(view.time * 8)})`);
		bed(1.72, 0.25, '#ffd766');
		bed(1.55, 0.1, '#7a3208');
		for (let k = 0; k < 4; k++) {
			const t = (k + (beat % 1)) / 4;
			const d = t * (length - 1.7);
			const lit = 1 - Math.abs(t - 0.5) * 0.9;
			for (const side of [-1, 1]) lay([[d, side * 1.42], [d + 1.05, 0], [d + 1.85, 0], [d + 0.8, side * 1.42]], `rgb(255,${Math.round(176 + 70 * lit)},${Math.round(30 + 150 * lit)})`);
		}
	}
}

/** Three gold arrows on the asphalt point into the shortcut. */
function drawForkArrows(ctx, view) {
	const { start, side } = view.track.shortcut;
	for (let k = 0; k < 3; k++) decal(ctx, view, start - 26 + k * 9, side * 4.4, [[0, -0.9], [1.4, 0], [0, 0.9], [2.6, 0.9 + side * 0.5], [4, side * 0.8], [2.6, side * 0.5 - 0.9]], '#ffc93c');
}

function drawArchShadow(ctx, view) {
	const { track } = view;
	const foot = track.shortcut.split + ARCH;
	const x = shortcutCentre(track, foot);
	const deck = shortcutHeight(track, foot);
	for (const corners of [[[0, -5.3], [0, -3.3], [-6, -1.5], [-6, -3.5]], [[0, 3.3], [0, 6], [-6, 7.8], [-6, 5.1]], [[-6, -3.5], [-6, 7.8], [-8.6, 8.6], [-8.6, -2.7]]]) decal(ctx, view, foot, x, corners, 'rgba(52,22,58,0.34)', deck);
}

/** Roadside trees and lamps throw long shadows onto the tarmac. */
function drawCastShadows(ctx, view, props) {
	for (const prop of props) {
		if (prop.y < 0 || Math.abs(prop.x) > 21 || prop.size > 12) continue;
		const at = place(view, prop.s, prop.x);
		if (!at || at.z > 120 || at.z < 5) continue;
		const side = Math.sign(prop.x);
		const slim = prop.size < 3.5;
		const [from, to] = [prop.x, side * (ROAD.half - (slim ? 1.4 : 2.6))];
		const crown = slim ? 0.5 : prop.size * 0.24;
		const corners = range(12, (k) => {
			const a = (k / 12) * TAU;
			const t = 0.5 - 0.5 * Math.cos(a);
			return [Math.sin(a) * crown * (0.35 + 0.65 * t) - t * 2.4, (to - from) * t];
		});
		decal(ctx, view, prop.s, from, corners, 'rgba(48,22,62,0.24)');
	}
}

export function drawMarkings(ctx, view, slots, props) {
	drawCastShadows(ctx, view, props);
	drawArchShadow(ctx, view);
	drawGrid(ctx, view, slots);
	drawPads(ctx, view);
	drawForkArrows(ctx, view);
}

function placeProp(view, prop) {
	const at = place(view, prop.s, prop.x, prop.y);
	if (!at || at.z > FAR - 8 || at.z < 3.4) return null;
	const reach = prop.size * at.scale;
	return at.x + reach < 0 || at.x - reach > view.width ? null : at;
}

function drawProp(ctx, prop, at, art) {
	const size = prop.size * at.scale;
	ctx.globalAlpha = clamp((FAR - at.z) / 40, 0, 1);
	drawCell(ctx, art[`props-${prop.atlas}`], prop.col, prop.row, at.x, at.y + size * 0.02, size, prop.flip);
	ctx.globalAlpha = 1;
}

/** Boats and valley trees lie below the road, so they are drawn before it and the land covers them. */
export function drawBelowRoad(ctx, view, props, art) {
	props.filter((prop) => prop.y < 0).map((prop) => ({ prop, at: placeProp(view, prop) })).filter(({ at }) => at)
		.sort((a, b) => b.at.z - a.at.z).forEach(({ prop, at }) => drawProp(ctx, prop, at, art));
}

/** Adds world sprites to the frame's depth-sorted list: each is { z, draw }. */
export function collectScenery(sprites, view, theme, props, art) {
	const track = view.track;
	const add = (at, draw) => at && sprites.push({ z: at.z, at, draw });
	for (const prop of props) if (prop.y >= 0) add(placeProp(view, prop), (ctx, at) => drawProp(ctx, prop, at, art));
	add(place(view, GANTRY, 0), (ctx, at) => drawGantry(ctx, at));
	const cut = track.shortcut;
	const mouth = cut.split + ARCH;
	add(place(view, mouth, shortcutCentre(track, mouth), shortcutHeight(track, mouth)), (ctx, at) => {
		// It thins out as the camera passes under, so stone never blocks the view.
		ctx.globalAlpha = clamp((at.z - 6) / 4, 0, 1);
		drawArch(ctx, at, theme, cut.name, theme.lanterns);
		ctx.globalAlpha = 1;
	});
	if (theme.lanterns) collectLanterns(add, view, theme);
	for (let i = 0; i < track.curve.length; i += 8) {
		const k = track.curve[i];
		if (Math.abs(k) < 0.013) continue;
		add(place(view, i * ROAD.segment, -Math.sign(k) * 9.4), (ctx, at) => drawCornerBoard(ctx, at, Math.sign(k)));
	}
}
