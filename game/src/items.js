// Items: the comeback table, the roulette, everything thrown or dropped, and its warning. A shot is
// always visible to its target (`incoming`) before it can land.
import { ITEMS, ITEM_IDS, KART, ROULETTE_TIME, clamp } from './config.js';
import { applyBoost, isSpinning, startSpin } from './physics.js';
import { gap, sample, shortcutCentre } from './tracks.js';

const LOCK_TIME = 0.55;
const FLARE_SPEED = 66;
const BOOMERANG_OUT = 1.05;
const BOX_RESPAWN = 3;

/** Draws an item for a place from 1 to 6: the further back, the stronger the draw. */
export function rollItem(random, place) {
	const total = ITEM_IDS.reduce((sum, id) => sum + ITEMS[id].weights[place - 1], 0);
	let pick = random() * total;
	for (const id of ITEM_IDS) {
		pick -= ITEMS[id].weights[place - 1];
		if (pick < 0) return id;
	}
	return ITEM_IDS[0];
}

export function createBoxes(track) {
	return track.rows.flatMap((row) => row.offsets.map((x) => ({ s: row.s, x, hidden: 0 })));
}

function collectBoxes(race, kart) {
	for (const box of race.boxes) {
		if (box.hidden > 0 || kart.lane === 'cut') continue;
		if (Math.abs(gap(race.track, box.s, kart.dist)) > 1.6 || Math.abs(box.x - kart.x) > 1.65) continue;
		box.hidden = BOX_RESPAWN;
		race.emit('box', kart, { s: box.s, x: box.x });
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
	race.shots.push({ kind, owner: kart.id, dist: kart.dist, x: kart.x, lane: kart.lane, age: 0, struck: [], ...extra });
};

/** Fires the held item. Returns false when there is none to fire. */
export function useItem(race, kart) {
	const id = kart.item;
	if (!id || isSpinning(kart)) return false;
	kart.item = null;
	kart.itemsUsed += 1;
	if (id === 'espresso') applyBoost(kart, 1.5, 1.36, 'espresso');
	else if (id === 'slipstream') {
		applyBoost(kart, 2.8, 1.42, 'slipstream');
		kart.shield = 3.2;
	} else if (id === 'olive_oil') spawn(race, kart, 'slick', { dist: kart.dist - 3.4 });
	else if (id === 'boomerang') spawn(race, kart, 'boomerang', { side: kart.x > 0 ? -1 : 1, returning: false });
	else {
		const target = race.karts.find((other) => other.place === kart.place - 1 && !other.finished);
		spawn(race, kart, 'sunflare', { target: target ? target.id : -1 });
	}
	race.emit('use', kart, { item: id });
	return true;
}

/** One hit, one spin: the shield eats it, and a spinning or just-recovered kart is left alone. */
export function hitKart(race, kart, kind, owner) {
	if (kart.shield > 0) {
		kart.shield = 0;
		kart.invulnerable = 0.5;
		race.emit('blocked', kart, { kind });
		return false;
	}
	if (!startSpin(kart)) return false;
	kart.hitBy = kind;
	kart.hitOwner = owner;
	race.emit('hit', kart, { kind, owner });
	return true;
}

/** Where a shot flies: the target's lane when it has forked off, else the racing line. */
function pathAt(race, shot, lane) {
	const cut = lane === 'cut' ? shortcutCentre(race.track, shot.dist) : null;
	return cut ?? sample(race.track, race.track.line, shot.dist);
}

function stepSunflare(race, shot, dt) {
	const target = race.karts[shot.target];
	const owner = race.karts[shot.owner];
	if (shot.age < LOCK_TIME) {
		shot.dist = owner.dist + 1.2;
		shot.x = owner.x;
		shot.lane = owner.lane;
		if (target) target.incoming = { kind: 'sunflare', eta: 9 };
		return shot.age < 6;
	}
	shot.dist += FLARE_SPEED * dt;
	if (!target) {
		shot.x += (pathAt(race, shot, 'road') - shot.x) * Math.min(1, 3 * dt);
		return shot.age < 2.6;
	}
	const away = gap(race.track, target.dist, shot.dist);
	const aim = away < 30 ? target.x : pathAt(race, shot, target.lane);
	shot.x += (aim - shot.x) * Math.min(1, 6 * dt);
	shot.lane = target.lane;
	target.incoming = { kind: 'sunflare', eta: Math.max(0, away / Math.max(8, FLARE_SPEED - target.v)) };
	if (away > 0.8) return shot.age < 9;
	hitKart(race, target, 'sunflare', shot.owner);
	return false;
}

function stepBoomerang(race, shot, dt) {
	const owner = race.karts[shot.owner];
	if (!shot.returning) {
		shot.dist += (KART.topSpeed + 26) * dt;
		const sweep = Math.sin((shot.age / BOOMERANG_OUT) * Math.PI) * 3.4 * shot.side;
		shot.x += (clamp(pathAt(race, shot, shot.lane) + sweep, -6, 6) - shot.x) * Math.min(1, 5 * dt);
		if (shot.lane === 'cut' && shortcutCentre(race.track, shot.dist) === null) shot.lane = 'road';
		shot.returning = shot.age >= BOOMERANG_OUT;
	} else {
		const away = gap(race.track, shot.dist, owner.dist);
		if (away < 1.5 || shot.age > 7) return false;
		shot.dist += (owner.v - 20) * dt;
		const sweep = Math.sin(shot.age * 2.6) * 4 * -shot.side;
		shot.x += ((away < 9 ? owner.x : sweep) - shot.x) * Math.min(1, 4 * dt);
	}
	for (const kart of race.karts) {
		if (kart === owner || shot.struck.includes(kart.id)) continue;
		const away = gap(race.track, kart.dist, shot.dist);
		if (Math.abs(away) < 22 && !kart.incoming && kart.lane === shot.lane) kart.incoming = { kind: 'boomerang', eta: Math.abs(away) / 26 };
		if (Math.abs(away) < 1.9 && Math.abs(kart.x - shot.x) < 1.8) {
			shot.struck.push(kart.id);
			hitKart(race, kart, 'boomerang', shot.owner);
		}
	}
	return true;
}

function stepSlick(race, shot) {
	for (const kart of race.karts) {
		if (kart.id === shot.owner && shot.age < 1.2) continue;
		if (Math.abs(gap(race.track, kart.dist, shot.dist)) > 1.7 || Math.abs(kart.x - shot.x) > 1.6) continue;
		if (kart.invulnerable > 0 || isSpinning(kart)) continue;
		hitKart(race, kart, 'slick', shot.owner);
		return false;
	}
	return shot.age < 24;
}

const STEPPERS = { sunflare: stepSunflare, boomerang: stepBoomerang, slick: stepSlick };

export function stepItems(race, dt) {
	for (const box of race.boxes) box.hidden = Math.max(0, box.hidden - dt);
	for (const kart of race.karts) {
		kart.incoming = null;
		if (kart.finished) continue;
		collectBoxes(race, kart);
		stepRoulette(race, kart, dt);
	}
	race.shots = race.shots.filter((shot) => {
		shot.age += dt;
		return STEPPERS[shot.kind](race, shot, dt);
	});
}
