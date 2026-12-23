// Screenshot scenes: karts are placed, then real race steps are played, so every frame is the game's own.
import { PLAYER, STEP } from './config.js';
import { createRace, stepRace } from './state.js';
import { driveKart } from './ai.js';

function run(race, seconds, control, watch) {
	for (let i = 0; i < seconds / STEP; i++) {
		stepRace(race, control(race), STEP);
		watch(race, STEP);
	}
}

function putKart(race, id, lap, s, x, v) {
	const splits = Array.from({ length: lap - 1 }, (_, i) => 28.9 + id * 0.21 - i * 0.6);
	Object.assign(race.karts[id], { dist: (lap - 1) * race.track.length + s, x, v, lap, splits, lapStart: race.time - s / 40 });
}

/** A race under way on lap `lap`: `pack` lists [id, metres ahead of s, x, speed]. Rivals hold their items. */
function underWay(circuit, seed, lap, s, pack) {
	const race = createRace({ circuit, seed });
	race.phase = 'racing';
	race.countdown = 0;
	race.time = (lap - 1) * 28.8 + s / 40;
	for (const [id, ahead, x, v] of pack) putKart(race, id, lap, s + ahead, x, v);
	for (const driver of race.drivers) Object.assign(driver, { lap: lap - 1, takeCut: false, wait: 9, bias: 0 });
	return race;
}

/** Desk: winding the key through the hairpin, crates on the road ahead, the ramp climbing off to the right. */
function stageCover(seed, watch) {
	const race = underWay(0, seed, 2, 480, [[PLAYER, 0, 1.2, 39], [1, 14, 3.4, 37], [2, 19, -2.6, 37.4], [3, 26, 2.6, 37], [4, 8, -4.6, 37.6], [5, -26, 0, 36]]);
	const kart = race.karts[PLAYER];
	const driver = race.drivers[PLAYER];
	[0, 1.4, -4, 2, -3].forEach((bias, id) => (race.drivers[id].bias = bias));
	Object.assign(kart, { item: 'slingshot', driftDir: 1, driftCharge: 0.62, keyAngle: -3.95 });
	run(race, 1.1, () => ({ ...driveKart(race, kart, driver, STEP), drift: true, item: false }), watch);
	for (const box of race.boxes) box.hidden = 0;
	race.callout = null;
	return race;
}

/** Desk: a fifth of a second after the lights, the player's perfect launch. */
function stageGrid(seed, watch) {
	const race = createRace({ seed });
	for (const kart of race.karts) kart.keyAngle = 0;
	const launch = (now) => ({ throttle: now.countdown < 0.5, brake: false, steer: 0, drift: false, item: false });
	while (race.phase === 'countdown') stepRace(race, launch(race), STEP);
	run(race, 0.2, launch, watch);
	race.karts[PLAYER].keyAngle = -0.25;
	return race;
}

/** Loft: the slingshot hauls the player at one rival as a paper plane spins another before the gear gate. */
function stageItems(seed, watch) {
	const race = underWay(1, seed, 2, 606, [[PLAYER, 0, -0.9, 40], [1, 16, 3.4, 40], [2, 26, -2.9, 38], [3, 50, 0.5, 38], [4, 38, 3.4, 38], [5, -30, 0, 36]]);
	const kart = race.karts[PLAYER];
	// The gap is in line, and the cat is out.
	race.time = 47.35;
	kart.item = 'slingshot';
	race.shots.push({ kind: 'paperplane', owner: 5, target: 2, dist: race.karts[2].dist - 7, x: -2.9, lane: 'road', age: 1 });
	run(race, 0.55, () => ({ ...driveKart(race, kart, race.drivers[PLAYER], STEP), drift: false, item: race.tick > 1 }), watch);
	race.shots.push({ kind: 'inkblot', owner: 1, dist: kart.dist + 7, x: -3.6, lane: 'road', age: 0 });
	return race;
}

/** Loft: a whole race driven by the game's own drivers, on the first seed won cleanly, held at the flag. */
function stageFinish(seed, watch) {
	const race = createRace({ circuit: 1, seed, autopilot: true });
	const line = race.laps * race.track.length;
	while (race.phase !== 'finished') {
		stepRace(race, null, STEP);
		if (race.karts[PLAYER].dist > line - 60) watch(race, STEP);
	}
	if (race.karts[PLAYER].place > 1 || race.karts[PLAYER].spinTimer > 0) return stageFinish(seed + 1, watch);
	run(race, 0.1, () => null, watch);
	race.karts[PLAYER].keyAngle = 0.35;
	return race;
}

const SCENES = { cover: stageCover, grid: stageGrid, items: stageItems, finish: stageFinish };

export function stageShot(name, seed, watch) {
	return (SCENES[name] ?? stageCover)(seed, watch);
}
