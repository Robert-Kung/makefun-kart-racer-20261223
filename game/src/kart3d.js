// The tinplate wind-up kart. Its brass key turns as a drift winds the spring, and glows while the spring is loaded.
import * as THREE from 'three';
import { DRIFT_TIERS, KART, TAU, clamp } from './config.js';
import { Batch, ball, cylinder, flat, lathe, loft, plate, roundedBox, torus, tube } from './geo.js';
import { gloss, laid, light, matte, metal } from './materials.js';
import { enamel, numberPlate, softDot } from './textures3d.js';

const BRASS = '#dd9d26';
const CHROME = '#dfe5ea';
const DARK = '#2a2427';
const SIDEWAYS = [0, 0, Math.PI / 2];
const UPRIGHT = [Math.PI / 2, 0, 0];
const KEY_TILT = (25 * Math.PI) / 180;
/** The butterfly spans 52% of the kart, so shell, driver and number plate stay in plain view. */
const BOW = (KART.width * 0.52) / 1.86;
const WHEELS = [1, -1].flatMap((side) => [{ x: side * 0.76, z: 0.76, r: 0.43, wide: 0.42 }, { x: side * 0.74, z: -0.9, r: 0.35, wide: 0.32, front: true }]);

function bowShape() {
	const shape = new THREE.Shape();
	const wing = [[0.2, 0.2, 0.24, 0.43, 0.54, 0.43], [0.8, 0.43, 0.93, 0.22, 0.93, 0], [0.93, -0.22, 0.8, -0.43, 0.54, -0.43], [0.24, -0.43, 0.2, -0.2, 0, -0.2]];
	shape.moveTo(0, 0.2);
	for (const side of [1, -1]) for (const curve of wing) shape.bezierCurveTo(...curve.map((v) => v * side));
	for (const side of [-1, 1]) shape.holes.push(new THREE.Path().absarc(side * 0.57, 0, 0.17, 0, TAU, true));
	return shape;
}

function buildWheel({ r, wide }) {
	const batch = new Batch();
	const w = wide / 2;
	batch.add(matte, lathe([[0.6, -1], [0.86, -1], [0.97, -0.8], [1, -0.45], [1, 0.45], [0.97, 0.8], [0.86, 1], [0.6, 1]].map(([a, b]) => [a * r, b * w]), 32), '#302a2b', [0, 0, 0], SIDEWAYS);
	for (const x of [-0.5, 0, 0.5]) batch.add(matte, torus(r, 0.012, 4, 24), '#191517', [x * w, 0, 0], [0, Math.PI / 2, 0]);
	for (const side of [-1, 1]) {
		const face = [0, 0, (-side * Math.PI) / 2];
		batch.add(gloss, lathe([[r * 0.63, w + 0.004], [r * 0.72, w + 0.012], [r * 0.82, w + 0.004]], 28), '#fff6e2', [0, 0, 0], face);
		batch.add(metal, lathe([[0, w + 0.05], [r * 0.16, w + 0.045], [r * 0.24, w + 0.01], [r * 0.5, w - 0.03], [r * 0.6, w + 0.012], [r * 0.64, w]], 28), CHROME, [0, 0, 0], face);
	}
	return batch;
}

/** The butterfly's outline as a closed tube of light, laid round its edge. */
function glowRim(shape, radius) {
	const points = shape.getSpacedPoints(90).slice(0, -1).map(({ x, y }) => new THREE.Vector3(x, y, 0));
	return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 160, radius, 8, true);
}

