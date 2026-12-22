// Mulberry32: one seed, one race. Nothing in the simulation calls Math.random.

export function createRandom(seed) {
	let a = seed | 0;
	return function random() {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A stateless hash in 0..1, for scenery and sparks that must not disturb the race's own stream. */
export function hash(n) {
	let t = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
	t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
	return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
