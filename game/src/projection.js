// The camera and the pseudo-3D road: the next 72 segments are laid out ahead of the camera, bending
// and climbing with the track, and anything at (dist, x, y) can be placed on screen from them.
import { PLAYER, ROAD, lerp, smooth } from './config.js';
import { sample, wrap } from './tracks.js';

const SEGMENTS = 72;
const BEND = 0.62;
const NEAR = 1.2;

export function createCamera() {
	return { dist: 0, x: 0, height: 3.1, back: 7.2, yaw: 0, zoom: 1, shake: 0, snap: true };
}

/** Chases the player, widens under boost, cranes down at the start, stays at the flag. */
export function followCamera(camera, race, dt) {
	const kart = race.karts[PLAYER];
	const t = (rate) => (camera.snap ? 1 : 1 - Math.exp(-rate * dt));
	const over = race.phase === 'finished';
	const crane = race.phase === 'countdown' ? 1 : over ? 0 : 1 - smooth(0, 1.5, race.time);
	const flag = race.laps * race.track.length;
	camera.back = 7.2 + crane * 3.4;
	camera.height += ((over ? 3.6 : 3.1 + crane * 2.7) - camera.height) * t(3);
	camera.dist = Math.min(kart.dist - camera.back, flag - 8.6);
	// At the flag it slides right, which leaves the gantry clear of the results card.
	const x = over ? 4.3 : kart.x * (0.82 - crane * 0.7);
	camera.x += (x - camera.x) * t(over ? 2.5 : 9);
	camera.yaw += (kart.psi * 0.45 - camera.yaw) * t(5);
	camera.zoom += ((kart.boostTime > 0 ? 0.84 : 1) - camera.zoom) * t(kart.boostTime > 0 ? 9 : 3);
	camera.shake = kart.spinTimer > 0 ? kart.spinTimer * 10 : kart.offroad ? kart.v * 0.05 : 0;
	camera.snap = false;
}

/** Lays out the road for this frame. Each point keeps its bend, height, heading and hill clip. */
export function buildView(race, camera, width, height) {
	const track = race.track;
	const f = height * 0.92 * camera.zoom;
	const ground = sample(track, track.height, camera.dist + camera.back);
	const slope = (sample(track, track.height, camera.dist + 40) - ground) / 33;
	const horizon = height * 0.39 + slope * f * 0.55 + Math.sin(race.time * 71) * camera.shake;
	const view = { width, height, f, horizon, camera, track, camY: ground + camera.height, points: [], time: race.time, tick: race.tick };
	const first = Math.floor(camera.dist / ROAD.segment);
	let heading = -camera.yaw;
	let bend = 0;
	let clip = height + 400;
	for (let n = 0; n <= SEGMENTS; n++) {
		const dist = (first + n) * ROAD.segment;
		const z = dist - camera.dist;
		const i = ((first + n) % track.curve.length + track.curve.length) % track.curve.length;
		const y = track.height[i];
		const near = Math.max(z, NEAR);
		const sy = horizon - ((y - view.camY) * f) / near;
		view.points.push({ i, dist, z, y, bend, heading, sy, clip });
		if (z > NEAR) clip = Math.min(clip, sy);
		bend += heading * ROAD.segment;
		heading += track.curve[i] * ROAD.segment * BEND;
	}
	return view;
}

/** Screen position of a road-space point: { x, y, scale (px per metre), z, heading, clip }, or null. */
export function place(view, dist, x, y = 0) {
	const start = view.points[0].dist;
	const at = view.camera.dist + ((((dist - view.camera.dist + 60) % view.track.length) + view.track.length) % view.track.length) - 60;
	const z = at - view.camera.dist;
	const n = Math.floor((at - start) / ROAD.segment);
	if (z < NEAR || n < 0 || n >= SEGMENTS) return null;
	const a = view.points[n];
	const b = view.points[n + 1];
	const t = (at - a.dist) / ROAD.segment;
	const scale = view.f / z;
	const wx = lerp(a.bend, b.bend, t) + x - view.camera.x;
	const wy = lerp(a.y, b.y, t) + y - view.camY;
	return { x: view.width / 2 + wx * scale, y: view.horizon - wy * scale, scale, z, wx, wy, heading: lerp(a.heading, b.heading, t), clip: b.clip };
}

/** Screen position of a lateral offset at one of the view's own points. Whole-pixel rows show no seams. */
export function edge(view, point, x, y = 0) {
	const scale = view.f / Math.max(point.z, NEAR);
	const sy = view.horizon - (point.y + y - view.camY) * scale;
	return [view.width / 2 + (point.bend + x - view.camera.x) * scale, (y === 0 ? Math.round(sy) : sy) + (point.bleed ?? 0)];
}

/** How far round the circuit the camera looks, 0..1, for the panorama. */
export function bearing(view) {
	const s = wrap(view.track, view.camera.dist);
	return (sample(view.track, view.track.heading, Math.min(s, view.track.length - 8)) * BEND + view.camera.yaw) / (Math.PI * 2);
}
