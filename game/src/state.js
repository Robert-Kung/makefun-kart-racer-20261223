// The race itself. stepRace alone changes it, with no clock or global randomness: same seed and input, same race.
import { COUNTDOWN, CUP_POINTS, DRIFT_TIERS, KART, LAPS, PLAYER, RACERS } from './config.js';
import { createRandom } from './random.js';
import { applyBoost, createKart, stepKart } from './drift-winds-the-key.js';
import { createBoxes, hitKart, stepItems, useItem } from './rubberband-and-hazards.js';
import { createDriver, driveKart, rivalPace } from './ai.js';
import { GATE_MOUTH, buildTrack, gap, gateOpen, pawAt, shortcutCentre } from './three-giant-workbenches.js';

const IDLE = { throttle: false, brake: false, steer: 0, drift: false, item: false };

export function gridSlot(slot) {
	return { dist: -5 - Math.floor(slot / 2) * 5.6 - (slot % 2) * 1.6, x: slot % 2 === 0 ? -2.9 : 2.9 };
}

/** `cup` holds the points scored so far, a list by kart for each circuit raced; every race of a Grand Prix shares it. */
export function createRace({ circuit = 0, seed = 1, laps = LAPS, autopilot = false, cup = [] } = {}) {
	const track = buildTrack(circuit);
	const random = createRandom(seed);
	const race = {
		track, random, laps, autopilot, cup, phase: 'countdown', countdown: COUNTDOWN,
		time: 0, tick: 0, events: [], shots: [], boxes: createBoxes(track), callout: null, order: [],
	};
	race.emit = (type, kart, extra) => race.events.push({ type, id: kart ? kart.id : -1, ...extra });
	race.karts = RACERS.map((racer, id) => {
		const slot = gridSlot(id === PLAYER ? 5 : id - 1);
		return Object.assign(createKart(id, racer, slot.dist, slot.x), {
			place: id === PLAYER ? 6 : id, lap: 1, lapStart: 0, splits: [], item: null, roulette: 0, incoming: false,
			finished: false, finishTime: 0, itemsUsed: 0, turbos: 0, cuts: 0, launch: 0, paceScale: id === PLAYER ? 1 : track.pace,
		});
	});
	race.drivers = race.karts.map((kart) => createDriver(kart.id, random));
	return race;
}

function updatePlaces(race) {
	race.order = [...race.karts].sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist || a.id - b.id));
	race.order.forEach((kart, i) => (kart.place = i + 1));
}

function updateLap(race, kart, before) {
	const length = race.track.length;
	const line = kart.lap * length;
	if (kart.finished || kart.dist < line) return;
	// The crossing falls inside this step: split it there, so equal ticks still give distinct times.
	const at = race.time - ((kart.dist - line) / Math.max(kart.dist - before, 1e-6)) * race.dt;
	kart.splits.push(at - kart.lapStart);
	kart.lapStart = at;
	if (kart.lap >= race.laps) {
		kart.finished = true;
		kart.finishTime = at;
		race.emit('finish', kart);
		return;
	}
	kart.lap += 1;
	race.emit('lap', kart, { lap: kart.lap });
}

function bumpKarts(race) {
	for (let i = 0; i < race.karts.length; i++) {
		for (let j = i + 1; j < race.karts.length; j++) {
			const [a, b] = [race.karts[i], race.karts[j]];
			if (a.finished || b.finished) continue;
			const along = gap(race.track, a.dist, b.dist);
			const across = a.x - b.x;
			if (Math.abs(along) > KART.length || Math.abs(across) > KART.width) continue;
			if (a.thimble > 0 !== b.thimble > 0) hitKart(race, a.thimble > 0 ? b : a, 'thimble');
			const push = (KART.width - Math.abs(across)) * 0.12 * (across >= 0 ? 1 : -1);
			a.x += push;
			b.x -= push;
			const [rear, front] = along < 0 ? [a, b] : [b, a];
			if (Math.abs(across) < 1.2 && rear.v > front.v) {
				const swap = (rear.v - front.v) * 0.12;
				rear.v -= swap;
				front.v += swap;
			}
		}
	}
}

function stepPads(race, kart) {
	const cut = kart.lane === 'cut';
	const x = cut ? kart.x - shortcutCentre(race.track, kart.dist) : kart.x;
	for (const pad of cut ? race.track.cutPads : race.track.pads) {
		const along = gap(race.track, kart.dist, pad.s);
		if (along < 0 || along > 7 || Math.abs(x - pad.x) > 2.2) continue;
		if (kart.boostTime < 0.5) race.emit('pad', kart);
		applyBoost(kart, 0.7, 1.24);
	}
}

/** What the bench itself does to a kart: the gear gate throws it on or bounces it back, and the cat bats at the verge. */
function stepBench(race, kart, before) {
	const { track } = race;
	const { gate } = track.shortcut;
	const mouth = gap(track, kart.dist, gate - GATE_MOUTH);
	if (gate && kart.lane === 'cut' && mouth >= 0 && mouth < kart.dist - before) {
		if (gateOpen(race.time)) applyBoost(kart, 1, 1.3, 2);
		else Object.assign(kart, { v: -13, hop: 0.24, boostTime: 0 });
		race.emit(gateOpen(race.time) ? 'gear' : 'clunk', kart);
	}
	const { paw } = track;
	if (!paw || kart.invulnerable > 0 || pawAt(race.time).down < 0.9) return;
	if (Math.abs(gap(track, kart.dist, paw.s)) > 3 || Math.abs(kart.x - paw.x) > 3) return;
	Object.assign(kart, { v: kart.v * 0.55, hop: 0.24, invulnerable: 1 });
	race.emit('paw', kart);
}

