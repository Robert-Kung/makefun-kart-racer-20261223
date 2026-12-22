// How a kart moves. Karts live in road space: `dist` along the circuit (laps included), `x` metres
// right of the centre line, `psi` heading against the road. Inside lines are truly shorter.
import { DRAFT, DRIFT_TIERS, KART, ROAD, SPIN, TAU, clamp } from './config.js';
import { SHORTCUT_GAIN, gap, sample, shortcutCentre, wrap } from './tracks.js';

export function createKart(id, racer, dist, x) {
	return {
		id, racer, dist, x, v: 0, psi: 0, steer: 0, lane: 'road',
		offroad: false, hop: 0, driftDir: 0, driftCharge: 0, driftTier: 0, boostTime: 0, boostSpan: 1, boostPower: 1,
		boostKind: '', spinTimer: 0, spinAngle: 0, spins: 0, invulnerable: 0, shield: 0, towedBy: -1, draftTime: 0,
		paceScale: 1, skids: [],
	};
}

export const isSpinning = (kart) => kart.spinTimer > 0;
export const isDrafting = (kart) => kart.draftTime >= DRAFT.charge;

/** The tow builds behind a rival; at full charge it pays out until lost and spent. */
export function stepDraft(kart, karts, track, dt, emit) {
	const leader = kart.v < DRAFT.minSpeed || kart.finished || isSpinning(kart) ? undefined : karts.find((other) => {
		if (other === kart || other.lane !== kart.lane || other.v < DRAFT.minSpeed) return false;
		const ahead = gap(track, other.dist, kart.dist);
		return ahead > DRAFT.near && ahead < DRAFT.far && Math.abs(other.x - kart.x) < DRAFT.width;
	});
	const before = isDrafting(kart);
	kart.towedBy = leader ? leader.id : -1;
	if (leader) kart.draftTime = Math.min(DRAFT.charge + DRAFT.linger, kart.draftTime + dt);
	else kart.draftTime = before ? kart.draftTime - dt : 0;
	if (!before && isDrafting(kart)) emit('draft', kart);
}

export function applyBoost(kart, seconds, power, kind) {
	if (seconds >= kart.boostTime) {
		kart.boostKind = kind;
		kart.boostSpan = seconds;
	}
	kart.boostTime = Math.max(kart.boostTime, seconds);
	kart.boostPower = Math.max(kart.boostPower, power);
}

/** Starts the one-turn spin. Refused (false) while spinning, in the grace after one, or shielded. */
export function startSpin(kart) {
	if (kart.spinTimer > 0 || kart.invulnerable > 0 || kart.shield > 0) return false;
	kart.spinTimer = SPIN.time;
	kart.spinAngle = 0;
	kart.boostTime = 0;
	kart.boostPower = 1;
	cancelDrift(kart);
	return true;
}

/** Turns the kart through exactly one revolution, then opens the grace window. */
function stepSpin(kart, dt) {
	kart.spinTimer = Math.max(0, kart.spinTimer - dt);
	if (kart.spinTimer < 1e-9) {
		kart.spinTimer = 0;
		kart.spinAngle = 0;
		kart.spins += 1;
		kart.invulnerable = SPIN.grace;
		return;
	}
	const t = 1 - kart.spinTimer / SPIN.time;
	kart.spinAngle = TAU * t * (2 - t);
}

function cancelDrift(kart) {
	kart.driftDir = 0;
	kart.driftCharge = 0;
	kart.driftTier = 0;
}

/** Hop in, charge through three tiers while held, fire on release. */
function stepDrift(kart, control, curve, dt, emit) {
	if (kart.driftDir === 0) {
		if (control.drift && Math.abs(control.steer) > 0.25 && kart.v > KART.minDriftSpeed && !kart.offroad) {
			kart.driftDir = Math.sign(control.steer);
			kart.hop = 0.24;
			emit('hop', kart);
		}
		return;
	}
	if (kart.v < KART.minDriftSpeed * 0.7) {
		cancelDrift(kart);
		return;
	}
	if (!control.drift) {
		const tier = DRIFT_TIERS[kart.driftTier - 1];
		if (tier) {
			applyBoost(kart, tier.boost, tier.power, 'drift');
			emit('miniturbo', kart, { tier: kart.driftTier });
		}
		cancelDrift(kart);
		return;
	}
	const lean = Math.max(0, control.steer * kart.driftDir);
	const corner = clamp(curve * kart.driftDir * 60, 0, 1);
	kart.driftCharge += dt * (0.4 + 0.35 * lean + 0.45 * corner);
	const tier = DRIFT_TIERS.filter((t) => kart.driftCharge >= t.at).length;
	if (tier > kart.driftTier) emit('tier', kart, { tier });
	kart.driftTier = tier;
}

function targetSpeed(kart, control, boosting) {
	if (!control.throttle && !boosting) return 0;
	let top = KART.topSpeed * kart.racer.skill * kart.paceScale;
	if (isDrafting(kart)) top *= DRAFT.power;
	if (boosting) return top * kart.boostPower * (kart.offroad ? 0.92 : 1);
	if (kart.offroad) top *= KART.offroadCap;
	else if (kart.lane === 'cut') top *= 0.88;
	return top * (1 - Math.abs(kart.steer) * (kart.driftDir ? 0.03 : 0.1));
}

