// The giant's things that the benches share: pencils, books, lamps, gears, mugs and spools.
import * as THREE from 'three';
import { TAU } from './config.js';
import { ball, cylinder, flat, lathe, plate, ribbon, rod, roundedBox, torus, tube } from './geo.js';
import { film, gloss, matte, metal, printed, satin } from './materials.js';
import { RAMP, place, shortcutCentre, shortcutHeight } from './three-giant-workbenches.js';
import * as art from './textures3d.js';

export const BRASS = '#eab23a';
export const DEEP_BRASS = '#b67b26';
export const ALUMINIUM = '#d3dae0';
export const BLUE = '#1f4f7d';
export const PENCILS = ['#f2a818', '#d8342c', '#2f7fc4', '#f2a818', '#3c9a54'];
export const LYING = [Math.PI / 2, 0, 0];

export const outline = (points) => new THREE.Shape(points.map((p) => new THREE.Vector2(...p)));
export const move = (x, y, z, turn = 0) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z);
export const standing = (x, y, z) => new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y, z);

/** A frame standing on the table beside the road: local -z runs along the circuit, +x to its right. */
export function spot(track, s, x, turn = 0) {
	const p = place(track, s, x);
	return move(p.x, 0, p.z, turn - p.heading);
}

export function facing(track, from, to, turn = 0) {
	const [a, b] = [place(track, ...from), place(track, ...to)];
	return move(a.x, 0, a.z, Math.atan2(b.x - a.x, b.z - a.z) + turn);
}

/** Along the shortcut: `at` turns a fraction of its span into metres, `centre` is its middle. */
export function cutLane(track) {
	const { start, end } = track.shortcut;
	return { at: (t) => start + (end - start) * t, centre: (s) => shortcutCentre(track, s) ?? 4.4 };
}

/** A lane of the shortcut from s = `from` to `to`, with a rim each side; `raised` lifts it on open-sided rails. */
export function lane(batch, track, material, from, to, [rim, flank], raised) {
	const { bridge, half } = track.shortcut;
	const { at, centre } = cutLane(track);
	const lip = at(bridge ? 1 : RAMP.lip) - 0.01;
	const span = { from, to, step: 1.5, tile: 13 };
	const y = (s) => (raised ? shortcutHeight(track, Math.min(s, lip)) : 0) + 0.03;
	Object.assign(material, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
	const open = metal.clone();
	open.side = THREE.DoubleSide;
	batch.within(new THREE.Matrix4());
	batch.add(material, ribbon(track, [[(s) => centre(s) - half, y, 0], [centre, y, 0.5], [(s) => centre(s) + half, y, 1]], span));
	for (const side of [-1, 1]) {
		const edge = (offset) => (s) => centre(s) + side * half + offset;
		// The rim lies flat across the road.
		const top = (s) => y(s) + (edge(0)(s) > 6.5 ? 0.2 : 0);
		batch.add(metal, ribbon(track, [[edge(-0.12), y, 0], [edge(-0.12), top, 0], [edge(0.12), top, 0], [edge(0.12), y, 0]], span), rim);
		// The ramp's flank is an open drafting triangle: a sloping rail over a base rail.
		const rails = raised ? [[(s) => Math.max(0, y(s) - 0.75), y], [null, (s) => Math.min(y(s), 0.7)]] : [[null, y]];
		for (const [low, high] of rails) batch.add(open, ribbon(track, [[edge(0), low, 0], [edge(0), high, 1]], span), flank);
	}
}

/** Glowing arrows on the road: a boost pad 7 m long, or a pointer to the shortcut. */
export function arrows(batch, track, spots) {
	const chevrons = art.drawn('chevrons');
	const glow = film(chevrons, { emissive: '#ffffff', emissiveMap: chevrons, emissiveIntensity: 0.55 });
	batch.within(new THREE.Matrix4());
	for (const [from, x, y] of spots) batch.add(glow, ribbon(track, [[(s) => x(s) - 1.5, y, 0], [(s) => x(s) + 1.5, y, 1]], { from, to: from + 7, step: 1, tile: 7 }));
}

/** A signboard on a pencil post. */
export function signpost(batch, frame, words, field) {
	const face = art.sign(words, field, '#fff6de', '#ffb01f', [640, 300, 96]);
	batch.within(frame).add(satin, roundedBox(6.6, 3.2, 0.36, 0.1), field, [0, 5.9, 1.6]);
	batch.add(printed(face, { emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.25 }), new THREE.PlaneGeometry(6.4, 3), '#ffffff', [0, 5.9, 1.8]);
	pencil(batch, frame, 14, PENCILS[0], standing(0, 3.9, 0).scale(new THREE.Vector3(0.6, 0.6, 0.6)));
}

export function pencil(batch, frame, long, color, pose) {
	const [r, y, body] = [1.15, 1.03, long - 7.4];
	const tail = 1.2 + body / 2;
	const barrel = new THREE.CylinderGeometry(r, r, body, 6).toNonIndexed();
	barrel.computeVertexNormals();
	batch.within(frame, pose)
		.add(gloss, barrel, color, [0, y, 1.2], LYING)
		.add(matte, cylinder(r * 0.97, 0.32, 3.2), '#ecc48c', [0, y, 1.2 - body / 2 - 1.6], LYING)
		.add(matte, cylinder(0.33, 0.03, 1.1), '#3b3a40', [0, y, 1.2 - body / 2 - 3.7], LYING)
		.add(metal, cylinder(r * 1.02, r * 1.02, 1.6), BRASS, [0, y, tail + 0.8], LYING)
		.add(matte, lathe([[r * 0.95, 0], [r * 0.97, 1.1], [r * 0.8, 1.6], [0, 1.75]], 24), '#ee8b93', [0, y, tail + 1.5], LYING);
	for (const k of [0.4, 1.2]) batch.add(metal, torus(r * 1.02, 0.07), '#c98f2c', [0, y, tail + k]);
}

export function eraser(batch, frame, long = 8, pose) {
	batch.within(frame, pose)
		.add(matte, roundedBox(3, 2.7, long, 0.45), '#f08d98', [0, 1.35, 0])
		.add(matte, roundedBox(3.02, 2.72, long * 0.42, 0.44), '#4d86bd', [0, 1.35, long * 0.3])
		.add(satin, roundedBox(3.14, 2.84, long * 0.34, 0.12), '#fbf3df', [0, 1.36, -long * 0.02])
		.add(satin, roundedBox(3.17, 2.87, long * 0.06, 0.1), '#d9242b', [0, 1.36, long * 0.05]);
}

export function gear(batch, frame, r) {
	const shape = outline(art.cog(r, Math.round(r * 3)));
	for (let a = 0; a < TAU - 0.1; a += TAU / 5) shape.holes.push(new THREE.Path().absarc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.17, 0, TAU, true));
	batch.within(frame).add(metal, plate(shape, 1, 0.12), BRASS, [0, 0.65, 0], LYING).add(metal, cylinder(r * 0.16, r * 0.16, 2.2), DEEP_BRASS, [0, 1.1, 0]);
}

