// The race itself: countdown, racing, finished. stepRace is the only thing that changes a race, it
// uses no clock and no global randomness, so one seed and one input list always give one result.
import { COUNTDOWN, DRIFT_TIERS, KART, LAPS, PLAYER, POINTS, RACERS } from './config.js';
import { createRandom } from './random.js';
import { applyBoost, createKart, stepDraft, stepKart } from './physics.js';
import { createBoxes, stepItems, useItem } from './items.js';
import { createDriver, driveKart, rivalPace } from './ai.js';
import { buildTrack, gap, shortcutCentre } from './tracks.js';

const IDLE = { throttle: false, brake: false, steer: 0, drift: false, item: false };

/** The painted grid: three rows of two. The player starts last, with five karts to pass. */
export function gridSlot(slot) {
	return { dist: -5 - Math.floor(slot / 2) * 5.6 - (slot % 2) * 1.6, x: slot % 2 === 0 ? -2.9 : 2.9 };
}

export function createRace({ circuit = 0, seed = 1, laps = LAPS, autopilot = false } = {}) {
	const track = buildTrack(circuit);
	const random = createRandom(seed);
	const race = {
		track, random, laps, autopilot, seed, phase: 'countdown', countdown: COUNTDOWN,
		time: 0, tick: 0, events: [], shots: [], boxes: createBoxes(track), callout: null, order: [],
	};
	race.emit = (type, kart, extra) => race.events.push({ type, id: kart ? kart.id : -1, ...extra });
	race.karts = RACERS.map((racer, id) => {
		const slot = gridSlot(id === PLAYER ? 5 : id - 1);
		return Object.assign(createKart(id, racer, slot.dist, slot.x), {
			place: id === PLAYER ? 6 : id, lap: 1, lapStart: 0, splits: [], item: null, roulette: 0, incoming: null, hitBy: '',
			hitOwner: -1, finished: false, finishTime: 0, itemsUsed: 0, turbos: 0, cuts: 0, drafts: 0, launch: 0,
		});
	});
	race.drivers = race.karts.map((kart) => createDriver(kart.id, random));
	return race;
}

function updatePlaces(race) {
	race.order = [...race.karts].sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : a.finished ? -1 : b.finished ? 1 : b.dist - a.dist || a.id - b.id));
	race.order.forEach((kart, i) => {
		kart.place = i + 1;
	});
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

/** Side-by-side karts lean on each other; nobody spins from a bump. */
function bumpKarts(race) {
	for (let i = 0; i < race.karts.length; i++) {
		for (let j = i + 1; j < race.karts.length; j++) {
			const a = race.karts[i];
			const b = race.karts[j];
			if (a.lane !== b.lane || a.finished || b.finished) continue;
			const along = gap(race.track, a.dist, b.dist);
			const across = a.x - b.x;
			if (Math.abs(along) > KART.length || Math.abs(across) > KART.width) continue;
			const push = (KART.width - Math.abs(across)) * 0.12 * (across >= 0 ? 1 : -1);
			a.x += push;
			b.x -= push;
			const rear = along < 0 ? a : b;
			const front = along < 0 ? b : a;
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
		if (along < 0 || along > pad.length || Math.abs(x - pad.x) > pad.half + 0.7) continue;
		if (kart.boostTime < 0.5) race.emit('pad', kart);
		applyBoost(kart, 0.7, 1.24, 'pad');
	}
}

/** After the flag: roll toward the gantry, straighten up and park in finishing order. */
function parkControl(race, kart, dt) {
	const spot = race.laps * race.track.length + (kart.place === 1 ? 2.4 : 3 + kart.place * 2.8);
	const x = kart.place === 1 ? 0 : kart.place % 2 ? 4.3 : -4.3;
	const left = spot - kart.dist;
	kart.boostTime = 0;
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
		applyBoost(player, 0.9, 1.25, 'launch');
		race.emit('launch', player);
	}
}

function callPlayerMoments(race) {
	const say = (text, color, seconds = 1.1) => {
		race.callout = { text, color, left: seconds, span: seconds };
	};
	for (const event of race.events) {
		const kart = race.karts[event.id];
		if (event.type === 'miniturbo') kart.turbos += 1;
		if (event.type === 'shortcut') kart.cuts += 1;
		if (event.type === 'draft') kart.drafts += 1;
		if (event.type === 'go') say('GO!', '#ffd23f', 1.2);
		if (event.id !== PLAYER) continue;
		if (event.type === 'miniturbo') say(`${DRIFT_TIERS[event.tier - 1].name} TURBO!`, DRIFT_TIERS[event.tier - 1].color);
		if (event.type === 'shortcut') say('SHORTCUT!', '#9be564');
		if (event.type === 'draft') say('SLIPSTREAM!', '#dff6ff');
		if (event.type === 'hit') say('SPIN!', '#ff5a45', 0.8);
		if (event.type === 'blocked') say('SHIELD BLOCKED IT!', '#8fe3ff');
		if (event.type === 'lap') say(event.lap === race.laps ? 'FINAL LAP!' : `LAP ${event.lap}`, '#fff4e0', 1.4);
	}
}

/** Advances the race one fixed step. `input` is the player's controls; an autopilot race ignores it. */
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
		stepDraft(kart, race.karts, race.track, dt, race.emit);
		stepKart(kart, control, race.track, dt, race.tick, race.emit);
		if (control.item) useItem(race, kart);
		if (!kart.finished) stepPads(race, kart);
		updateLap(race, kart, before);
	}
	bumpKarts(race);
	stepItems(race, dt);
	updatePlaces(race);
	callPlayerMoments(race);
	if (race.karts[PLAYER].finished) race.phase = 'finished';
	return race;
}

/** The results table. Karts still on the road get the time their average pace projects. */
export function standings(race) {
	const total = race.laps * race.track.length;
	return race.order.map((kart, i) => ({
		id: kart.id,
		place: i + 1,
		racer: kart.racer,
		time: kart.finished ? kart.finishTime : race.time + (total - kart.dist) / Math.max(20, kart.dist / Math.max(race.time, 1)),
		projected: !kart.finished,
		points: POINTS[i],
	}));
}

/** Adds a finished race to the running cup totals, indexed by racer. */
export function awardPoints(cup, race) {
	for (const row of standings(race)) cup[row.id] += row.points;
	return cup;
}
