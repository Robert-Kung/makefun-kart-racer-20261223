// Every tuning number and roster entry of WINDUP GP. Metres (of kart world), seconds, radians.

export const STEP = 1 / 60;
export const LAPS = 3;
export const TAU = Math.PI * 2;

export const RACERS = [
	{ number: '01', driver: 'Marco', color: '#e03131', trim: '#fff1d6', skill: 1 },
	{ number: '02', driver: 'Elena', color: '#1c7ed6', trim: '#f4f8ff', skill: 0.985 },
	{ number: '03', driver: 'Luca', color: '#f59f00', trim: '#4a2b12', skill: 0.975 },
	{ number: '04', driver: 'Sofia', color: '#2f9e44', trim: '#fbf6dc', skill: 0.965 },
	{ number: '05', driver: 'Matteo', color: '#7950f2', trim: '#ffe9a8', skill: 0.955 },
	{ number: '06', driver: 'Chiara', color: '#f76707', trim: '#23344f', skill: 0.945 },
];
export const PLAYER = 0;

/** weights[i] is the chance weight of the item in place i + 1: strong items drift to the back. */
export const ITEMS = {
	slingshot: { name: 'RUBBER-BAND SLINGSHOT', color: '#ff8a2a', weights: [0, 8, 18, 28, 38, 46] },
	paperplane: { name: 'PAPER-PLANE SEEKER', color: '#4aa3e8', weights: [0, 26, 30, 28, 24, 20] },
	inkblot: { name: 'SPILLED INK BLOT', color: '#3c4fa8', weights: [60, 34, 22, 12, 6, 4] },
	thimble: { name: 'BRASS THIMBLE', color: '#d99a2b', weights: [40, 32, 30, 32, 32, 30] },
};
export const ITEM_IDS = Object.keys(ITEMS);
export const ROULETTE_TIME = 0.9;

/** Hold a drift to climb the tiers; let go to fire the mini-turbo of the tier you reached. */
export const DRIFT_TIERS = [
	{ name: 'AMBER', at: 0.5, boost: 0.65, power: 1.2, color: '#ffa400', core: '#fff2b0' },
	{ name: 'EMBER', at: 1.15, boost: 1.1, power: 1.26, color: '#ff5a0a', core: '#ffd9a0' },
	{ name: 'VIOLET', at: 1.9, boost: 1.65, power: 1.32, color: '#8a2be8', core: '#f1dcff' },
];

/** Overwound past this charge: no PERFECT WIND, less grip. */
export const OVERWIND = { at: 3.2, grip: 0.92 };

export const KART = {
	topSpeed: 40, accel: 21, brake: 38, drag: 7, yawRate: 1.25, driftYaw: 1.35, assist: 0.2,
	centring: 1.7, gripNormal: 19, gripDrift: 34, minDriftSpeed: 14, offroadCap: 0.5, width: 1.9, length: 2.5,
};

/** A hit costs one clean turn of `time` seconds, then `grace` seconds of safety. */
export const SPIN = { time: 0.68, grace: 0.9, slowTo: 0.38 };

/** `wall` stops a kart, slewed or not, short of the things that line the bends. */
export const ROAD = { half: 6.5, kerb: 1, wall: 8.7, segment: 2 };
/** Grand Prix points for each place. */
export const CUP_POINTS = [10, 8, 6, 4, 2, 1];
export const COUNTDOWN = 3.4;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
/** Catmull-Rom: the curve from q to r, with p and s its neighbours. */
export const spline = (p, q, r, s, t) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3);
export const smooth = (a, b, v) => {
	const t = clamp((v - a) / (b - a), 0, 1);
	return t * t * (3 - 2 * t);
};
export const ordinal = (place) => `${place}${['ST', 'ND', 'RD'][place - 1] ?? 'TH'}`;
export function formatTime(seconds) {
	const hundredths = Math.round(seconds * 100);
	return `${Math.floor(hundredths / 6000)}:${((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')}`;
}
