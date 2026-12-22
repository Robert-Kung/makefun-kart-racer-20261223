// Every tuning number and roster entry of TERRACOTTA GP. Metres, seconds, radians.

export const STEP = 1 / 60;
export const LAPS = 3;
export const TAU = Math.PI * 2;

/** The six racers: a high-contrast chassis colour each, so a kart is known by colour alone. */
export const RACERS = [
	{ number: '01', driver: 'Marco', color: '#e63946', trim: '#fff4e0', skill: 1 },
	{ number: '02', driver: 'Elena', color: '#1d6fe8', trim: '#ffffff', skill: 0.985 },
	{ number: '03', driver: 'Luca', color: '#f4a900', trim: '#3a2410', skill: 0.975 },
	{ number: '04', driver: 'Sofia', color: '#16a34a', trim: '#f6ffe8', skill: 0.965 },
	{ number: '05', driver: 'Matteo', color: '#8b3dff', trim: '#ffe9a8', skill: 0.955 },
	{ number: '06', driver: 'Chiara', color: '#ff6b2b', trim: '#23344f', skill: 0.945 },
];
export const PLAYER = 0;

/** weights[i] is the chance weight of the item in place i + 1: strong items drift to the back. */
export const ITEMS = {
	espresso: { name: 'TURBO ESPRESSO', color: '#ff7a2f', weights: [10, 26, 30, 28, 24, 20] },
	sunflare: { name: 'HOMING SUNFLARE', color: '#ffb21a', weights: [0, 20, 24, 24, 22, 20] },
	olive_oil: { name: 'OLIVE OIL SLICK', color: '#a8a01c', weights: [58, 26, 16, 10, 4, 2] },
	boomerang: { name: 'BRASS BOOMERANG', color: '#d99a2b', weights: [32, 28, 22, 18, 14, 10] },
	slipstream: { name: 'STARLIGHT SLIPSTREAM', color: '#6fd3ff', weights: [0, 0, 8, 20, 36, 48] },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const ROULETTE_TIME = 0.9;

/** Hold a drift to climb the tiers; let go to fire the mini-turbo of the tier you reached. */
export const DRIFT_TIERS = [
	{ name: 'AMBER', at: 0.5, boost: 0.65, power: 1.2, color: '#ffc02e', core: '#fff6c4' },
	{ name: 'CRIMSON', at: 1.15, boost: 1.1, power: 1.26, color: '#ff4a1c', core: '#ffe0a0' },
	{ name: 'VIOLET', at: 1.9, boost: 1.65, power: 1.32, color: '#a63dff', core: '#f6e4ff' },
];

export const KART = {
	topSpeed: 40, accel: 21, brake: 38, drag: 7, yawRate: 1.25, driftYaw: 1.35, assist: 0.2,
	centring: 1.7, gripNormal: 19, gripDrift: 34, minDriftSpeed: 14, offroadCap: 0.5, width: 1.9, length: 2.5,
};

/** A hit costs one clean turn: 2π over `time`, then `grace` seconds in which nothing can hit you. */
export const SPIN = { time: 0.68, grace: 0.9, slowTo: 0.38 };

/** Drafting: `charge` seconds this close behind a rival lifts top speed, and lasts `linger` after pulling out to pass. */
export const DRAFT = { near: 2.6, far: 14, width: 1.6, minSpeed: 22, charge: 0.7, linger: 0.6, power: 1.12 };

export const ROAD = { half: 6.5, kerb: 1, wall: 10, segment: 4 };
export const POINTS = [10, 8, 6, 4, 2, 1];
export const COUNTDOWN = 3.4;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => {
	const t = clamp((v - a) / (b - a), 0, 1);
	return t * t * (3 - 2 * t);
};
export const ordinal = (place) => `${place}${['ST', 'ND', 'RD'][place - 1] ?? 'TH'}`;
export function formatTime(seconds) {
	const minutes = Math.floor(seconds / 60);
	return `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, '0')}`;
}
