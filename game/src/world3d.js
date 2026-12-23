// Lays a circuit on its bench: table, road, kerbs, start grid and gantry, then the theme's own furniture.
import * as THREE from 'three';
import { PLAYER, RACERS } from './config.js';
import { Batch, flat, ribbon, roundedBox, tube } from './geo.js';
import { film, metal, printed, satin } from './materials.js';
import { PENCILS, arrows, eraser, move, pencil, spot, standing, stationer } from './props3d.js';
import { gridSlot } from './state.js';
import { place, shortcutCentre } from './three-giant-workbenches.js';
import { desk } from './desk3d.js';
import { loft } from './gear-gate-and-cat-paw.js';
import { tailor } from './tailor3d.js';
import * as art from './textures3d.js';

const THEMES = [desk, loft, tailor];
const BED = 10.6;

function layTrack(batch, track, theme) {
	const { length, shortcut } = track;
	const bed = printed(art.drawn(theme.wood), { color: '#b9aba0' });
	batch.add(bed, ribbon(track, [[-BED - 0.25, null, -0.1], [-BED, -0.035, 0], [0, -0.05, 0.6], [BED, -0.035, 1.2], [BED + 0.25, null, 1.3]], { tile: 24 }));
	batch.add(printed(art.drawn(theme.road), { roughness: 0.92, envMapIntensity: 0.3 }), ribbon(track, [[-6.55, 0, 0], [0, 0, 0.5], [6.55, 0, 1]], { tile: length / Math.round(length / 26) }));
	const line = (offset) => (s) => track.line[Math.round(s / 2) % track.line.length] + offset;
	batch.add(film(art.drawn('groove'), { color: `rgb(${theme.groove})` }), ribbon(track, [[line(-2.5), 0.012, 0], [line(0), 0.012, 0.5], [line(2.5), 0.012, 1]]));
	batch.add(film(art.drawn('checks', 8, 2)), ribbon(track, [[-6.1, 0.02, 0], [6.1, 0.02, 1]], { to: 3.25, step: 1, tile: 3.25 }));

	const open = (s) => (shortcutCentre(track, s) ?? 99) < 6.8 + shortcut.half;
	const stripe = length / Math.round(length / 2.1);
	const kerb = theme.stitch ? printed(art.drawn(theme.stitch), { vertexColors: true }) : satin;
	for (let k = 0; (k + 0.5) * stripe < length; k++) {
		const [from, to] = [k * stripe, (k + 1) * stripe];
		for (const side of [-1, 1]) {
			if (side > 0 && (open(from) || open(to))) continue;
			const across = [[6.5, 0], [6.6, 0.12], [7, 0.17], [7.4, 0.12], [7.52, -0.04]].map(([x, y]) => [side * x, y, x - 6.5]);
			batch.add(kerb, ribbon(track, side > 0 ? across : across.reverse(), { from, to, step: stripe, tile: stripe }), theme.kerb[k % 2 ? 0 : 1]);
		}
	}
	arrows(batch, track, track.pads.map(({ s, x }) => [s, () => x, 0.03]));
}

function paintGrid(batch, track, ink) {
	for (let slot = 0; slot < 6; slot++) {
		const { dist, x } = gridSlot(slot);
		const p = place(track, dist + 0.5, x, 0.02);
		const map = art.gridBox(`P${slot + 1}`, `${RACERS[slot === 5 ? PLAYER : slot + 1].color}66`, ink);
		batch.within(move(p.x, p.y, p.z, -p.heading)).add(film(map), flat(3.5, 4.9));
	}
}

