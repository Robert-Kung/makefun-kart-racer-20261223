// How a kart moves, in road space: `dist` along the circuit, `x` metres right of centre, `psi` heading against the road.
import { DRIFT_TIERS, KART, OVERWIND, ROAD, SPIN, TAU, clamp } from './config.js';
import { SHORTCUT_GAIN, sample, shortcutCentre, wrap } from './three-giant-workbenches.js';

export const createKart = (id, racer, dist, x) => ({
	id, racer, dist, x, v: 0, psi: 0, steer: 0, lane: 'road', offroad: false, hop: 0,
	driftDir: 0, driftCharge: 0, driftTier: 0, boostTime: 0, boostSpan: 1, boostPower: 1, boostTier: 1,
	spinTimer: 0, spinAngle: 0, keyFrom: 0, invulnerable: 0, shield: 0, thimble: 0,
	skids: [], keyAngle: ((id * 0.61) % 1) * 0.9 - 0.45, keySpin: 0,
});

export const isSpinning = (kart) => kart.spinTimer > 0;

/** `tier` only picks the colour the key glows. */
export function applyBoost(kart, seconds, power, tier = 1) {
	if (seconds >= kart.boostTime) Object.assign(kart, { boostSpan: seconds, boostTime: seconds, boostTier: tier });
	kart.boostPower = Math.max(kart.boostPower, power);
}

const cancelDrift = (kart) => Object.assign(kart, { driftDir: 0, driftCharge: 0, driftTier: 0 });

export function startSpin(kart) {
	if (kart.spinTimer > 0 || kart.invulnerable > 0 || kart.shield > 0) return false;
	Object.assign(kart, { spinTimer: SPIN.time, spinAngle: 0, boostTime: 0, boostPower: 1, keyFrom: kart.keyAngle, keySpin: 0 });
	cancelDrift(kart);
	return true;
}

/** One full turn, while the key runs back exactly two. */
function stepSpin(kart, dt) {
	kart.spinTimer = Math.max(0, kart.spinTimer - dt);
	if (kart.spinTimer < 1e-9) {
		Object.assign(kart, { spinTimer: 0, spinAngle: 0, invulnerable: SPIN.grace, keyAngle: kart.keyFrom - 2 * TAU });
		return;
	}
	const t = 1 - kart.spinTimer / SPIN.time;
	kart.spinAngle = TAU * t * (2 - t);
	kart.keyAngle = kart.keyFrom - 2 * kart.spinAngle;
}

/** Hop in, wind the key through three tiers while held, let it fly on release. */
function stepDrift(kart, control, curve, dt, emit) {
	if (kart.driftDir === 0) {
		if (!control.drift || Math.abs(control.steer) <= 0.25 || kart.v <= KART.minDriftSpeed || kart.offroad) return;
		kart.driftDir = Math.sign(control.steer);
		kart.hop = 0.24;
		emit('hop', kart);
	} else if (kart.v < KART.minDriftSpeed * 0.7) cancelDrift(kart);
	else if (!control.drift) {
		const tier = DRIFT_TIERS[kart.driftTier - 1];
		if (tier) {
			applyBoost(kart, tier.boost, tier.power, kart.driftTier);
			emit('miniturbo', kart, { tier: kart.driftTier, perfect: kart.driftTier === 3 && kart.driftCharge <= OVERWIND.at });
		}
		cancelDrift(kart);
	} else {
		const lean = Math.max(0, control.steer * kart.driftDir);
		kart.driftCharge += dt * (0.4 + 0.35 * lean + 0.45 * clamp(curve * kart.driftDir * 60, 0, 1));
		const tier = DRIFT_TIERS.filter((t) => kart.driftCharge >= t.at).length;
		if (tier > kart.driftTier) emit('tier', kart, { tier });
		kart.driftTier = tier;
	}
}

function targetSpeed(kart, control, boosting) {
	if (!control.throttle && !boosting) return 0;
	const top = KART.topSpeed * kart.racer.skill * kart.paceScale;
	if (boosting) return top * kart.boostPower * (kart.offroad ? 0.92 : 1);
	const surface = kart.offroad ? KART.offroadCap : kart.lane === 'cut' ? 0.88 : 1;
	return top * surface * (1 - Math.abs(kart.steer) * (kart.driftDir ? 0.03 : 0.1));
}

function stepSpeed(kart, control, dt) {
	const boosting = kart.boostTime > 0;
	if (kart.spinTimer > 0) kart.v += (KART.topSpeed * SPIN.slowTo - kart.v) * Math.min(1, 4.5 * dt);
	else if (control.brake && !boosting) kart.v = Math.max(0, kart.v - KART.brake * dt);
	else {
		const top = targetSpeed(kart, control, boosting);
		if (kart.v < top) kart.v = Math.min(top, kart.v + KART.accel * (boosting ? 2.6 : 1) * (1.12 - kart.v / Math.max(top, 1)) * dt);
		else kart.v = Math.max(top, kart.v - (kart.offroad ? 30 : control.throttle ? 12 : KART.drag) * dt);
	}
}

