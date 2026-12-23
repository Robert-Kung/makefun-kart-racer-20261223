// The camera, the light and the frame.
import * as THREE from 'three';
import { PLAYER, RACERS, lerp, smooth } from './config.js';
import { createEffects, kartPose } from './fx3d.js';
import { createKartModel, poseKart } from './kart3d.js';
import { buildWorld } from './world3d.js';
import { setAnisotropy } from './textures3d.js';
import { headingAt, place, sample, wrapAngle } from './tracks3d.js';

const DEG = Math.PI / 180;
const CHASE = { height: 2.8, back: 6.5, pitch: -9 * DEG, fov: 55, boostFov: 62 };
const GRID = { height: 5.2, back: 9.5, side: -3.1, yaw: 3.15 * DEG, pitch: -9 * DEG, fov: 55 };
/** Past the flag the view slides left, clear of the results card. */
const FINISH = { height: 3.1, back: 6.7, pitch: 4 * DEG, fov: 76, shift: 0.19 };
const SUN_REACH = 46;

/** A studio in miniature for enamel and brass to reflect: bright windows, warm walls, dark floor. */
function reflections(renderer) {
	const room = new THREE.Scene();
	const panel = (color, strength, w, h, ...at) => {
		const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength) }));
		mesh.position.set(...at);
		mesh.lookAt(0, 0, 0);
		room.add(mesh);
	};
	room.background = new THREE.Color(0.3, 0.27, 0.22);
	panel('#5c3016', 0.4, 80, 80, 0, -9, 0.01);
	for (let k = 0; k < 3; k++) panel('#fff4da', 7, 7, 13, -20, 13, -14 + k * 9);
	panel('#e8f4ff', 3, 16, 9, 4, 12, -24);
	panel('#ffe6bd', 3, 18, 6, 6, 12, 24);
	panel('#fff2d8', 2.2, 10, 10, 0, 26, 0);
	return new THREE.PMREMGenerator(renderer).fromScene(room, 0.03).texture;
}

function lightRoom(scene) {
	const sun = new THREE.DirectionalLight();
	sun.castShadow = true;
	sun.shadow.mapSize.set(2048, 2048);
	Object.assign(sun.shadow.camera, { left: -SUN_REACH, right: SUN_REACH, top: SUN_REACH, bottom: -SUN_REACH, near: 1, far: 260 });
	sun.shadow.bias = -0.0004;
	sun.shadow.normalBias = 0.05;
	sun.shadow.radius = 3;
	const rim = new THREE.DirectionalLight('#ffffff', 0.5);
	rim.position.set(0.8, 0.45, 0.6);
	const room = new THREE.HemisphereLight();
	scene.add(sun, sun.target, room, rim);
	return { sun, rim, room, from: new THREE.Vector3() };
}