function gantry(batch, track, rest) {
	const frame = spot(track, 14, 0);
	const face = printed(art.drawn('ruler-gp'), { roughness: 0.5 });
	for (const side of [-1, 1]) {
		pencil(batch, frame, 18, PENCILS[side < 0 ? 1 : 2], standing(side * 11.9, 8.4, 0.9));
		eraser(batch, frame, 5, move(side * 12.1, 0, 0.6));
		rest(spot(track, 14, side * 11.9), 10, 8);
		batch.within(frame).add(face, new THREE.PlaneGeometry(26.8, 3.5), '#ffffff', [0, 12.1, side * 0.32], side > 0 ? [0, 0, 0] : [0, Math.PI, 0]);
	}
	const streamer = new THREE.PlaneGeometry(21.5, 1.9, 40, 1);
	const { position } = streamer.attributes;
	for (let i = 0; i < position.count; i++) {
		const x = position.getX(i);
		position.setY(i, position.getY(i) - 0.28 * Math.abs(Math.sin((x / 21.5) * Math.PI * 5)));
		position.setZ(i, Math.sin(x * 1.1) * 0.16);
	}
	streamer.computeVertexNormals();
	batch.add(satin, roundedBox(27, 3.7, 0.6, 0.12), '#dcae62', [0, 12.1, 0]);
	batch.add(printed(art.drawn('checks', 17, 1.5), { side: THREE.DoubleSide, roughness: 0.85 }), streamer, '#ffffff', [0, 9, 0.1]);
	const clip = [[-0.5, 0.9], [-0.5, -1.3], [0, -1.8], [0.5, -1.3], [0.5, 1.5], [0.05, 2], [-0.4, 1.5], [-0.4, 1.4]].map(([x, y]) => [x / 2, y / 2, 0]);
	for (let k = 0; k < 6; k++) batch.add(metal, tube(clip, 0.065, 40, 6), k % 2 ? '#e8554a' : '#cfd6dc', [k * 4.16 - 10.4, 10.15, 0.42]);
}

function layTable(batch, track, theme, shade) {
	const wood = printed(art.drawn(theme.wood, 13, 10));
	const turn = [0, 0.12, 0];
	batch.add(wood, flat(860, 660)).add(shade, flat(232, 150), '#ffffff', [-60, 0.04, 6], turn);
	batch.add(printed(art.drawn(theme.sheet), { roughness: 0.85 }), flat(210, 131), '#ffffff', [-62, 0.08, 4], turn);
}

/** One circuit's bench and room. `animate` moves what lives there. */
export function buildWorld(track) {
	const theme = THEMES[track.index];
	const world = new THREE.Group();
	const [surface, solid] = [new Batch(), new Batch()];
	const kit = stationer(solid);
	layTable(surface, track, theme, kit.shade);
	layTrack(surface, track, theme);
	paintGrid(surface, track, theme.ink);
	gantry(solid, track, kit.rest);
	theme.furnish(solid, track, kit);
	for (const [s, x, turn] of theme.mugs) kit.mug(spot(track, s, x, turn));

	const map = art.drawn(theme.picture, -3);
	const drum = new THREE.Mesh(new THREE.CylinderGeometry(430, 430, 172, 96, 1, true), new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, fog: false, toneMapped: false }));
	drum.position.y = 74;
	world.add(surface.build({ cast: false, cell: 90 }), solid.build({ cell: 90 }), drum);

	const steam = new THREE.MeshBasicMaterial({ map: art.drawn('steam'), transparent: true, opacity: 0.6, depthWrite: false, fog: false });
	const wisps = theme.mugs.map(([s, x]) => {
		const wisp = new THREE.Mesh(new THREE.PlaneGeometry(11, 20), steam);
		const p = place(track, s, x);
		wisp.position.set(p.x, 25, p.z);
		world.add(wisp);
		return wisp;
	});
	const tick = theme.enliven?.(world, track);

	function animate(time, camera) {
		tick?.(time);
		wisps.forEach((wisp, k) => {
			wisp.rotation.y = Math.atan2(camera.position.x - wisp.position.x, camera.position.z - wisp.position.z);
			wisp.scale.set(1 + Math.sin(time * 0.9 + k) * 0.08, 1 + Math.sin(time * 0.6) * 0.05, 1);
		});
	}
	return { world, theme, animate };
}
