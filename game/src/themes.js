// What each circuit looks like: light, ground, what stands at the road's edge and what grows beside it.
import { ROAD } from './config.js';
import { hash } from './random.js';
import { wrap } from './tracks.js';

export const THEMES = {
	coast: {
		sky: ['#1f7fd6', '#63b4ec', '#d9f0f7'], sun: [0.3, 0.13, '#fffbe0', 0.042], haze: [214, 234, 240], sheen: [226, 238, 255], stone: [238, 214, 168], skyline: 'lighthouse',
		far: ['#8fb3c9', '#c98f6b', '#b8653c'], sea: ['#2f9fd0', '#1273b4', '#0c5a99'], cloud: '#ffffff',
		tufts: [[118, 136, 52], [140, 152, 60], [224, 74, 120], [96, 122, 48]],
		asphalt: [[94, 90, 99], [91, 87, 96]], shoulder: [[226, 186, 132], [218, 176, 122]],
		field: [[166, 170, 84], [154, 160, 76]], cliff: [[206, 112, 66], [178, 88, 50], [146, 68, 42]],
		lane: [[222, 190, 142], [208, 174, 126]], glow: '#ffdf8f',
	},
	viaduct: {
		sky: ['#3b8fd9', '#8fc9ea', '#fbeccb'], glint: '#5f7a3a', sun: [0.3, 0.12, '#fff6d0', 0.042], haze: [246, 230, 200], sheen: [255, 240, 212], stone: [246, 228, 190], skyline: 'aqueduct',
		far: ['#c9b7a0', '#d9a878', '#c58452'], sea: ['#b7b67a', '#94a062', '#6f8450'], cloud: '#fffaf0',
		tufts: [[150, 146, 78], [176, 164, 92], [232, 120, 60], [128, 134, 72]],
		asphalt: [[106, 98, 101], [103, 95, 98]], shoulder: [[238, 212, 164], [230, 202, 152]],
		field: [[214, 184, 124], [204, 173, 114]], cliff: [[240, 218, 174], [222, 188, 138], [198, 156, 108]],
		lane: [[208, 196, 176], [194, 181, 160]], glow: '#ffe6a0',
	},
	marina: {
		sky: ['#5a4a9c', '#f27a4e', '#ffd07a'], sun: [0.31, 0.2, '#fff0b0', 0.07], haze: [255, 196, 126], sheen: [255, 186, 110], stone: [226, 176, 124], skyline: 'lighthouse', lanterns: true,
		far: ['#9a7aa0', '#a8627a', '#7c4a68'], sea: ['#ffb866', '#c9707a', '#54508f'], cloud: '#ffc4a0',
		tufts: [[150, 112, 70], [176, 130, 78], [240, 120, 90], [130, 104, 72]],
		asphalt: [[92, 78, 100], [89, 75, 97]], shoulder: [[196, 138, 88], [180, 122, 76]],
		field: [[206, 158, 112], [194, 146, 102]], cliff: [[214, 168, 124], [176, 126, 94], [122, 84, 80]],
		lane: [[190, 130, 78], [170, 112, 66]], glow: '#ffc65a',
	},
};

const BRIDGES = { viaduct: [[320, 636], [1200, 1312]], marina: [[196, 420], [660, 1060], [1180, 1300]] };
const inBridge = (track, s) => (BRIDGES[track.id] ?? []).some(([a, b]) => s > a && s < b);

/** The road's surroundings on one side at s: a drop to the sea, a canyon wall, or open field. */
export function roadside(track, s, side) {
	const cut = track.shortcut;
	const beside = side === cut.side && s > cut.start - 8 && s < cut.end + 8;
	const x = beside ? cut.peak + 6 : ROAD.wall + 1.2;
	if (track.id === 'coast') return side < 0 ? { kind: 'drop', x, depth: 15 } : { kind: 'field' };
	if (track.id === 'viaduct') {
		// The canyon opens out at the line, where the crowd sits.
		if (s < 64 || s > track.length - 60) return { kind: 'field' };
		if (inBridge(track, s)) return { kind: 'drop', x, depth: 26 };
		return { kind: 'wall', x: x + 1, height: 6 + 5 * hash(Math.floor(s / 28) * 2 + side) };
	}
	if (beside) return { kind: 'drop', x: ROAD.wall + 0.4, depth: 3 };
	return side < 0 || inBridge(track, s) ? { kind: 'drop', x, depth: 3 } : { kind: 'field' };
}

/** cell: [atlas, column, row, metres wide]; near/far bound the distance from the road's centre. */
const PLANTS = {
	coast: [['coast', 0, 0, 5.5, 13, 34], ['coast', 1, 0, 15, 24, 44], ['coast', 2, 0, 8, 15, 36], ['coast', 0, 1, 7, 14, 24], ['coast', 0, 0, 6.5, 13, 20], ['coast', 1, 1, 11, 17, 34]],
	viaduct: [['viaduct', 0, 0, 5, 14, 18], ['coast', 0, 0, 5, 14, 18], ['viaduct', 1, 0, 7, 14, 18]],
	marina: [['marina', 0, 0, 13, 20, 34], ['marina', 1, 0, 7, 13, 18], ['marina', 2, 0, 13, 20, 36], ['marina', 0, 1, 6, 13, 20]],
};
const POSTS = { coast: ['coast', 3, 0, 2.6], viaduct: ['viaduct', 2, 0, 2.6], marina: ['marina', 3, 0, 3.2] };
const BELOW = { coast: ['coast', 3, 1, 9], marina: ['marina', 3, 1, 10], viaduct: ['coast', 1, 1, 16] };

/** Every prop on the circuit, sown once from a hash of its place so scenery never touches the race's dice. */
export function plantScenery(track) {
	const props = [];
	const cut = track.shortcut;
	const add = (cell, s, x, y = 0) => props.push({ s, x, y, atlas: cell[0], col: cell[1], row: cell[2], size: cell[3], flip: hash(s * 7 + 3) > 0.5 });
	for (let s = 6; s < track.length; s += 9) {
		for (const side of [-1, 1]) {
			const seed = s * 2 + side;
			const land = roadside(track, s, side);
			const beside = side === cut.side && s > cut.start - 20 && s < cut.end + 20;
			if (land.kind === 'field' || (land.kind === 'wall' && hash(seed) < 0.28)) {
				const list = PLANTS[track.id];
				const cell = list[Math.floor(hash(seed + 11) * list.length)];
				const x = cell[4] + hash(seed + 5) * (cell[5] - cell[4]) + (beside ? cut.peak - 6 : 0);
				if (land.kind === 'field' || beside === false) add(cell, s, side * Math.min(x, land.kind === 'wall' ? land.x - 1.6 : x));
			}
			const below = BELOW[track.id];
			if (land.kind === 'drop' && below && !beside && hash(seed + 17) < 0.36) add(below, s, side * (24 + hash(seed) * 60), -land.depth);
			if (s % 36 < 9 && !beside) add(POSTS[track.id], s, side * (ROAD.wall + 0.5));
		}
	}
	for (const s of [14, 36, track.length - 24, track.length - 46]) if (roadside(track, wrap(track, s), 1).kind === 'field') add(['coast', 2, 1, 17], s, 20);
	// The island between road and shortcut: low planting that shows where the fork splits.
	for (let s = cut.split + 14; s < cut.merge - 10; s += 8) add(track.id === 'viaduct' ? ['viaduct', 3, 0, 3.6] : track.id === 'marina' ? ['marina', 2, 1, 3] : ['coast', 0, 1, 4.6], s, cut.side * 9.9, 0);
	return props.sort((a, b) => a.s - b.s);
}