function sharedParts() {
	const bow = bowShape();
	return {
		key: new Batch()
			.add(metal, plate(bow, 0.06, 0.075), BRASS)
			.add(metal, cylinder(0.24, 0.27, 0.34, 32), '#c98a24', [0, 0, 0], UPRIGHT)
			.add(metal, lathe([[0, 0.25], [0.09, 0.24], [0.16, 0.19], [0.19, 0.1]], 28), '#ffe08a', [0, 0, 0.03], UPRIGHT)
			.add(metal, torus(0.27, 0.035, 8, 28), '#ffe9a8', [0.57, 0, 0.1])
			.add(metal, torus(0.27, 0.035, 8, 28), '#ffe9a8', [-0.57, 0, 0.1]),
		rim: glowRim(bow, 0.075),
		halo: glowRim(bow, 0.19),
		arc: new THREE.TorusGeometry(1.16, 0.06, 8, 40, 1.5),
		wheels: [buildWheel(WHEELS[0]), buildWheel(WHEELS[1])],
		shadow: new THREE.MeshBasicMaterial({ map: softDot(), color: '#140c10', opacity: 0.7, ...laid }),
	};
}

let shared = null;

function arch(radius, half) {
	const geometry = new THREE.PlaneGeometry(1, 1, 8, 16);
	const { position } = geometry.attributes;
	for (let i = 0; i < position.count; i++) {
		const across = position.getX(i) * 2;
		const a = 0.32 + (position.getY(i) + 0.5) * 2.7;
		const reach = radius - 0.07 * across ** 4;
		position.setXYZ(i, across * half, Math.sin(a) * reach, Math.cos(a) * reach);
	}
	geometry.computeVertexNormals();
	return geometry;
}

const lacquer = (options) => new THREE.MeshPhysicalMaterial({ metalness: 0.1, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.5, ...options });

function buildBody(racer, disc) {
	const batch = new Batch();
	// A shade under the roster colour: the sun and the lacquer bring it back up.
	const tin = new THREE.Color(racer.color).multiplyScalar(0.92);
	const shell = lacquer({ map: enamel(racer), color: '#ededed' });
	const paint = lacquer({ vertexColors: true, side: THREE.DoubleSide });
	batch.add(shell, loft([[-1.56, 0.42, 0.13, 0.12], [-1.46, 0.43, 0.23, 0.19], [-1.05, 0.48, 0.35, 0.27], [-0.4, 0.53, 0.45, 0.33, 2.3], [0.2, 0.53, 0.49, 0.34, 2.5], [0.7, 0.52, 0.46, 0.33, 2.4], [1.12, 0.5, 0.36, 0.28]], 40));
	batch.add(matte, roundedBox(1.02, 0.1, 2.3, 0.05), DARK, [0, 0.23, -0.05]);
	batch.add(metal, torus(0.155, 0.032), CHROME, [0, 0.42, -1.55]);
	batch.add(matte, new THREE.CircleGeometry(0.15, 24), '#1d191b', [0, 0.42, -1.575], [0, Math.PI, 0]);
	batch.add(matte, ball(1, 24), '#3a211a', [0, 0.83, 0.14], [0, 0, 0], [0.34, 0.07, 0.42]);
	batch.add(gloss, torus(1, 0.1, 8, 36), racer.trim, [0, 0.845, 0.14], UPRIGHT, [0.34, 0.44, 0.5]);
	batch.add(paint, loft([[0.44, 0.88, 0.2, 0.2], [0.56, 0.93, 0.24, 0.24], [0.8, 0.88, 0.2, 0.22], [1.14, 0.68, 0.08, 0.1]], 24), tin);
	batch.add(metal, tube([[-0.32, 0.78, 0.6], [-0.3, 1.14, 0.62], [-0.15, 1.28, 0.63], [0.15, 1.28, 0.63], [0.3, 1.14, 0.62], [0.32, 0.78, 0.6]], 0.036, 24), CHROME);
	batch.add(paint, roundedBox(1.02, 0.46, 0.34, 0.12), tin, [0, 0.5, 1.12]);
	batch.add(metal, roundedBox(1.07, 0.035, 0.36, 0.015), BRASS, [0, 0.29, 1.12]);
	batch.add(metal, tube([[-0.62, 0.36, 1.1], [-0.52, 0.25, 1.42], [0, 0.23, 1.5], [0.52, 0.25, 1.42], [0.62, 0.36, 1.1]], 0.045, 20), CHROME);
	for (const side of [-1, 1]) {
		const x = side * 0.76;
		batch.add(paint, arch(0.53, 0.27), tin, [x, 0.44, 0.76]);
		batch.add(matte, arch(0.5, 0.25).scale(-1, 1, 1), DARK, [x, 0.44, 0.76]);
		for (const edge of [-0.27, 0.27]) batch.add(metal, tube(Array.from({ length: 12 }, (_, k) => [x + edge, 0.44 + Math.sin(0.32 + k * 0.245) * 0.46, 0.76 + Math.cos(0.32 + k * 0.245) * 0.46]), 0.018, 14, 5), BRASS);
		batch.add(paint, roundedBox(0.36, 0.05, 0.5, 0.024), tin, [side * 0.74, 0.77, -0.86], [0.1, 0, 0]);
		batch.add(metal, cylinder(0.082, 0.082, 0.05, 20), CHROME, [side * 0.4, 0.55, 1.3], UPRIGHT);
		batch.add(gloss, ball(0.062, 14), '#ff3b2a', [side * 0.4, 0.55, 1.325]);
		batch.add(metal, tube([[side * 0.5, 0.5, -0.5], [side * 0.6, 0.4, -0.2], [side * 0.56, 0.32, 0.5], [side * 0.3, 0.3, 1.2], [side * 0.28, 0.33, 1.48]], 0.055, 20), CHROME);
		batch.add(metal, ball(0.1), CHROME, [side * 0.27, 0.66, -1.24]);
		batch.add(gloss, new THREE.CircleGeometry(0.075, 20), '#fff3c4', [side * 0.27, 0.66, -1.343], [0, Math.PI, 0]);
		batch.add(metal, cylinder(0.225, 0.225, 0.04, 28), BRASS, [side * 0.485, 0.55, 0.06], SIDEWAYS);
		batch.add(disc, new THREE.CircleGeometry(0.2, 24), '#ffffff', [side * 0.508, 0.55, 0.06], [0, (side * Math.PI) / 2, 0]);
	}
	batch.add(new THREE.MeshStandardMaterial({ map: numberPlate(racer), roughness: 0.4 }), new THREE.PlaneGeometry(0.52, 0.27), '#ffffff', [0, 0.46, 1.296]);
	return batch;
}

