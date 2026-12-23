// What moves and is not a kart: sparks, smoke, skid marks, flames, crates and items in use.
import * as THREE from 'three';
import { DRIFT_TIERS, TAU } from './config.js';
import { Batch, ball, lathe, plate, rod, roundedBox, torus } from './geo.js';
import { createBoxes } from './rubberband-and-hazards.js';
import { gloss, laid, light, metal, printed } from './materials.js';
import { visualYaw } from './drift-winds-the-key.js';
import { createRandom, hash } from './random.js';
import { laneAngle, place, shortcutHeight } from './three-giant-workbenches.js';
import { drawn, paint } from './textures3d.js';
import { blend, fill, line } from './draw2d.js';

const SPARKS = 700;
const PUFFS = 240;
const CONFETTI = 260;
const SKID_QUADS = 1500;
const REAR = [-0.78, 0.78];

export function kartPose(track, kart) {
	const cut = kart.lane === 'cut';
	const p = place(track, kart.dist, kart.x);
	const lane = cut ? laneAngle(track, kart.dist) : 0;
	return { ...p, lane, raised: cut ? shortcutHeight(track, kart.dist) : 0, yaw: p.heading + visualYaw(kart) + lane };
}

const onKart = (pose, x, y, z) => [pose.x + Math.cos(pose.yaw) * x - Math.sin(pose.yaw) * z, pose.y + pose.raised + y, pose.z + Math.sin(pose.yaw) * x + Math.cos(pose.yaw) * z];

/** Ruled notebook paper, shaded into its centre crease. */
let page;
const notebook = () => (page ??= paint(256, 256, (ctx) => {
	fill(ctx, '#fffef8');
	for (let y = 14; y < 256; y += 22) fill(ctx, '#3d86d8', 0, y, 256, 5);
	for (const side of [-1, 1]) {
		fill(ctx, '#e23b3b', 126 + side * 62, 0, 5, 256);
		line(ctx, [[128, 0], [128 + side * 100, 256]], '#8b9bb5', 3);
	}
	fill(ctx, blend(ctx, [84, 0, 172, 0], ['#3a4a6a00', '#3a4a6acc', '#3a4a6a00']));
	fill(ctx, '#2a3854', 126, 0, 4, 256);
}));

function paperPlane() {
	const geometry = new THREE.BufferGeometry();
	const [nose, left, right, inLeft, inRight, keel] = [[0, 0, -1.5], [-1.15, 0.26, 1.2], [1.15, 0.26, 1.2], [-0.12, 0.1, 1.2], [0.12, 0.1, 1.2], [0, -0.5, 1.2]];
	geometry.setAttribute('position', new THREE.Float32BufferAttribute([nose, left, inLeft, nose, inRight, right, nose, inLeft, keel, nose, keel, inRight].flat(), 3));
	const at = geometry.attributes.position;
	const uv = Array.from({ length: 24 }, (_, i) => (i % 2 ? (1.2 - at.getZ(i >> 1)) / 2.7 : 0.5 + at.getX(i >> 1) / 2.4));
	geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	geometry.computeVertexNormals();
	const map = notebook();
	const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25, side: THREE.DoubleSide }));
	mesh.scale.setScalar(1.7);
	mesh.castShadow = true;
	return mesh;
}

function inkBlot() {
	const outline = Array.from({ length: 48 }, (_, k) => {
		const a = (k / 48) * TAU;
		const r = 1.45 + Math.sin(a * 3) * 0.2 + Math.sin(a * 7 + 1) * 0.22;
		return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
	});
	const blot = new Batch().add(gloss, plate(new THREE.Shape(outline), 0.02, 0.07), '#141f6e', [0, 0.07, 0], [-Math.PI / 2, 0, 0]);
	for (const [x, z, r] of [[2.1, 0.5, 0.3], [-1.9, -1.1, 0.36], [0.7, 2.1, 0.24], [-1.3, 1.8, 0.18], [1.5, -1.9, 0.2]]) blot.add(gloss, ball(1, 16), '#141f6e', [x, 0.03, z], [0, 0, 0], [r, 0.1, r]);
	return blot.build();
}