function stepSpeed(kart, control, dt) {
	const boosting = kart.boostTime > 0;
	if (kart.spinTimer > 0) {
		kart.v += (KART.topSpeed * SPIN.slowTo - kart.v) * Math.min(1, 4.5 * dt);
		return;
	}
	if (control.brake && !boosting) {
		kart.v = Math.max(0, kart.v - KART.brake * dt);
		return;
	}
	const top = targetSpeed(kart, control, boosting);
	if (kart.v < top) {
		const push = KART.accel * (boosting ? 2.6 : 1) * (1.12 - kart.v / Math.max(top, 1));
		kart.v = Math.min(top, kart.v + push * dt);
	} else kart.v = Math.max(top, kart.v - (kart.offroad ? 30 : control.throttle ? 12 : KART.drag) * dt);
}

/** Heading and sideways motion: steering against the bend, plus the slide when grip runs out. */
function stepHeading(kart, control, curve, dt) {
	kart.steer += (control.steer - kart.steer) * Math.min(1, 11 * dt);
	const speedFactor = Math.min(1, kart.v / 12);
	let yaw = kart.steer * KART.yawRate * speedFactor;
	if (kart.driftDir) yaw = kart.driftDir * (0.55 + 0.6 * kart.steer * kart.driftDir) * KART.driftYaw;
	if (kart.spinTimer > 0) yaw = 0;
	const bend = kart.lane === 'cut' ? 0 : curve;
	const turn = kart.spinTimer > 0 ? 0 : bend * kart.v * (1 - KART.assist);
	kart.psi = clamp(kart.psi + (yaw - turn - kart.psi * KART.centring) * dt, -0.6, 0.6);
	const pull = Math.abs(bend) * kart.v * kart.v;
	const grip = kart.driftDir ? KART.gripDrift : KART.gripNormal;
	const slide = -Math.sign(bend) * Math.max(0, pull - grip) * 0.22;
	return Math.sin(kart.psi) * kart.v + slide;
}

function scrape(kart, limit, centre = 0) {
	const u = kart.x - centre;
	if (Math.abs(u) <= limit) return;
	kart.x = centre + Math.sign(u) * limit;
	if (kart.psi * u > 0) kart.psi *= 0.4;
	kart.v *= 0.992;
}

/** Moves along the road or the shortcut lane, choosing between them at the fork's stone nose. */
function stepPosition(kart, sideways, track, curve, dt, emit) {
	const before = wrap(track, kart.dist);
	const cut = track.shortcut;
	const centreBefore = shortcutCentre(track, before);
	const inside = Math.min(0.35, curve * kart.x);
	const along = Math.cos(kart.psi) * kart.v * dt;
	kart.dist += kart.lane === 'cut' ? along * SHORTCUT_GAIN : along / (1 - inside);
	kart.x += sideways * dt;
	const now = wrap(track, kart.dist);
	const centre = shortcutCentre(track, now);
	if (kart.lane === 'road' && before < cut.split && now >= cut.split && now < cut.merge && kart.x * cut.side > 4.4) {
		kart.lane = 'cut';
		emit('shortcut', kart);
	} else if (kart.lane === 'cut') {
		if (centre !== null && centreBefore !== null) kart.x += centre - centreBefore;
		if (now >= cut.merge || centre === null) kart.lane = 'road';
	}
	if (kart.lane === 'cut') {
		scrape(kart, cut.half - 0.8, centre);
		kart.offroad = false;
		return;
	}
	const beside = now >= cut.split && now < cut.merge;
	if (beside && kart.x * cut.side > ROAD.half + 0.9) {
		kart.x = cut.side * (ROAD.half + 0.9);
		kart.psi *= 0.6;
	}
	scrape(kart, ROAD.wall);
	const mouth = centre !== null && Math.abs(kart.x - centre) < cut.half;
	kart.offroad = Math.abs(kart.x) > ROAD.half + ROAD.kerb && !mouth;
}

function recordSkids(kart, tick) {
	const sliding = kart.driftDir !== 0 && kart.hop <= 0;
	if (sliding && tick % 2 === 0) kart.skids.push({ dist: kart.dist, x: kart.x, yaw: visualYaw(kart), joined: kart.sliding === true, tick });
	kart.sliding = sliding;
	while (kart.skids.length && (kart.skids.length > 110 || tick - kart.skids[0].tick > 420)) kart.skids.shift();
}

/** The angle the body shows: heading, plus the drift's swing, plus the spin. */
export function visualYaw(kart) {
	const swing = kart.driftDir ? kart.driftDir * (0.56 + 0.14 * kart.steer * kart.driftDir) : kart.steer * 0.1;
	return kart.psi * 0.7 + swing + kart.spinAngle;
}

export function stepKart(kart, control, track, dt, tick, emit) {
	const curve = sample(track, track.curve, kart.dist);
	kart.hop = Math.max(0, kart.hop - dt);
	kart.shield = Math.max(0, kart.shield - dt);
	kart.invulnerable = Math.max(0, kart.invulnerable - dt);
	kart.boostTime = Math.max(0, kart.boostTime - dt);
	if (kart.boostTime === 0) kart.boostPower = 1;
	if (kart.spinTimer > 0) stepSpin(kart, dt);
	else stepDrift(kart, control, curve, dt, emit);
	stepSpeed(kart, control, dt);
	const sideways = stepHeading(kart, control, curve, dt);
	stepPosition(kart, sideways, track, curve, dt, emit);
	recordSkids(kart, tick);
}