function stepHeading(kart, control, curve, dt) {
	const spinning = isSpinning(kart);
	kart.steer += (control.steer - kart.steer) * Math.min(1, 11 * dt);
	let yaw = kart.steer * KART.yawRate * Math.min(1, kart.v / 12);
	if (kart.driftDir) yaw = kart.driftDir * (0.55 + 0.6 * kart.steer * kart.driftDir) * KART.driftYaw;
	const bend = kart.lane === 'cut' ? 0 : curve;
	const turn = spinning ? 0 : yaw - bend * kart.v * (1 - KART.assist);
	kart.psi = clamp(kart.psi + (turn - kart.psi * KART.centring) * dt, -0.6, 0.6);
	const grip = kart.driftDir ? KART.gripDrift * (kart.driftCharge > OVERWIND.at ? OVERWIND.grip : 1) : KART.gripNormal;
	const slide = Math.max(0, Math.abs(bend) * kart.v * kart.v - grip) * 0.22;
	return Math.sin(kart.psi) * kart.v - Math.sign(bend) * slide;
}

/** Holds the kart within `limit` of `centre`, easing it back at `ease` metres a step and turning its nose gently away. */
function scrape(kart, limit, centre = 0, ease = Infinity) {
	const u = kart.x - centre;
	if (Math.abs(u) <= limit) return;
	kart.x -= Math.sign(u) * Math.min(Math.abs(u) - limit, ease);
	if (kart.psi * u > 0) kart.psi *= -0.3;
	kart.v *= 0.992;
}

/** Moves along the road or the shortcut lane, choosing between them at the fork's nose. */
function stepPosition(kart, sideways, track, curve, dt, emit) {
	const cut = track.shortcut;
	const before = wrap(track, kart.dist);
	const centreBefore = shortcutCentre(track, before);
	const along = Math.cos(kart.psi) * kart.v * dt;
	kart.dist += kart.lane === 'cut' ? along * SHORTCUT_GAIN : along / (1 - Math.min(0.35, curve * kart.x));
	kart.x += sideways * dt;
	const now = wrap(track, kart.dist);
	const centre = shortcutCentre(track, now);
	if (kart.lane === 'cut') {
		if (centre !== null && centreBefore !== null) kart.x += centre - centreBefore;
		if (now >= cut.merge || centre === null) kart.lane = 'road';
	} else if (before < cut.split && now >= cut.split && now < cut.merge && kart.x * cut.side > 4.4) {
		kart.lane = 'cut';
		emit('shortcut', kart);
	}
	if (kart.lane === 'cut') {
		scrape(kart, cut.half - 1.3, centre, 14 * dt);
		kart.offroad = false;
		return;
	}
	// Beside the shortcut the road ends at its raised rim, so tyres stay clear of that too.
	const beside = now >= cut.split && now < cut.merge && kart.x > 0;
	scrape(kart, beside ? clamp(centre - cut.half - 1.2, 4.4, ROAD.half + 0.2) : ROAD.wall, 0, 14 * dt);
	const mouth = centre !== null && Math.abs(kart.x - centre) < cut.half;
	kart.offroad = Math.abs(kart.x) > ROAD.half + ROAD.kerb && !mouth;
}

/** The wind-up key: clicks round as a drift winds it, whirls back while a boost unwinds it, ticks at rest. */
function stepKey(kart, dt) {
	if (isSpinning(kart)) return;
	const wanted = kart.boostTime > 0 ? -26 : kart.driftDir ? 2.6 + kart.driftTier * 1.1 : kart.v > 1 ? -0.7 : 0;
	kart.keySpin += (wanted - kart.keySpin) * Math.min(1, (kart.boostTime > 0 ? 14 : 6) * dt);
	kart.keyAngle += kart.keySpin * dt;
}

function recordSkids(kart, tick) {
	const sliding = kart.driftDir !== 0 && kart.hop <= 0;
	if (sliding && tick % 2 === 0) kart.skids.push({ dist: kart.dist, x: kart.x, yaw: visualYaw(kart), joined: kart.sliding, tick });
	kart.sliding = sliding;
	while (kart.skids.length > 110 || tick - kart.skids[0]?.tick > 420) kart.skids.shift();
}

export function visualYaw(kart) {
	const swing = kart.driftDir ? kart.driftDir * (0.56 + 0.14 * kart.steer * kart.driftDir) : kart.steer * 0.1;
	return kart.psi * 0.7 + swing + kart.spinAngle;
}

export function stepKart(kart, control, track, dt, tick, emit) {
	const curve = sample(track, track.curve, kart.dist);
	for (const timer of ['hop', 'shield', 'invulnerable', 'boostTime']) kart[timer] = Math.max(0, kart[timer] - dt);
	if (kart.boostTime === 0) kart.boostPower = 1;
	if (kart.spinTimer > 0) stepSpin(kart, dt);
	else stepDrift(kart, control, curve, dt, emit);
	stepSpeed(kart, control, dt);
	stepPosition(kart, stepHeading(kart, control, curve, dt), track, curve, dt, emit);
	stepKey(kart, dt);
	recordSkids(kart, tick);
}