export function createEffects(scene, track, theme) {
	const random = createRandom(9);
	const kick = (n) => (random() - 0.5) * n;
	let particles = [];
	const pool = (count, material) => {
		const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, count);
		mesh.setColorAt(0, new THREE.Color());
		mesh.frustumCulled = false;
		scene.add(mesh);
		return mesh;
	};
	const sparks = pool(SPARKS, light(drawn('needle'), { side: THREE.DoubleSide }));
	// Each spark is a white-hot thread inside a wider streak of its tier's colour.
	const glows = pool(SPARKS, light(drawn('dot'), { side: THREE.DoubleSide, opacity: 0.75 }));
	glows.renderOrder = 3;
	sparks.renderOrder = 4;
	const puffs = pool(PUFFS, new THREE.MeshBasicMaterial({ map: drawn('puff'), transparent: true, opacity: 0.34, depthWrite: false }));
	const confetti = pool(CONFETTI, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false, fog: false }));
	const line = place(track, 0);
	['#ffc42e', '#ffe08a', '#f2a818', '#fff3cf', '#ffb01f'].forEach((tone, t) => {
		for (let k = t; k < CONFETTI; k += 5) confetti.setColorAt(k, new THREE.Color(tone));
	});

	const skids = new THREE.BufferGeometry();
	skids.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SKID_QUADS * 18), 3));
	const skidMesh = new THREE.Mesh(skids, new THREE.MeshBasicMaterial({ color: `rgb(${theme.groove})`, opacity: 0.4, side: THREE.DoubleSide, ...laid }));
	skidMesh.frustumCulled = false;
	skidMesh.renderOrder = 1;
	scene.add(skidMesh);

	const face = drawn('crate');
	const crateSkin = printed(face, { roughness: 0.22, metalness: 0.2, envMapIntensity: 0.7, emissive: '#ffffff', emissiveMap: face, emissiveIntensity: 0.12 });
	const crateShape = roundedBox(2, 2, 2, 0.26);
	const words = drawn('spin');
	const crates = createBoxes(track).map(({ s, x }) => {
		const mesh = new THREE.Mesh(crateShape, crateSkin);
		mesh.castShadow = true;
		scene.add(mesh);
		return { mesh, at: place(track, s, x, 1.35) };
	});

	const amber = new THREE.MeshBasicMaterial({ color: '#ff8a00', toneMapped: false });
	const kits = Array.from({ length: 6 }, () => {
		const cone = (r, long, color, opacity, order) => {
			const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, long, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, long / 2), light(null, { color, opacity }));
			mesh.renderOrder = order;
			return mesh;
		};
		const kit = {
			flames: [0, 1].map(() => new THREE.Group().add(cone(0.19, 2, '#ff5a0c', 0.75, 3), cone(0.13, 1.35, '#ffe27a', 1, 4))),
			stars: [0, 1].map(() => new THREE.Sprite(new THREE.SpriteMaterial({ map: drawn('dot'), depthTest: false, depthWrite: false, fog: false, toneMapped: false }))),
			cap: new Batch().add(metal, lathe([[1.62, 0], [1.68, 0.08], [1.6, 0.18], [1.5, 0.9], [1.3, 1.9], [1, 2.35], [0.5, 2.6], [0, 2.65]], 40), '#f3c04a').build(),
			bands: [0, 1].map(() => new Batch().add(amber, rod([0, 0, -0.5], [0, 0, 0.5], 0.11)).build()),
			hooks: new Batch().add(amber, torus(0.95, 0.13, 8, 24), '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0], [1, 0.45, 1]).build(),
			swoosh: new THREE.Mesh(new THREE.BufferGeometry(), light(null, { color: '#ff6a50', side: THREE.DoubleSide })),
			shout: new THREE.Sprite(new THREE.SpriteMaterial({ map: words, depthTest: false, depthWrite: false, fog: false, toneMapped: false })),
		};
		kit.cap.scale.setScalar(0.34);
		kit.shout.renderOrder = 6;
		scene.add(...kit.flames, ...kit.stars, kit.cap, ...kit.bands, kit.hooks, kit.swoosh, kit.shout);
		return kit;
	});
	const flying = new Map();

	function step(race, dt) {
		particles = particles.filter((p) => (p.life -= dt) > 0);
		for (const p of particles) {
			p.at.addScaledVector(p.go, dt);
			if (p.color) p.go.y -= 15 * dt;
		}
		const emit = (at, go, life, size, color) => particles.push({ at: new THREE.Vector3(...at), go: new THREE.Vector3(...go), life, span: life, size, color });
		for (const kart of race.karts) {
			const sliding = kart.driftDir !== 0;
			if (!sliding && kart.boostTime <= 0 && !kart.offroad && kart.spinTimer <= 0) continue;
			const pose = kartPose(track, kart);
			const [ahead, across] = [[Math.sin(pose.heading), -Math.cos(pose.heading)], [Math.cos(pose.yaw), Math.sin(pose.yaw)]];
			for (const wheel of REAR) {
				const at = onKart(pose, wheel, 0.15, 0.95);
				const launch = kart.boostTime > 0 && race.time < 1;
				const drag = launch ? -0.12 : 0.4;
				if (random() < (launch ? 0.9 : kart.id ? 0.06 : 0.26)) emit(launch ? onKart(pose, wheel * 1.25, 0.2, 1.5) : at, [ahead[0] * kart.v * drag + kick(launch ? 5 : 2.4), 0.6 + random(), ahead[1] * kart.v * drag + kick(launch ? 5 : 2.4)], 0.6 + random() * 0.4, (launch ? 0.9 : 0.6) + random() * 0.6);
				if (!sliding || !kart.driftTier) continue;
				const tier = DRIFT_TIERS[kart.driftTier - 1];
				const out = -kart.driftDir * (2.5 + random() * 5);
				// The outer tyre carries the slide, so it throws most of the sparks, clear of the number plate.
				for (let k = wheel * kart.driftDir < 0 ? 0 : 7; k < (kart.id ? 3 : 8); k++) {
					const ride = kart.v * (0.96 - random() * 0.3);
					emit(at, [ahead[0] * ride + across[0] * out + kick(3), 1.6 + random() * 4.6, ahead[1] * ride + across[1] * out + kick(3)], 0.2 + random() * 0.34, 0.035 + random() * 0.04, tier.color);
				}
			}
		}
	}

	function drawParticles(camera) {
		const smoke = theme.smoke.map((tone) => new THREE.Color(tone));
		const [matrix, side, along, out, color] = [new THREE.Matrix4(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
		const wide = new THREE.Matrix4();
		sparks.count = puffs.count = 0;
		for (const { at, go, life, span, size, color: tone } of particles) {
			const left = life / span;
			const near = camera.position.distanceToSquared(at);
			if (!tone && near > 70 && puffs.count < PUFFS) {
				const across = size * (1.9 - left) * Math.min(1, left * 3) * 1.6;
				puffs.setColorAt(puffs.count, color.copy(smoke[0]).lerp(smoke[1], 1 - left));
				puffs.setMatrixAt(puffs.count++, matrix.compose(at, camera.quaternion, side.setScalar(across)));
			}
			if (!tone || near < 26 || sparks.count >= SPARKS) continue;
			along.copy(go).sub(camera.userData.velocity);
			const long = (0.2 + along.length() * 0.032) * Math.min(1, left * 2.5);
			out.copy(camera.position).sub(at).normalize();
			side.crossVectors(along.normalize(), out).normalize();
			out.crossVectors(side, along);
			matrix.makeBasis(side.multiplyScalar(size * 0.7), along.multiplyScalar(long), out).setPosition(at);
			sparks.setColorAt(sparks.count, color.set(tone).lerp(smoke[0], 0.45));
			glows.setColorAt(sparks.count, color.set(tone));
			glows.setMatrixAt(sparks.count, wide.makeScale(3.4, 1.5, 1).premultiply(matrix));
			sparks.setMatrixAt(sparks.count++, matrix);
		}
		glows.count = sparks.count;
		for (const mesh of [sparks, glows, puffs]) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
	}

	function drawSkids(race) {
		const { position } = skids.attributes;
		let at = 0;
		for (const kart of race.karts) {
			let before = null;
			for (const mark of kart.skids) {
				mark.edges ??= REAR.map((wheel) => {
					const p = place(track, mark.dist, mark.x, 0.025);
					const [x, , z] = onKart({ ...p, yaw: p.heading + mark.yaw, raised: 0 }, wheel, 0, 0.76);
					const [nx, nz] = [Math.cos(p.heading) * 0.15, Math.sin(p.heading) * 0.15];
					return [[x - nx, p.y, z - nz], [x + nx, p.y, z + nz]];
				});
				if (before && mark.joined && at < SKID_QUADS * 6 - 12) {
					mark.edges.forEach(([left, right], k) => {
						const [oldLeft, oldRight] = before.edges[k];
						for (const p of [oldLeft, oldRight, left, left, oldRight, right]) position.setXYZ(at++, ...p);
					});
				}
				before = mark;
			}
		}
		skids.setDrawRange(0, at);
		position.needsUpdate = true;
	}

	function drawKit(race, kart, poses, camera) {
		const { flames, stars, cap, bands, hooks, swoosh, shout: cry } = kits[kart.id];
		const pose = poses[kart.id];
		const flicker = 0.85 + 0.15 * Math.sin(race.time * 90 + kart.id);
		flames.forEach((flame, k) => {
			flame.visible = kart.boostTime > 0;
			flame.position.set(...onKart(pose, k ? 0.42 : -0.42, 0.28, 1.5));
			flame.rotation.y = -pose.yaw;
			flame.scale.z = flicker * Math.min(1, kart.boostTime * 4) + 0.01;
		});
		stars.forEach((star, k) => {
			star.visible = kart.driftTier > 0;
			if (!star.visible) return;
			star.position.set(...onKart(pose, REAR[k], 0.2, 1.2));
			star.material.color.set(DRIFT_TIERS[kart.driftTier - 1].core);
			star.scale.setScalar((0.62 + 0.1 * kart.driftTier) * flicker);
		});
		cap.visible = kart.thimble > 0;
		cap.position.set(...onKart(pose, 0, 1.55 + Math.sin(race.time * 5) * 0.04, 0.2));
		const sling = race.shots.find((shot) => shot.kind === 'slingshot' && shot.owner === kart.id && shot.target >= 0);
		bands.forEach((band, k) => {
			band.visible = Boolean(sling);
			if (!sling) return;
			const [a, b] = [pose, poses[sling.target]].map((end) => new THREE.Vector3(...onKart(end, REAR[k] * 1.1, 0.62, 0)));
			band.position.lerpVectors(a, b, 0.5);
			band.scale.z = a.distanceTo(b);
			band.lookAt(b);
			if (k) return;
			hooks.position.set(...onKart(poses[sling.target], 0, 0.62, 0));
			hooks.rotation.y = -poses[sling.target].yaw;
		});
		hooks.visible = Boolean(sling);
		// A spin draws its own circle on the road, closing as the turn completes.
		const spinning = kart.spinTimer > 0;
		swoosh.visible = cry.visible = spinning;
		if (!spinning) return;
		swoosh.geometry.dispose();
		swoosh.geometry = new THREE.RingGeometry(2.2, 2.9, 64, 1, 0, Math.max(0.1, kart.spinAngle)).rotateX(-Math.PI / 2);
		swoosh.position.set(pose.x, pose.y + 0.4, pose.z);
		swoosh.rotation.y = Math.PI / 2 - pose.yaw;
		cry.position.set(pose.x, pose.y + 3.3, pose.z);
		cry.scale.set(5.8, 2.2, 1).multiplyScalar(Math.min(1, camera.position.distanceTo(cry.position) / 16));
	}

	/** Golden paper falls round the gantry once the player has won. */
	function drawConfetti(race) {
		const { finished, finishTime, place: rank } = race.karts[0];
		const age = race.time - finishTime + 1.2;
		confetti.visible = finished && rank === 1;
		if (!confetti.visible) return;
		const [matrix, turn, at, size] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0.34, 0.2, 1)];
		const [sin, cos] = [Math.sin(line.heading), Math.cos(line.heading)];
		for (let k = 0; k < CONFETTI; k++) {
			const [across, along] = [(hash(k) - 0.5) * 26, hash(k + 500) * 20];
			const high = 13 - ((age * (2.2 + hash(k + 900) * 1.6) + hash(k + 1300) * 13) % 13);
			at.set(line.x + cos * across + sin * along + Math.sin(age * 2 + k) * 0.4, line.y + high, line.z + sin * across - cos * along);
			turn.setFromEuler(new THREE.Euler(age * 3 + k, k * 2.4, age * 2 + k * 0.7));
			confetti.setMatrixAt(k, matrix.compose(at, turn, size));
		}
		confetti.instanceMatrix.needsUpdate = true;
	}

	function drawShots(race) {
		for (const [shot, mesh] of flying) {
			if (race.shots.includes(shot)) continue;
			scene.remove(mesh);
			mesh.traverse((part) => part.geometry?.dispose());
			flying.delete(shot);
		}
		for (const shot of race.shots) {
			if (shot.kind === 'slingshot') continue;
			const plane = shot.kind === 'paperplane';
			if (!flying.has(shot)) flying.set(shot, plane ? paperPlane() : inkBlot());
			const mesh = flying.get(shot);
			const spent = shot.glance ?? 0;
			const p = place(track, shot.dist, shot.x + spent * 17, (shot.lane === 'cut' ? shortcutHeight(track, shot.dist) : 0) + (plane ? 1.7 + Math.sin(shot.age * 6) * 0.2 + spent * 8 : 0));
			mesh.position.copy(p);
			mesh.rotation.set(plane ? 0.3 + spent : 0, -p.heading - spent * 0.9, plane ? Math.sin(shot.age * 8) * 0.25 + spent * 1.2 : 0, 'YXZ');
			scene.add(mesh);
		}
	}

	return {
		step,
		draw(race, poses, camera) {
			drawParticles(camera);
			drawSkids(race);
			for (const kart of race.karts) drawKit(race, kart, poses, camera);
			drawShots(race);
			drawConfetti(race);
			crates.forEach(({ mesh, at }, k) => {
				mesh.visible = race.boxes[k].hidden <= 0;
				mesh.position.set(at.x, at.y + Math.sin(race.time * 2.6 + k) * 0.12, at.z);
				mesh.rotation.y = -at.heading + Math.sin(race.time * 1.6 + k * 0.8) * 0.45;
			});
		},
		reset() {
			particles = [];
		},
	};
}