function buildDriver(batch, racer, disc) {
	const suit = racer.trim;
	batch.add(matte, loft([[-0.3, 0, 0.17, 0.12], [-0.12, 0, 0.23, 0.15], [0.1, 0, 0.27, 0.16], [0.24, 0, 0.12, 0.1]], 24), suit, [0, 1, 0.3], [0.12 - Math.PI / 2, 0, 0]);
	const head = new Batch()
		.add(gloss, ball(0.315, 32), racer.color, [0, 0, 0], [0, 0, 0], [0.97, 1, 1.06])
		.add(gloss, torus(0.262, 0.062, 10, 36), suit, [0, 0, 0], [0, Math.PI / 2, 0], [1.06, 1, 1.15])
		.add(matte, torus(0.24, 0.045), '#2a1a16', [0, -0.21, 0], UPRIGHT)
		.add(matte, torus(0.318, 0.026, 8, 36), '#2a1a16', [0, 0.03, 0], UPRIGHT, [0.98, 1.07, 1])
		.add(matte, ball(0.2), '#e3a986', [0, -0.1, -0.16], [0, 0, 0], [0.95, 0.8, 0.9])
		.add(disc, new THREE.CircleGeometry(0.17, 28), '#ffffff', [0, 0.03, 0.376]);
	for (const side of [-1, 1]) {
		batch.add(matte, tube([[side * 0.24, 1.17, 0.27], [side * 0.36, 1.02, 0.1], [side * 0.25, 0.98, -0.1], [side * 0.15, 0.99, -0.18]], 0.068, 10), suit);
		batch.add(matte, ball(0.082, 12), '#5b3320', [side * 0.15, 1, -0.19]);
		head.add(metal, torus(0.088, 0.024, 6, 20), BRASS, [side * 0.1, 0.035, -0.318], [0, side * -0.3, 0]);
		head.add(gloss, ball(0.084, 14), '#1c3346', [side * 0.1, 0.035, -0.31], [0, 0, 0], [1, 1, 0.5]);
	}
	const skull = head.build();
	skull.position.set(0, 1.5, 0.2);
	return skull;
}

