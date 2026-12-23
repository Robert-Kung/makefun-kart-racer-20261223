// Circuit 2, the Watchmaker's Loft: lantern light on walnut, a watch-dial road, the timed gear gate and the cat.
import * as THREE from 'three';
import { TAU } from './config.js';
import { Batch, ball, cylinder, flat, lathe, loft as shell, plate, rod, roundedBox, torus } from './geo.js';
import { gloss, laid, matte, metal, printed, satin } from './materials.js';
import { BRASS, DEEP_BRASS, LYING, PENCILS, arrows, barrier, gear, lane, move, outline, signpost, spot, standing } from './props3d.js';
import { gateOpen, gateTurn, laneAngle, pawAt, place, shortcutCentre } from './tracks3d.js';
import * as art from './textures3d.js';

const STEEL = '#cfd6dc';
const WHEEL = 11.4;

function screwdriver(batch, frame, color) {
	batch.within(frame, move(0, 1.15, 0))
		.add(gloss, lathe([[0, 0], [0.9, 0.1], [1.15, 1], [0.95, 3], [1.15, 5.4], [1.1, 7.4], [0.6, 8.4], [0, 8.4]], 10), color, [0, 0, 2.4], LYING)
		.add(metal, cylinder(0.75, 0.75, 1), BRASS, [0, 0, 2], LYING)
		.add(metal, cylinder(0.36, 0.36, 11), STEEL, [0, 0, -3.8], LYING)
		.add(metal, roundedBox(1.3, 0.24, 2.2, 0.08), STEEL, [0, 0, -10]);
}

function mallet(batch, frame) {
	batch.within(frame)
		.add(satin, cylinder(0.5, 0.62, 13), '#d8a05c', [0, 1.7, 2], LYING)
		.add(satin, roundedBox(6.4, 3.4, 3.6, 0.4), '#9a5a2c', [0, 1.7, -5]);
	for (const side of [-1, 1]) batch.add(metal, roundedBox(0.5, 3.6, 3.8, 0.12), BRASS, [side * 2.4, 1.7, -5]);
}

function lantern(batch, frame, rest) {
	const glow = new THREE.MeshBasicMaterial({ color: '#ffc65c', fog: false, toneMapped: false });
	rest(frame, 17)
		.add(metal, lathe([[0, 0], [5, 0], [5.2, 0.6], [4.4, 1.6], [3.6, 2.4]]), BRASS)
		.add(glow, lathe([[3, 2.4], [3.9, 5], [3.9, 9], [3, 11.6]]))
		.add(metal, lathe([[4.2, 11.4], [4.4, 12], [2.2, 14.4], [1.2, 15.4], [0, 15.6]]), BRASS)
		.add(metal, torus(3.4, 0.24), DEEP_BRASS, [0, 17.4, 0]);
	for (let a = 0; a < TAU - 0.1; a += TAU / 6) batch.add(metal, rod([Math.cos(a) * 4.2, 2, Math.sin(a) * 4.2], [Math.cos(a) * 4.2, 11.8, Math.sin(a) * 4.2], 0.2), BRASS);
}

