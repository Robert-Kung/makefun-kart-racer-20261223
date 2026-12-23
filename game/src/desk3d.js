// Circuit 1, the Drafting Desk: morning sun, blueprint paper, stationery and the Set-Square Jump.
import * as THREE from 'three';
import { roundedBox } from './geo.js';
import { metal, printed } from './materials.js';
import { ALUMINIUM, BLUE, PENCILS, arrows, barrier, eraser, facing, gear, lane, move, pencil, signpost, spot } from './props3d.js';
import { RAMP, place, shortcutCentre, shortcutHeight } from './tracks3d.js';
import * as art from './textures3d.js';

/** A brushed set-square laid as a ramp, a gap to fly, a blueprint landing. */
function layShortcut(batch, track) {
	const { start, end, half } = track.shortcut;
	const at = (t) => start + (end - start) * t;
	const centre = (s) => shortcutCentre(track, s) ?? 4.4;
	lane(batch, track, new THREE.MeshStandardMaterial({ map: art.drawn('set-square'), metalness: 0.55, roughness: 0.34, side: THREE.DoubleSide }), at(0.02), at(RAMP.lip), [ALUMINIUM, '#aeb8c2'], true);
	lane(batch, track, printed(art.sign('', '#3f86b8', '', '#dff1fb', [256, 256, 0])), at(RAMP.land - 0.03), end, ['#5f9fc9', '#356f9c']);

	const lip = place(track, at(RAMP.lip), centre(at(RAMP.lip)));
	const tall = lip.y + track.shortcut.ramp;
	batch.within(move(lip.x, 0, lip.z, -lip.heading));
	batch.add(metal, roundedBox(half * 2, 0.5, 0.3, 0.1), ALUMINIUM, [0, tall - 0.2, 0]);
	for (const side of [-1, 1]) batch.add(metal, roundedBox(0.5, tall, 0.4, 0.1), ALUMINIUM, [side * (half - 0.2), tall / 2 - 0.3, 0.1]);

	signpost(batch, spot(track, at(0.2), 8.6, 0.2), 'SET-SQUARE|JUMP  ➜', BLUE);
	arrows(batch, track, [0.13, 0.2, 0.27, 0.335].map((t) => [at(t), centre, (s) => shortcutHeight(track, s) + 0.06]));
}

function furnish(batch, track, { books, lamp, cup, spool, wall }) {
	layShortcut(batch, track);
	const at = (s, x, turn) => spot(track, s, x, turn);
	wall(at(34, -13.4));
	wall(at(-42, -13.4));
	books(at(40, 34, 1.75), [[0, 40, 6.5, 26, 0], [1, 36, 5.5, 24, 0.12], [2, 38, 6, 24, -0.08], [4, 30, 4.5, 21, 0.2]]);
	cup(at(6, 27));
	spool(at(-9, 21), PENCILS[1]);
	lamp(at(66, 46, 0.12), 26, 38);
	gear(batch, at(1, -23), 5);
	books(at(292, -34, 0.3), [[1, 38, 6, 25, 0], [3, 34, 5, 23, 0.1], [0, 36, 5.5, 24, -0.1]]);
	lamp(facing(track, [558, -39], [606, -11], Math.PI / 2), 63, 34);
	books(facing(track, [640, -40], [526, 2]), [[3, 44, 7, 25, 0], [0, 40, 7, 24, 0.1], [1, 42, 6, 24, -0.08], [4, 34, 6, 21, 0.12]]);
	books(at(566, 45, -0.5), [[0, 38, 7, 25, 0], [1, 35, 6, 24, 0.1], [2, 37, 6, 24, -0.12], [3, 29, 5, 21, 0.16]]);
	books(at(664, 44, 0.4), [[2, 36, 6, 25, 0], [4, 33, 5, 23, 0.14], [1, 35, 6, 23, -0.05]]);
	cup(at(800, -28));
	wall(at(1010, -13.4));
	books(at(1010, 36, 0.1), [[4, 38, 6, 25, 0], [0, 35, 6, 24, 0.12], [2, 33, 5, 22, -0.1]]);
	const pencils = [22, (frame, k) => pencil(batch, frame, 22, PENCILS[k % 5])];
	const parts = [pencils, pencils, [8, (frame) => eraser(batch, frame)]];
	for (const bend of [[92, 262, -1], [326, 432, 1], [512, 726, -1], [756, 838, 1], [862, 976, -1], [1046, 1088, 1], [1108, 1232, -1]]) barrier(track, bend, parts);
}

export const desk = {
	picture: 'studio',
	light: { sun: '#ffecc6', power: 3.5, from: [-0.72, 0.74, -0.2], sky: '#b8dcff', ground: '#b87c48', fill: 0.36, rim: '#ffc98a', fog: '#f1d9ae' },
	road: 'road-blueprint',
	groove: '8,16,30',
	kerb: ['#fff6e4', '#d9242b'],
	wood: 'maple',
	sheet: () => art.drawn('sheet-desk'),
	ink: '#bfe6fa',
	smoke: ['#eef4fa', '#c9d6e2'],
	mugs: [[88, -34, 2.6], [567, -29, 0.7], [1130, 30, 0.6]],
	furnish,
};
