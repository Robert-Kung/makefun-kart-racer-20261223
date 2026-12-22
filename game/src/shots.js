// The screenshot scenes behind ?shot=cover|grid|items|finish&seed=N. A scene sets karts on the
// circuit and then plays real stepRace ticks with an autopilot, so every frame is the game's own.
import { LAPS, PLAYER, STEP } from './config.js';
import { createRace, stepRace } from './state.js';
import { driveKart } from './ai.js';

const FULL_RACE_LIMIT = 60 * 200;

function run(race, seconds, control = () => null) {
	for (let i = 0; i < seconds / STEP; i++) stepRace(race, control(race), STEP);
}

/** Puts a kart on lap `lap`, `s` metres past the line, already at racing speed. */
function putKart(race, id, lap, s, x, v) {
	const splits = Array.from({ length: lap - 1 }, (_, i) => 35.4 + id * 0.21 - i * 0.6);
	Object.assign(race.karts[id], { dist: (lap - 1) * race.track.length + s, x, v, lap, splits, lapStart: race.time - s / 40 });
}

/** A race under way on lap `lap`: `pack` lists [id, metres ahead of s, x, speed]. Rivals hold their items. */
function underWay(circuit, seed, lap, s, pack) {
	const race = createRace({ circuit, seed });
	race.phase = 'racing';
	race.countdown = 0;
	race.time = (lap - 1) * 35.2 + s / 40;
	for (const [id, ahead, x, v] of pack) putKart(race, id, lap, s + ahead, x, v);
	for (const driver of race.drivers) Object.assign(driver, { lap: lap - 1, takeCut: false, wait: 9, bias: 0 });
	return race;
}

/** Lap 2 into the vineyard hairpin: a charged drift, the pack ahead, the fork in view. */
function stageCover(seed) {
	const race = underWay(0, seed, 2, 503, [[PLAYER, 0, 0.4, 39], [1, 12.5, 1.6, 37], [2, 15, -3.6, 37.4], [3, 21, -1, 37], [4, 4.4, -4.4, 37.4], [5, -26, 0, 36]]);
	const kart = race.karts[PLAYER];
	const driver = race.drivers[PLAYER];
	Object.assign(kart, { item: 'sunflare', driftDir: 1, driftCharge: 1.3 });
	driver.bias = 1;
	race.drivers[1].bias = 2.4;
	race.drivers[2].bias = -4;
	race.drivers[4].bias = -3;
	run(race, 1.2, () => ({ ...driveKart(race, kart, driver, STEP), drift: true, item: false }));
	return { race, screen: 'race' };
}

/** Lights out: six karts on their painted boxes, the instant after GO. */
function stageGrid(seed) {
	const race = createRace({ circuit: 0, seed });
	const launch = (now) => ({ throttle: now.countdown < 0.5, brake: false, steer: 0, drift: false, item: false });
	while (race.phase === 'countdown') stepRace(race, launch(race), STEP);
	run(race, 0.2, launch);
	return { race, screen: 'race' };
}

/** Marina sunset: boosting for the pier as the player's Sunflare spins the rival ahead, once. */
function stageItems(seed) {
	const { split } = createRace({ circuit: 2, seed }).track.shortcut;
	const race = underWay(2, seed, 3, split - 66, [[PLAYER, 0, 4, 39], [1, 17, 1.6, 38], [2, 36, 1, 37], [3, 23, -3.8, 37], [4, -30, 0, 36], [5, -40, 2, 36]]);
	const kart = race.karts[PLAYER];
	race.drivers[PLAYER].takeCut = true;
	kart.place = 4;
	race.karts[1].place = 3;
	kart.item = 'sunflare';
	race.karts[3].item = 'olive_oil';
	race.drivers[3].wait = 1.24;
	race.drivers[3].bias = -3;
	race.drivers[1].bias = 2;
	const drive = (item) => ({ ...driveKart(race, kart, race.drivers[PLAYER], STEP), item });
	stepRace(race, drive(true), STEP);
	kart.item = 'espresso';
	while (race.karts[1].spinTimer === 0 && race.shots.length > 0) stepRace(race, drive(race.shots[0].age > 0.7), STEP);
	kart.item = 'boomerang';
	run(race, 0.3, () => drive(false));
	return { race, screen: 'race' };
}

/** Whole three-lap races, seed after seed, until the player wins one with a shortcut on the way. */
function stageFinish(seed) {
	for (let attempt = 0; attempt < 40; attempt += 1) {
		const race = createRace({ circuit: 1, seed: seed + attempt, laps: LAPS, autopilot: true });
		while (race.phase !== 'finished' && race.tick < FULL_RACE_LIMIT) stepRace(race, null, STEP);
		if (race.karts[PLAYER].place !== 1 || race.karts[PLAYER].cuts === 0) continue;
		run(race, 4.6);
		return { race, screen: 'results' };
	}
	throw new Error('no winning run found');
}

const SCENES = { cover: stageCover, grid: stageGrid, items: stageItems, finish: stageFinish };

export function stageShot(name, seed) {
	return (SCENES[name] ?? stageCover)(seed);
}