function parkControl(race, kart, dt) {
	const spot = race.laps * race.track.length + (kart.place === 1 ? 9 : 3 + kart.place * 2.8);
	const x = kart.place === 1 ? 0 : kart.place % 2 ? 4.3 : -4.3;
	const left = spot - kart.dist;
	// The winner's spring runs down in a burst of flame.
	Object.assign(kart, { boostSpan: 0.4, boostTier: 3, boostTime: kart.place === 1 && race.time - kart.finishTime < 2.5 ? 0.4 : 0 });
	kart.v = Math.min(kart.v, Math.max(0, left * 3.2));
	const ease = Math.min(1, 3 * dt);
	kart.x += (x - kart.x) * ease;
	kart.psi -= kart.psi * ease;
	return { ...IDLE, throttle: left > 4 };
}

function stepCountdown(race, input, dt) {
	const before = Math.ceil(race.countdown);
	race.countdown -= dt;
	const player = race.karts[PLAYER];
	// Press the throttle as the last light goes, not before, for a perfect launch.
	player.launch = input.throttle ? player.launch + dt : 0;
	if (Math.ceil(race.countdown) !== before && race.countdown > 0 && race.countdown < 3) race.emit('beep', null);
	if (race.countdown > 0) return;
	race.phase = 'racing';
	race.emit('go', null);
	if (player.launch > 0 && player.launch < 0.75) {
		applyBoost(player, 0.9, 1.25, 2);
		race.emit('launch', player);
	}
}

const CALLS = {
	gear: ['CLEAN THROUGH!', '#ffd23f'],
	clunk: ['CLUNK! WAIT FOR THE GAP', '#ff9a6b'],
	paw: ['CAT!', '#ffb04a'],
	blocked: ['THIMBLE BLOCKED IT!', '#ffe08a'],
};

function callPlayerMoments(race) {
	const say = (text, color, seconds = 1.1) => (race.callout = { text, color, left: seconds, span: seconds });
	for (const event of race.events) {
		const kart = race.karts[event.id];
		const { type } = event;
		if (type === 'miniturbo') kart.turbos += 1;
		if (type === 'shortcut') kart.cuts += 1;
		if (type === 'go') say('GO!', '#ffd23f', 1.2);
		if (event.id !== PLAYER) continue;
		if (type === 'miniturbo') say(event.perfect ? 'PERFECT WIND!' : `${DRIFT_TIERS[event.tier - 1].name} TURBO!`, DRIFT_TIERS[event.tier - 1].color);
		if (type === 'lap') say(event.lap === race.laps ? 'FINAL LAP!' : `LAP ${event.lap}`, '#fff4e0', 1.4);
		if (type === 'shortcut') say(race.track.shortcut.call, '#9be564');
		if (CALLS[type]) say(...CALLS[type]);
	}
}

export function stepRace(race, input, dt) {
	race.events.length = 0;
	race.tick += 1;
	race.dt = dt;
	if (race.callout && (race.callout.left -= dt) <= 0) race.callout = null;
	if (race.phase === 'countdown') {
		stepCountdown(race, input ?? IDLE, dt);
		callPlayerMoments(race);
		updatePlaces(race);
		return race;
	}
	race.time += dt;
	for (const kart of race.karts) {
		const human = kart.id === PLAYER && !race.autopilot;
		let control = human ? input ?? IDLE : driveKart(race, kart, race.drivers[kart.id], dt);
		if (kart.finished) control = parkControl(race, kart, dt);
		kart.paceScale = race.autopilot ? kart.paceScale : rivalPace(race, kart);
		const before = kart.dist;
		stepKart(kart, control, race.track, dt, race.tick, race.emit);
		if (control.item) useItem(race, kart);
		if (!kart.finished) {
			stepPads(race, kart);
			stepBench(race, kart, before);
		}
		updateLap(race, kart, before);
	}
	bumpKarts(race);
	stepItems(race, dt);
	updatePlaces(race);
	callPlayerMoments(race);
	if (race.karts[PLAYER].finished) race.phase = 'finished';
	return race;
}

export function standings(race) {
	const pace = (kart) => Math.max(20, kart.dist / Math.max(race.time, 1));
	return race.order.map(({ id, racer, ...kart }, i) => ({ id, racer, place: i + 1, points: CUP_POINTS[i], time: kart.finished ? kart.finishTime : race.time + (race.laps * race.track.length - kart.dist) / pace(kart) }));
}

/** Enters a finished race in the cup, in place of any earlier try at that circuit, and adds each kart's cup total to its row. */
export function scoreCup(race) {
	const rows = standings(race);
	race.cup[race.track.index] = [...rows].sort((a, b) => a.id - b.id).map((row) => row.points);
	return rows.map((row) => ({ ...row, cup: race.cup.reduce((sum, points) => sum + points[row.id], 0) }));
}
