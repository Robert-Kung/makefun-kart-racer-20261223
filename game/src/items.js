// Items: the comeback table, the roulette, and everything thrown. A shot always warns its target first.
import { ITEMS, ITEM_IDS, ROULETTE_TIME } from './config.js';
import { applyBoost, isSpinning, startSpin } from './physics.js';
import { gap, sample, shortcutCentre } from './tracks3d.js';

const LOCK_TIME = 0.55;
const PLANE_SPEED = 66;
const BAND_TIME = 1.7;
const THIMBLE_TIME = 6;
const BOX_RESPAWN = 3;

export function rollItem(random, place) {
	const total = ITEM_IDS.reduce((sum, id) => sum + ITEMS[id].weights[place - 1], 0);
	let pick = random() * total;
	return ITEM_IDS.find((id) => (pick -= ITEMS[id].weights[place - 1]) < 0);
}

export const createBoxes = (track) => track.rows.flatMap(({ s, offsets }) => offsets.map((x) => ({ s, x, hidden: 0 })));

function collectBoxes(race, kart) {
	for (const box of race.boxes) {
		if (box.hidden > 0 || kart.lane === 'cut') continue;
		if (Math.abs(gap(race.track, box.s, kart.dist)) > 1.6 || Math.abs(box.x - kart.x) > 1.65) continue;
		box.hidden = BOX_RESPAWN;
		race.emit('box', kart);
		if (!kart.item && kart.roulette <= 0) kart.roulette = ROULETTE_TIME;
	}
}

function stepRoulette(race, kart, dt) {
	if (kart.roulette <= 0) return;
	kart.roulette -= dt;
	if (kart.roulette > 0) return;
	kart.roulette = 0;
	kart.item = rollItem(race.random, kart.place);
	race.emit('item', kart, { item: kart.item });
}

const spawn = (race, kart, kind, extra) => {
	race.shots.push({ kind, owner: kart.id, dist: kart.dist, x: kart.x, lane: kart.lane, age: 0, ...extra });
};

export function useItem(race, kart) {
	const id = kart.item;
	if (!id || isSpinning(kart)) return false;
	kart.item = null;
	kart.itemsUsed += 1;
	const target = race.karts.find((other) => other.place === kart.place - 1 && !other.finished);
	const aim = target ? target.id : -1;
	if (id === 'thimble') kart.shield = kart.thimble = THIMBLE_TIME;
	else spawn(race, kart, id, id === 'inkblot' ? { dist: kart.dist - 3.4 } : { target: aim });
	race.emit('use', kart, { item: id });
	if (id === 'slingshot') {
		applyBoost(kart, 2.2, 1.44, 2);
		race.emit('sling', kart);
	}
	return true;
}

/** One hit, one spin: a thimble eats it, and a spinning or just-recovered kart is left alone. */
export function hitKart(race, kart, kind) {
	if (kart.finished) return false;
	if (kart.shield > 0) {
		kart.shield = 0;
		kart.thimble = 0;
		kart.invulnerable = 0.5;
		race.emit('blocked', kart, { kind });
		return false;
	}
	if (!startSpin(kart)) return false;
	race.emit('hit', kart, { kind });
	return true;
}

/** Where a shot flies: the target's lane when it has forked off, else the racing line. */
function pathAt(race, shot, lane) {
	const cut = lane === 'cut' ? shortcutCentre(race.track, shot.dist) : null;
	return cut ?? sample(race.track, race.track.line, shot.dist);
}

function stepPlane(race, shot, dt) {
	const target = race.karts[shot.target];
	const owner = race.karts[shot.owner];
	if (shot.glance >= 0) {
		// Spent: it glances off the kart it clipped and flutters away.
		shot.glance += dt;
		shot.dist += 24 * dt;
		return shot.glance < 0.8;
	}
	if (shot.age < LOCK_TIME) {
		shot.dist = owner.dist + 1.2;
		shot.x = owner.x;
		shot.lane = owner.lane;
		if (target) target.incoming = true;
		return shot.age < 6;
	}
	shot.dist += PLANE_SPEED * dt;
	if (!target) {
		shot.x += (pathAt(race, shot, 'road') - shot.x) * Math.min(1, 3 * dt);
		return shot.age < 2.6;
	}
	const away = target.dist - shot.dist;
	const aim = away < 30 ? target.x : pathAt(race, shot, target.lane);
	shot.x += (aim - shot.x) * Math.min(1, 6 * dt);
	shot.lane = target.lane;
	target.incoming = true;
	if (away > 0.8) return shot.age < 9;
	hitKart(race, target, 'paperplane');
	shot.glance = 0;
	return true;
}

/** The band hauls its owner up to the kart ahead, then snaps and costs that kart some speed. */
function stepSlingshot(race, shot) {
	const owner = race.karts[shot.owner];
	const target = race.karts[shot.target];
	shot.dist = owner.dist;
	shot.x = owner.x;
	if (!target || isSpinning(owner)) return false;
	const away = target.dist - owner.dist;
	if (away > 2.4 && shot.age < BAND_TIME) return true;
	if (away < 30) target.v *= 0.78;
	race.emit('snap', target);
	return false;
}

function stepInk(race, shot) {
	for (const kart of race.karts) {
		if (kart.id === shot.owner && shot.age < 1.2) continue;
		if (Math.abs(gap(race.track, kart.dist, shot.dist)) > 1.7 || Math.abs(kart.x - shot.x) > 1.6) continue;
		if (kart.invulnerable > 0 || isSpinning(kart)) continue;
		hitKart(race, kart, 'inkblot');
		return false;
	}
	return shot.age < 24;
}

const STEPPERS = { slingshot: stepSlingshot, paperplane: stepPlane, inkblot: stepInk };

export function stepItems(race, dt) {
	for (const box of race.boxes) box.hidden = Math.max(0, box.hidden - dt);
	for (const kart of race.karts) {
		kart.incoming = false;
		kart.thimble = Math.min(kart.thimble, kart.shield);
		if (kart.finished) continue;
		collectBoxes(race, kart);
		stepRoulette(race, kart, dt);
	}
	race.shots = race.shots.filter((shot) => {
		shot.age += dt;
		return STEPPERS[shot.kind](race, shot, dt);
	});
}