export function createScene(canvas) {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
	renderer.toneMapping = THREE.ACESFilmicToneMapping;
	renderer.toneMappingExposure = 1.12;
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFSoftShadowMap;
	setAnisotropy(renderer.capabilities.getMaxAnisotropy());

	const scene = new THREE.Scene();
	scene.background = new THREE.Color();
	scene.fog = new THREE.Fog('#ffffff', 150, 620);
	scene.environment = reflections(renderer);
	const camera = new THREE.PerspectiveCamera(CHASE.fov, 1.6, 0.3, 900);
	camera.rotation.order = 'YXZ';
	camera.userData.velocity = new THREE.Vector3();
	const lights = lightRoom(scene);
	const { sun } = lights;
	const stages = [];
	let stage = null;
	let track = null;

	/** Shows a race's circuit, building its bench the first time, and lights the room for it. */
	function enter(race) {
		if (track?.index === race.track.index) return;
		track = race.track;
		if (stage) stage.group.visible = false;
		if (!stages[track.index]) {
			const group = new THREE.Group();
			const world = buildWorld(track);
			group.add(world.world);
			stages[track.index] = { ...world, group, effects: createEffects(group, track, world.theme) };
			scene.add(group);
		}
		stage = stages[track.index];
		stage.group.visible = true;
		const { light } = stage.theme;
		sun.color.set(light.sun);
		sun.intensity = light.power;
		lights.from.set(...light.from).normalize();
		lights.rim.color.set(light.rim);
		lights.room.color.set(light.sky);
		lights.room.groundColor.set(light.ground);
		lights.room.intensity = light.fill;
		scene.fog.color.set(light.fog);
		scene.background.set(light.fog);
	}

	const models = RACERS.map(createKartModel);
	scene.add(...models.map((model) => model.root));
	const rig = { heading: 0, fov: CHASE.fov, snap: true, podium: 0 };
	let scaleLimit = 2;

	function resize() {
		renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, scaleLimit));
		renderer.setSize(window.innerWidth, window.innerHeight, false);
		camera.aspect = window.innerWidth / window.innerHeight;
		camera.updateProjectionMatrix();
	}
	window.addEventListener('resize', resize);
	resize();

	/** Chase view in the race, a raised view of the whole grid before it and a wide one of the finish. */
	function follow(race, dt) {
		enter(race);
		const kart = race.karts[PLAYER];
		const pose = kartPose(track, kart);
		const toward = (rate) => (rig.snap ? 1 : Math.min(1, rate * dt));
		const wanted = headingAt(track, kart.dist + 5) + pose.lane + kart.psi * 0.35;
		rig.heading += wrapAngle(wanted - rig.heading) * toward(7);
		rig.fov += ((kart.boostTime > 0 ? CHASE.boostFov : CHASE.fov) - rig.fov) * toward(5);
		rig.podium += ((kart.finished ? 1 : 0) - rig.podium) * toward(2.4);
		rig.snap = false;
		const grid = race.phase === 'countdown' ? 1 : 1 - smooth(0.25, 1.5, race.time);
		const blend = (key) => lerp(lerp(CHASE[key], GRID[key], grid), FINISH[key], rig.podium);
		const { heading } = rig;
		const [sin, cos, back, side] = [Math.sin(heading), Math.cos(heading), blend('back'), GRID.side * grid];
		camera.position.set(pose.x - sin * back + cos * side, pose.y + pose.raised * 0.8 + blend('height'), pose.z + cos * back + sin * side);
		camera.rotation.set(blend('pitch'), -(heading + GRID.yaw * grid), -kart.driftDir * 0.012);
		camera.fov = lerp(lerp(rig.fov, GRID.fov, grid), FINISH.fov, rig.podium);
		const { innerWidth: w, innerHeight: h } = window;
		camera.setViewOffset(w, h, w * FINISH.shift * rig.podium, 0, w, h);
		camera.updateProjectionMatrix();
		camera.updateMatrixWorld();
		camera.userData.velocity.set(Math.sin(pose.heading) * kart.v, 0, -Math.cos(pose.heading) * kart.v);

		// The shadow box sits ahead of the camera and moves in steps, so edges do not crawl.
		sun.target.position.set(...[pose.x + sin * 24, pose.y, pose.z - cos * 24].map((v) => Math.round(v * 3) / 3));
		sun.position.copy(lights.from).multiplyScalar(120).add(sun.target.position);
	}

	function draw(race) {
		enter(race);
		const poses = race.karts.map((kart) => kartPose(track, kart));
		race.karts.forEach((kart, id) => {
			const { root } = models[id];
			const pose = poses[id];
			root.visible = id === PLAYER || Math.hypot(pose.x - camera.position.x, pose.z - camera.position.z) > 4.6;
			const hop = kart.hop > 0 ? Math.sin((kart.hop / 0.24) * Math.PI) * 0.34 : 0;
			const lift = hop + pose.raised;
			root.position.set(pose.x, pose.y + lift, pose.z);
			const nose = place(track, kart.dist + 1, kart.x);
			root.rotation.set(Math.atan2(nose.y - pose.y, 1), -pose.yaw, -sample(track, track.bank, kart.dist) * Math.cos(kart.spinAngle), 'YXZ');
			poseKart(models[id], kart, race.time, hop);
		});
		stage.effects.draw(race, poses, camera);
		stage.animate(race.time, camera);
		renderer.render(scene, camera);
	}

	return {
		scene, camera, follow, draw, renderer,
		step(race, dt) {
			enter(race);
			stage.effects.step(race, dt);
		},
		reset() {
			stage?.effects.reset();
			rig.snap = true;
		},
		easeOff() {
			sun.castShadow = scaleLimit > 1;
			scaleLimit = Math.max(0.7, Math.min(scaleLimit, window.devicePixelRatio || 1) - 0.25);
			resize();
		},
	};
}
