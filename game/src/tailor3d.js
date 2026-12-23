// Circuit 3, the Tailor's Cutting Mat: clear north light, an emerald mat on oak, brass shears and the Tape Loop bridge.
import * as THREE from 'three';
import { ball, cylinder, lathe, plate, rod, torus, tube } from './geo.js';
import { gloss, matte, metal, printed, satin } from './materials.js';
import { BRASS, DEEP_BRASS, LYING, arrows, barrier, cutLane, lane, move, outline, signpost, spot } from './props3d.js';
import { place, shortcutHeight } from './three-giant-workbenches.js';
import * as art from './textures3d.js';

const [CRIMSON, SAFFRON, COBALT] = ['#d01f3c', '#f7a90c', '#1f5fd6'];
const SILKS = [CRIMSON, SAFFRON, COBALT, '#f4ead6', '#17908a'];
const sized = (frame, k) => frame.clone().scale(new THREE.Vector3(k, k, k));

/** Open shears stood on their points, one each side of the road: karts drive between the blades. */
function shears(batch, frame, rest) {
	const blade = outline([[-1.8, 4.5], [1.8, 4.5], [2.3, -2], [1.5, -18], [0, -31], [-1.5, -18], [-2.3, -2]]);
	for (const side of [-1, 1]) {
		rest(frame.clone().multiply(move(side * 12.6, 0, 0)), 9, 6);
		batch.within(frame, new THREE.Matrix4().makeRotationZ(side * 0.42).setPosition(0, 28.2, side * 0.6))
			.add(metal, plate(blade, 0.6, 0.2), '#f6dc9a')
			.add(metal, rod([0, -3, side * 0.5], [0, -26, side * 0.5], 0.16), DEEP_BRASS)
			.add(metal, tube([[0, 2, 0], [-side * 0.6, 8, 0], [-side * 2.4, 14, 0]], 1.5), BRASS)
			.add(metal, torus(5.6, 1.3, 14, 48), BRASS, [-side * 3.8, 19.5, 0], [0, 0, side * 0.2], [0.85, 1.2, 1]);
	}
	batch.within(frame).add(metal, cylinder(1.9, 1.9, 3), DEEP_BRASS, [0, 28.2, 0], LYING).add(metal, cylinder(1.1, 1.1, 3.6), BRASS, [0, 28.2, 0], LYING);
}

/** Red velvet, gathered with gold thread and stuck with pearl-headed pins. */
function pincushion(batch, frame, rest) {
	rest(frame, 26).add(matte, ball(1, 40), '#c4162f', [0, 5.6, 0], [0, 0, 0], [10, 6.2, 10]);
	for (let k = 0; k < 4; k++) batch.add(satin, torus(1, 0.014, 6, 48), '#f3c04a', [0, 5.6, 0], [0, (k * Math.PI) / 4, 0], [10.05, 6.25, 10.05]);
	for (let k = 0; k < 11; k++) {
		const [x, z, long] = [Math.cos(k * 2.4) * (0.15 + k * 0.055), Math.sin(k * 2.4) * (0.15 + k * 0.055), 15 + (k % 3) * 2.4];
		const tip = [x * long * 1.2, 5.6 + long, z * long * 1.2];
		batch.add(metal, rod([x * 6, 9, z * 6], tip, 0.16), '#dfe5ea').add(gloss, ball(1.05), ['#fffaf2', '#ffd1dc', '#8fd0ff'][k % 3], tip);
	}
}

function button(batch, frame, color) {
	batch.within(frame, move(0, 2, 0)).add(gloss, lathe([[0, -0.3], [2, -0.4], [2.2, 0], [2, 0.5], [1.6, 0.3], [0, 0.3]], 32), color, [0, 0, 0], [0, 0, Math.PI / 2]);
	for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) batch.add(matte, cylinder(0.24, 0.24, 1, 10), '#2a1c20', [0, y, z], [0, 0, Math.PI / 2]);
}

/** A yellow measuring tape, arched over a row of thread spools across the inside of the hairpin. */
function layTape(batch, track, spool) {
	const { at, centre } = cutLane(track);
	lane(batch, track, printed(art.drawn('tape'), { side: THREE.DoubleSide, roughness: 0.55 }), at(0.02), at(0.98), ['#ffd23f', '#e0a010'], true);
	arrows(batch, track, [0.13, 0.2, 0.27, 0.35, 0.43].map((t) => [at(t), centre, (s) => shortcutHeight(track, s) + 0.07]));
	signpost(batch, spot(track, at(0.2), 9.6, 0.2), 'TAPE|LOOP  ➜', '#a3182f');
	[0.32, 0.41, 0.5, 0.59, 0.68].forEach((t, k) => {
		const s = at(t);
		spool(sized(spot(track, s, centre(s)), (place(track, s, centre(s)).y + shortcutHeight(track, s) - 0.1) / 10.6), SILKS[k]);
	});
}

function furnish(batch, track, { rest, lamp, spool, wall }) {
	const at = (s, x, turn) => spot(track, s, x, turn);
	layTape(batch, track, spool);
	shears(batch, sized(at(62, 0), 1.3), rest);
	for (const [s, x, size, silk] of [[30, -23, 1.5, 0], [52, -32, 2.1, 2], [31, 24, 1.7, 1], [58, 30, 2.2, 0], [-20, 26, 1.6, 4], [300, -30, 2, 1], [330, -24, 1.4, 0], [470, 28, 1.9, 2], [500, 24, 1.4, 1], [700, -30, 2.2, 0], [728, -28, 1.7, 1], [960, 30, 1.8, 4]]) spool(sized(at(s, x), size), SILKS[silk]);
	for (const [s, x] of [[92, -27], [262, -34], [440, 32], [655, -34], [796, -30], [1080, -30]]) pincushion(batch, at(s, x), rest);
	for (const [s, x, turn] of [[122, 34, 0.5], [560, -30, 0.2], [905, 34, 1], [1190, 32, 0.4]]) {
		for (const [k, y] of [[-1, 3.4], [0, 9.2], [1, 3.4]]) batch.within(at(s, x, turn)).add(satin, cylinder(3.4, 3.4, 34, 32), SILKS[k + 1 + (s % 3)], [k * 3.5, y, 0], LYING).add(matte, cylinder(1.1, 1.1, 36), '#d9b88a', [k * 3.5, y, 0], LYING);
	}
	lamp(at(772, -44, Math.PI), 26, 38);
	wall(at(-34, -12.6));
	const reel = [6, (frame, k) => spool(frame.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, 2.1, -2.3)).scale(new THREE.Vector3(0.44, 0.44, 0.44)), SILKS[k % 5])];
	const parts = [reel, [5, (frame, k) => button(batch, frame, SILKS[(k + 2) % 5])]];
	for (const bend of [[136, 350, -1], [380, 590, 1], [622, 880, -1], [1030, 1236, -1]]) barrier(track, bend, parts);
}

export const tailor = {
	picture: 'tailor',
	light: { sun: '#fff1d8', power: 3.2, from: [0.6, 0.72, 0.36], sky: '#d6ecff', ground: '#b08a62', fill: 0.5, rim: '#ffd9c0', fog: '#dfe6e4' },
	road: 'road-mat',
	groove: '3,20,14',
	kerb: ['#fff4e2', '#c4162f'],
	stitch: 'stitch',
	wood: 'oak',
	sheet: 'sheet-mat',
	ink: '#c9ffe4',
	smoke: ['#f2f8f5', '#cbdad4'],
	mugs: [[1010, 32, 2.4]],
	furnish,
};