export function createKartModel(racer) {
	shared ??= sharedParts();
	const root = new THREE.Group();
	const disc = new THREE.MeshStandardMaterial({ map: numberPlate(racer, 128), roughness: 0.4 });
	const batch = buildBody(racer, disc);
	const skull = buildDriver(batch, racer, disc);
	const body = batch.build();
	const wheels = WHEELS.map((spec) => {
		const steer = new THREE.Group();
		const roll = shared.wheels[spec.front ? 1 : 0].build();
		steer.position.set(spec.x, spec.r, spec.z);
		root.add(steer.add(roll));
		return { steer, roll, spec };
	});

	const mount = new Batch()
		.add(metal, cylinder(0.06, 0.06, 0.6, 20), BRASS, [0, 0, 0.3], UPRIGHT)
		.add(metal, cylinder(0.1, 0.14, 0.1), '#c98a24', [0, 0, 0.17], UPRIGHT)
		.build();
	mount.position.set(0, 0.86, 0.9);
	mount.rotation.x = -KEY_TILT;
	const key = shared.key.build();
	key.position.z = 0.6;
	key.scale.setScalar(BOW);
	const glow = (parent, geometry, opacity) => {
		const mesh = new THREE.Mesh(geometry, light(null, { opacity }));
		parent.add(mesh);
		return mesh;
	};
	const rims = [glow(key, shared.rim, 1), glow(key, shared.halo, 0.36)];
	const arcs = [0, 1, 2].map(() => {
		const arc = glow(mount, shared.arc, 0.6);
		arc.position.z = 0.6;
		return arc;
	});
	const shadow = new THREE.Mesh(flat(2.9, 3.9), shared.shadow);
	shadow.renderOrder = 2;
	mount.add(key);
	body.add(mount, skull);
	root.add(body, shadow);
	return { root, body, wheels, key, rims, arcs, shadow, skull };
}

export function poseKart({ body, wheels, key, rims, arcs, shadow, skull }, kart, time, lift) {
	const drift = kart.driftDir;
	const running = kart.boostTime > 0 ? kart.boostTime / kart.boostSpan : 0;
	body.position.y = Math.sin(time * 47 + kart.id * 2) * 0.007;
	body.rotation.set(running ? 0.05 : 0, 0, drift * 0.085 + kart.steer * 0.03);
	skull.rotation.set(0, -kart.steer * 0.2 - drift * 0.35, -kart.steer * 0.16 - drift * 0.14);
	for (const { steer, roll, spec } of wheels) {
		roll.rotation.x = -(kart.dist / spec.r) % TAU;
		if (spec.front) steer.rotation.y = clamp(drift * 0.5 - kart.steer * 0.3, -0.6, 0.6);
	}
	key.rotation.z = -kart.keyAngle;
	// A resting key is plain brass. Its edge lights up in the tier's colour while the spring is loaded or let go.
	const tier = running ? kart.boostTier : drift ? kart.driftTier : 0;
	for (const rim of rims) {
		rim.visible = tier > 0;
		if (tier) rim.material.color.set(DRIFT_TIERS[tier - 1].color);
	}
	arcs.forEach((arc, k) => {
		arc.visible = running > 0;
		arc.rotation.set((k - 1) * 0.16, 0, k * 2.1 - kart.keyAngle);
		arc.scale.setScalar(BOW * (1 + k * 0.13));
		arc.material.opacity = Math.min(1, running * 3) * (0.8 - k * 0.2);
		arc.material.color.set(k ? DRIFT_TIERS[kart.boostTier - 1].color : '#fff3c4');
	});
	shadow.position.y = 0.02 - lift;
}
