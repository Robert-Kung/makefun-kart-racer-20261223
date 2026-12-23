// The rival drivers: each reads the road the player sees and returns the same controls.
import { KART, PLAYER, clamp } from './config.js';
import { gap, gateOpen, sample, shortcutCentre, wrap } from './tracks3d.js';

const CORNER = 0.0105;

export function createDriver(id, random) {
	return { bias: (id % 3) - 1 + (random() - 0.5) * 0.8, cutChance: 0.3 + random() * 0.3, takeCut: random() < 0.4, lap: 0, wait: 1, tier: 1 + Math.floor(random() * 3) };
}

/** The ramp is always there; the gear gate is worth taking only if its gap will be in line on arrival. */
const clearAhead = (race, kart, cut) => !cut.gate || gateOpen(race.time + gap(race.track, cut.gate - 15, kart.dist) / Math.max(kart.v * 1.1, 10));

function aimFor(race, kart, driver, look) {
	const track = race.track;
	const cut = track.shortcut;
	const s = wrap(track, kart.dist);
	if (kart.lane === 'cut') return shortcutCentre(track, kart.dist + look * 0.4) ?? kart.x;
	const ahead = kart.dist + look;
	let aim = sample(track, track.line, ahead) + driver.bias;
	if (!kart.item && kart.roulette <= 0) {
		const row = track.rows.find((r) => gap(track, r.s, kart.dist) > 0 && gap(track, r.s, kart.dist) < 38);
		if (row) aim = row.offsets.reduce((best, x) => (Math.abs(x - kart.x) < Math.abs(best - kart.x) ? x : best), 99);
	}
	const toFork = gap(track, cut.split, s);
	if (toFork > 0 && toFork < 62) aim = driver.takeCut && clearAhead(race, kart, cut) ? cut.side * 5.7 : Math.min(aim * cut.side, 2.6) * cut.side;
	for (const shot of race.shots) {
		const away = gap(track, shot.dist, kart.dist);
		if (shot.kind === 'inkblot' && away > 0 && away < 26 && Math.abs(shot.x - aim) < 2.3 && (kart.id + shot.owner) % 3 !== 0) aim = shot.x + (shot.x > 0 ? -2.9 : 2.9);
	}
	return clamp(aim, -5.8, 5.8);
}

function wantsItem(race, kart, driver, curve) {
	if (!kart.item || driver.wait > 0) return false;
	const near = (from, to) => race.karts.some((o) => o !== kart && gap(race.track, o.dist, kart.dist) > from && gap(race.track, o.dist, kart.dist) < to);
	if (kart.item === 'inkblot') return near(-24, -4);
	if (kart.item === 'thimble') return near(-14, 8);
	return kart.place > 1 && (kart.lane === 'cut' || Math.abs(curve) < 0.006);
}

export function driveKart(race, kart, driver, dt) {
	const track = race.track;
	const lap = Math.floor(kart.dist / track.length);
	if (lap !== driver.lap) {
		driver.lap = lap;
		driver.takeCut = race.random() < driver.cutChance;
		driver.tier = 1 + Math.floor(race.random() * 3);
	}
	driver.wait = kart.item ? driver.wait - dt : 0.7 + (kart.id % 4) * 0.5;
	const look = 9 + kart.v * 0.32;
	const curve = kart.lane === 'cut' ? 0 : sample(track, track.curve, kart.dist);
	const ahead = kart.lane === 'cut' ? 0 : sample(track, track.curve, kart.dist + look * 0.55);
	const wanted = clamp((aimFor(race, kart, driver, look) - kart.x) / look, -0.4, 0.4);
	const yaw = (wanted - kart.psi) * 5 + kart.psi * KART.centring + curve * kart.v * (1 - KART.assist);
	let drift = kart.driftDir !== 0;
	if (!drift) drift = Math.abs(ahead) > CORNER && yaw * ahead > 0 && kart.v > KART.minDriftSpeed + 6;
	else if (ahead * kart.driftDir < 0.005 || (kart.driftTier >= driver.tier && Math.abs(ahead) < CORNER)) drift = false;
	let steer = yaw / KART.yawRate;
	if (kart.driftDir) steer = kart.driftDir * ((yaw * kart.driftDir) / KART.driftYaw - 0.55) / 0.6;
	else if (drift) steer = Math.sign(ahead) * Math.max(0.3, Math.abs(steer));
	return { throttle: true, brake: false, steer: clamp(steer, -1, 1), drift, item: wantsItem(race, kart, driver, curve) };
}

/** Rivals ease off when far ahead of the player and dig in when far behind: races stay races. */
export function rivalPace(race, kart) {
	if (kart.id === PLAYER) return 1;
	const lead = kart.dist - race.karts[PLAYER].dist;
	return 1 - clamp((lead - 12) / 900, -0.035, 0.06);
}