/** The glass stands over the road, its lower rim sunk in the bench, so the lens is an arch to drive through. */
function magnifier(batch, frame) {
	const glass = new THREE.MeshPhysicalMaterial({ color: '#d8f2ff', transparent: true, opacity: 0.16, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
	batch.within(frame)
		.add(metal, torus(13, 0.95, 14, 72), BRASS, [0, 6, 0])
		.add(glass, new THREE.CircleGeometry(12.2, 48), '#ffffff', [0, 6, 0]);
	batch.within(frame, new THREE.Matrix4().makeRotationZ(0.72).setPosition(0, 6, 0))
		.add(metal, cylinder(1, 1.3, 4), DEEP_BRASS, [0, 15.4, 0])
		.add(gloss, lathe([[0, 0], [1.5, 0.2], [1.7, 3], [1.35, 8], [2, 15], [1.3, 17.4], [0, 17.6]], 32), '#7c2f1c', [0, 17, 0]);
}

/** A pocket watch propped up behind a bend. Its hands belong to `enliven`. */
const watchPose = (track) => spot(track, 748, -31, 1.05).multiply(new THREE.Matrix4().makeRotationX(-0.16).setPosition(0, 21, 0));
function pocketWatch(batch, track, rest) {
	rest(spot(track, 748, -31, 1.05), 60, 26);
	batch.within(watchPose(track))
		.add(metal, lathe([[0, -3], [17, -3], [20.6, -1.6], [21.4, 0], [20.8, 1.4], [19.4, 1.9], [18.4, 1.3]], 80), BRASS, [0, 0, 0], LYING)
		.add(printed(art.drawn('watch-dial'), { roughness: 0.35 }), new THREE.CircleGeometry(18.9, 72), '#ffffff', [0, 0, 1])
		.add(metal, cylinder(2.1, 1.7, 4), DEEP_BRASS, [0, 22.8, -0.6])
		.add(metal, cylinder(2.7, 2.7, 2.6, 14), BRASS, [0, 25.6, -0.6])
		.add(metal, torus(4.6, 0.55), BRASS, [0, 29, -0.6]);
}

function layGate(batch, track, rest) {
	const { start, end, gate } = track.shortcut;
	const at = (t) => start + (end - start) * t;
	const centre = (s) => shortcutCentre(track, s) ?? 4.4;
	lane(batch, track, printed(art.sign('', '#46302a', '', '#553a30', [256, 256, 0])), at(0.02), at(0.98), [BRASS, DEEP_BRASS]);
	arrows(batch, track, [0.13, 0.2, 0.27].map((t) => [at(t), centre, () => 0.06]));
	signpost(batch, spot(track, 670, 10.4, 0.25), 'GEAR GATE|TIME IT  ➜', '#6a2418');
	for (const [s, x, r, high] of [[gate + 26, 36, 12, 10], [gate + 13, 48, 7.4, 6.2], [gate + 58, 34, 7, 5.6]]) gear(batch, spot(track, s, x, 0.35).multiply(standing(0, high, 0)), r);
	rest(spot(track, gate + 24, 38), 50, 14);
}

/** The gate: a brass wheel lying in the lane, its high toothed rim broken by two gaps. */
function gateWheel(track) {
	const { gate } = track.shortcut;
	const spotAt = place(track, gate, shortcutCentre(track, gate));
	const batch = new Batch();
	const arc = (r, from, to, n) => Array.from({ length: n + 1 }, (_, k) => {
		const a = from + ((to - from) * k) / n;
		const reach = typeof r === 'function' ? r(k) : r;
		return [Math.cos(a) * reach, Math.sin(a) * reach];
	});
	const rim = outline([...arc((k) => (k % 4 < 2 ? WHEEL : WHEEL * 0.9), 0.5, Math.PI - 0.5, 46), ...arc(8.6, Math.PI - 0.5, 0.5, 30)]);
	batch.add(metal, cylinder(WHEEL * 0.93, WHEEL * 0.93, 1.2, 64), '#a8742c', [0, -0.57, 0]);
	for (const r of [2.4, 5.2, 7.6]) batch.add(metal, torus(r, 0.09, 6, 64), '#ffdf8a', [0, 0.04, 0], LYING);
	for (const turn of [0, Math.PI]) batch.within(new THREE.Matrix4().makeRotationY(turn + Math.PI / 2)).add(metal, plate(rim, 1.3, 0.14), BRASS, [0, 0.6, 0], LYING);
	const wheel = batch.build();
	wheel.position.copy(spotAt);
	return { wheel, rest: -(spotAt.heading + laneAngle(track, gate)) };
}

/** The Watchmaker's cat: one great ginger arm with a cream mitten, reaching over the edge of the bench. */
function catPaw() {
	const coat = printed(art.drawn('fur'), { roughness: 0.95 });
	const batch = new Batch()
		.add(coat, shell([[-1, 1.7, 1.9, 1.4], [2, 2.2, 2, 1.8], [7, 5.4, 2.1, 2], [14, 12, 2.6, 2.5], [24, 23, 3.4, 3.2], [34, 35, 4, 3.8]], 28))
		.add(matte, ball(1, 24), '#fff3dc', [0, 1.5, -1.6], [0, 0, 0], [2.5, 1.55, 2.5]);
	for (const [x, z] of [[-1.75, -3], [-0.62, -3.8], [0.62, -3.8], [1.75, -3]]) batch.add(matte, ball(0.86, 16), '#fffaf0', [x, 0.95, z], [0, 0, 0], [0.86, 1, 1.15]);
	for (const x of [-1.15, 0, 1.15]) batch.add(matte, rod([x, 1.5, -3.9], [x, 0.7, -4.4], 0.09), '#8a5236');
	return batch.build();
}

function furnish(batch, track, { rest, books, lamp, cup, spool }) {
	const at = (s, x, turn) => spot(track, s, x, turn);
	layGate(batch, track, rest);
	pocketWatch(batch, track, rest);
	magnifier(batch, at(694, 0, -0.12));
	for (const [s, x] of [[26, -20], [596, -19], [664, -24], [800, -24], [1010, 24], [1400, 24]]) lantern(batch, at(s, x), rest);
	lamp(at(60, 40, 0.1), 26, 38);
	books(at(40, -42, -1.6), [[1, 38, 6, 25, 0], [4, 34, 5.5, 23, 0.12], [0, 36, 6, 24, -0.08]]);
	books(at(636, -44, 0.5), [[4, 40, 6.5, 25, 0], [2, 36, 6, 24, 0.1], [1, 38, 5.5, 24, -0.1], [0, 32, 5, 21, 0.16]]);
	books(at(700, 74, 1.2), [[2, 42, 7, 25, 0], [0, 38, 6, 24, 0.1], [4, 36, 6, 22, -0.1]]);
	cup(at(12, 25));
	spool(at(-12, 20), '#c0572a');
	gear(batch, at(4, -21), 6);
	const parts = [[21, (frame, k) => screwdriver(batch, frame, PENCILS[(k * 2 + 1) % 5])], [16, (frame) => mallet(batch, frame)]];
	for (const bend of [[92, 214, -1], [310, 440, -1], [498, 548, 1], [640, 880, -1], [944, 1120, 1], [1160, 1310, -1]]) barrier(track, bend, parts);
}

/** What moves on this bench: the gate, the watch's hands and the paw with the shadow that foretells it. */
function enliven(world, track) {
	const { wheel, rest } = gateWheel(track);
	const signal = track.shortcut.gate - 17;
	const post = place(track, signal, shortcutCentre(track, signal) - 4.6);
	const lampOn = new THREE.Mesh(ball(0.9), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }));
	lampOn.position.set(post.x, post.y + 4.6, post.z);
	world.add(new Batch().add(metal, cylinder(0.24, 0.4, 5), BRASS, [post.x, post.y + 1.6, post.z]).add(metal, torus(0.95, 0.16), BRASS, [post.x, post.y + 4.6, post.z], LYING).build());
	const hands = [[9.5, 1.1], [15, 0.7]].map(([long, wide], k) => {
		const pivot = new THREE.Group();
		pivot.applyMatrix4(watchPose(track));
		const hand = new Batch().add(satin, plate(outline([[-wide, -2], [-wide * 0.7, long * 0.7], [0, long], [wide * 0.7, long * 0.7], [wide, -2]]), 0.2, 0.05), '#1d2b45').build();
		hand.position.z = 1.5 + k * 0.3;
		return pivot.add(hand);
	});
	const { s, x } = track.paw;
	const home = place(track, s, x);
	const paw = catPaw();
	paw.rotation.y = -home.heading - Math.PI / 2;
	const shade = new THREE.Mesh(flat(11, 9), new THREE.MeshBasicMaterial({ map: art.softDot(), color: '#160c08', ...laid }));
	shade.position.set(home.x, home.y + 0.1, home.z);
	shade.renderOrder = 2;
	world.add(wheel, lampOn, paw, shade, ...hands);
	return (time) => {
		wheel.rotation.y = rest + gateTurn(time);
		lampOn.material.color.set(gateOpen(time) ? '#59ff7a' : '#ff4a2e');
		hands.forEach((hand, k) => (hand.children[0].rotation.z = -(k ? time * 0.4 + 1 : time * 0.034 - 1.05)));
		const { shade: dark, down } = pawAt(time);
		paw.visible = dark > 0.02;
		paw.position.set(home.x, home.y + (1 - down) * 17, home.z);
		shade.material.opacity = dark * 0.85;
	};
}

export const loft = {
	picture: 'loft',
	light: { sun: '#ffc277', power: 3.7, from: [-0.62, 0.6, 0.36], sky: '#ffdcae', ground: '#6a3a1c', fill: 0.5, rim: '#ff9a4a', fog: '#b9793c' },
	road: 'road-dial',
	groove: '66,34,14',
	kerb: ['#fff1cf', '#cf8a16'],
	wood: 'walnut',
	sheet: () => art.sign('', '#2f5a48', '', '#d9b45a', [1024, 640, 0]),
	ink: '#5a2c10',
	smoke: ['#fff4e0', '#e2cfb2'],
	mugs: [[1240, 34, 2.4]],
	furnish,
	enliven,
};