/** Lays `parts` end to end along the outside of a bend: each is [length, draw(frame, index)]. */
export function barrier(track, [from, to, side], parts) {
	for (let s = from, k = 0; s < to; k++) {
		const [long, draw] = parts[k % parts.length];
		const [a, b] = [place(track, s, side * 13.2), place(track, s + long / 1.19, side * 13.2)];
		draw(move((a.x + b.x) / 2, 0, (a.z + b.z) / 2, Math.atan2(a.x - b.x, a.z - b.z)), k);
		s += long / 1.19 + 1.2;
	}
}

/** The five books' cloths; art/spine-0 to spine-4 carry their titles. */
const CLOTHS = ['#a3262a', '#22406e', '#2c5f43', '#7a4a1c', '#c0572a'];

export function stationer(batch) {
	const shade = film(art.drawn('dot'), { color: '#3a1f0e', opacity: 0.55 });
	const paper = printed(art.drawn('pages'), { roughness: 0.9 });
	const rule = printed(art.drawn('ruler'), { roughness: 0.5 });
	const spines = CLOTHS.map((_, k) => printed(art.drawn(`spine-${k}`), { roughness: 0.6 }));
	const badge = film(art.sign('WINDUP|GP', '#ffffff00', '#23405f', '#23405fdd', [512, 340, 128]), { roughness: 0.3 });
	const glow = new THREE.MeshBasicMaterial({ color: '#fff0c4', fog: false, toneMapped: false, side: THREE.DoubleSide });
	const rest = (frame, wide, deep = wide) => batch.within(frame).add(shade, flat(wide, deep), '#ffffff', [0, 0.06, 0]);

	/** `stand` raises the pile on a block, where the road would hide its lowest title. */
	function books(frame, stack, stand = 0) {
		let y = stand;
		rest(frame, 57, 43);
		if (stand) batch.add(satin, roundedBox(41, stand, 27, 0.3), '#8a5a30', [0, stand / 2, 0]);
		for (const [title, long, thick, deep, turn] of stack) {
			batch.within(frame, move(0, y, 0, turn));
			for (const cover of [0.3, thick - 0.3]) batch.add(satin, roundedBox(long, 0.6, deep, 0.22), CLOTHS[title], [0, cover, 0]);
			batch.add(paper, new THREE.BoxGeometry(long - 1.4, thick - 1.1, deep - 1), '#ffffff', [0, thick / 2, 0.1]);
			const back = new THREE.CylinderGeometry(thick / 2, thick / 2, long, 14, 1, true, -Math.PI / 2, Math.PI);
			// The title runs along the book, and is printed as seen from in front so the curve does not stretch it.
			const { uv } = back.attributes;
			for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), 0.5 - 0.5 * Math.cos(uv.getX(i) * Math.PI));
			batch.add(spines[title], back.rotateZ(Math.PI / 2), '#ffffff', [0, thick / 2, deep / 2 - 0.2], [0, 0, 0], [1, 1, 0.48]);
			y += thick;
		}
	}

	function mug(frame) {
		const [glaze, band] = ['#fbf0d8', '#c9502f'];
		rest(frame, 25)
			.add(gloss, lathe([[5.4, 0.9], [6, 1.4], [6.5, 3], [6.75, 6], [6.75, 12], [6.7, 15.4], [6.95, 15.9], [6.75, 16.25], [6.45, 15.9], [6.3, 13]], 64), glaze)
			.add(matte, lathe([[0, 0], [5, 0], [5.35, 0.3], [5.45, 0.95]]), '#bd6a42')
			.add(gloss, cylinder(6.8, 6.8, 3.7, 64), band, [0, 13.4, 0])
			.add(gloss, cylinder(6.8, 6.8, 0.3, 64), band, [0, 11, 0])
			.add(gloss, cylinder(6.32, 6.32, 0.1, 40), '#5a2f17', [0, 14.4, 0])
			.add(gloss, tube([[6.3, 13.2, 0], [9.4, 13.6, 0], [11.4, 11, 0], [11.2, 7.4, 0], [9, 4.6, 0], [6.2, 3.9, 0]], 1, 40, 14), glaze, [0, 0, 0], [0, 0, 0], [1, 1, 1.25])
			.add(badge, new THREE.CylinderGeometry(6.8, 6.8, 5.4, 32, 1, true, -0.62, 1.24), '#ffffff', [0, 7.3, 0]);
	}

	function lamp(frame, reach, tip) {
		const [foot, elbow, wrist] = [[0, 3, 0], [11, 54, 0], [-reach, tip, 0]];
		rest(frame, 28).add(metal, lathe([[0, 0], [9.6, 0], [9.9, 0.5], [9.5, 1.3], [7, 1.9], [2.4, 2.4], [1.6, 3.4], [0, 3.6]]), BRASS);
		for (const [a, b, spring] of [[foot, elbow, 0.62], [elbow, wrist, 0.35]]) {
			for (const z of [-1, 1]) batch.add(metal, rod([a[0], a[1], z], [b[0], b[1], z], 0.45), BRASS);
			batch.add(metal, tube(Array.from({ length: 90 }, (_, k) => {
				const t = 0.04 + (k / 89) * spring;
				return [a[0] + (b[0] - a[0]) * t + 1.3 + Math.cos(k * 1.3) * 0.55, a[1] + (b[1] - a[1]) * t, Math.sin(k * 1.3) * 0.55];
			}), 0.13, 200, 4), '#c7ccd1');
		}
		for (const joint of [foot, elbow, wrist]) batch.add(metal, cylinder(1.7, 1.7, 3.4), BRASS, joint, LYING).add(metal, cylinder(0.85, 0.85, 4.2), DEEP_BRASS, joint, LYING);
		batch.within(frame, new THREE.Matrix4().makeRotationZ(-0.34).setPosition(...wrist))
			.add(metal, lathe([[9.6, -15.4], [9.9, -15.1], [9.3, -13.6], [7.4, -9], [4.6, -5], [3, -3.4], [2.6, -0.4], [1.6, 0.6], [0, 0.8]]), BRASS)
			.add(glow, lathe([[0, -5], [4.2, -5.4], [7, -9.2], [8.9, -13.6], [9.5, -15.3]]))
			.add(glow, ball(3), '#ffffff', [0, -10.4, 0]);
	}

	function cup(frame) {
		rest(frame, 23).add(gloss, lathe([[6, 0], [6.3, 0.3], [6.3, 16.6], [6.6, 17], [6.3, 17.4], [5.9, 17], [5.9, 2]]), '#2e7f86');
		for (const y of [2, 14.8]) batch.add(metal, cylinder(6.38, 6.38, 0.5, 48), BRASS, [0, y, 0]);
		PENCILS.slice(1).forEach((color, k) => {
			const a = (k / 4) * TAU + 0.5;
			const lean = new THREE.Euler(Math.PI / 2 + Math.cos(a) * 0.13, 0, Math.sin(a) * 0.13);
			pencil(batch, frame, 36, color, new THREE.Matrix4().makeRotationFromEuler(lean).setPosition(Math.sin(a) * 2.8, 22 + k * 2.5, Math.cos(a) * 2.8));
		});
	}

	function spool(frame, color) {
		rest(frame, 15);
		for (const y of [0.6, 10]) batch.add(satin, lathe([[0, -0.6], [4.6, -0.6], [4.8, -0.2], [4.8, 0.3], [4.4, 0.6], [0, 0.6]], 36), '#d9a566', [0, y, 0]);
		batch.add(satin, lathe(Array.from({ length: 57 }, (_, k) => [3.8 + (k % 2) * 0.15, 1.2 + k * 0.146]), 32), color);
	}

	function wall(frame, long = 58) {
		batch.within(frame).add(satin, roundedBox(0.7, 4.4, long, 0.12), '#dcae62', [0, 2.2, 0]);
		for (const side of [-1, 1]) batch.add(rule, new THREE.PlaneGeometry(long - 0.2, 4.2), '#ffffff', [side * 0.37, 2.2, 0], [0, (side * Math.PI) / 2, 0]);
	}

	return { rest, books, mug, lamp, cup, spool, wall, shade };
}
