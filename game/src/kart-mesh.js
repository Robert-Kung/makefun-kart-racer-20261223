// The kart as a small solid model: lofted bodywork, drums and boxes, flat-shaded and depth-sorted, so
// it can be seen from any angle: square on the grid, sideways in a drift, all the way round in a spin.
import { hex, label, mix, pen, poly, range, rgb } from './paint.js';

const LIGHT = [-0.42, 0.78, -0.46];
const RING = 8;
const SIDES = 14;

/** The quads that skin a run of rings, then the first and last ring as caps. */
function skin(rings, sides) {
	const quads = range((rings - 1) * sides, (i) => {
		const next = i - (i % sides) + ((i + 1) % sides);
		return [i, next, next + sides, i + sides];
	});
	return [...quads, range(sides, (k) => k), range(sides, (k) => (rings - 1) * sides + k)];
}

/** A box centred on (x, y, z); `front` and `top` taper its far end and its roof. */
function box(x, y, z, w, h, d, color, { front = 1, top = 1, tag = '' } = {}) {
	const verts = [];
	for (const [sy, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
		for (const sx of [-1, 1]) verts.push([x + (sx * w * (sz > 0 ? front : 1) * (sy > 0 ? top : 1)) / 2, y + (sy * h * (sz > 0 ? 0.5 + front / 2 : 1)) / 2, z + (sz * d * (sy > 0 ? 0.5 + top / 2 : 1)) / 2]);
	}
	const faces = [[0, 2, 3, 1], [2, 4, 5, 3], [4, 6, 7, 5], [6, 0, 1, 7], [0, 6, 4, 2], [1, 3, 5, 7]];
	return { verts, faces, center: [x, y, z], color: hex(color), tints: {}, tag };
}

/**
 * Rounded bodywork: eight-sided rings joined along z (or y, for a torso). A section is [position along
 * the axis, centre x, centre of the other axis, half width, half height]. `stripe` paints the faces
 * listed in `on`: 0 is the right shoulder, 1 the top, 2 the left shoulder, 5 the underside or back.
 */
function loft(sections, color, { axis = 'z', stripe = null, on = [1], mouth = null } = {}) {
	const verts = sections.flatMap(([along, cx, cy, w, h]) => range(RING, (k) => {
		const a = ((k + 0.5) / RING) * Math.PI * 2;
		const [across, up] = [cx + Math.cos(a) * w * 1.08, cy + Math.sin(a) * h * 1.08];
		return axis === 'z' ? [across, up, along] : [across, along, up];
	}));
	const faces = skin(sections.length, RING);
	const tints = {};
	faces.slice(0, -2).forEach((_, i) => stripe && on.includes(i % RING) && (tints[i] = hex(stripe)));
	if (mouth) tints[faces.length - 2] = hex(mouth);
	return { verts, faces, center: middle(verts), color: hex(color), tints, smooth: true, tag: '' };
}

/** A racing slick: round shoulders, a tread that shows it turning, a bright hub on each face. */
function wheel(x, y, z, r, w, hub) {
	const rings = [[-0.5, 0.86], [-0.33, 1], [0.33, 1], [0.5, 0.86]];
	const verts = rings.flatMap(([across, size]) => range(SIDES, (k) => {
		const a = (k / SIDES) * Math.PI * 2;
		return [x + across * w, y + Math.sin(a) * r * size, z + Math.cos(a) * r * size];
	}));
	const faces = skin(rings.length, SIDES);
	const tints = Object.fromEntries(range(SIDES / 2, (k) => [SIDES + k * 2 + 1, [66, 60, 76]]));
	return { verts, faces, center: [x, y, z], color: [32, 28, 40], tints, smooth: true, hub: hex(hub), tag: 'wheel' };
}

const pair = (make) => [make(-1), make(1)];

export function buildKartMesh(racer) {
	const { color, trim } = racer;
	const dark = '#2c2a36';
	return [
		box(0, 0.25, 0.05, 1.24, 0.12, 2.3, dark),
		loft([[0.3, 0, 0.5, 0.44, 0.26], [0.85, 0, 0.47, 0.36, 0.22], [1.35, 0, 0.38, 0.23, 0.15], [1.74, 0, 0.3, 0.09, 0.07]], color, { stripe: trim }),
		box(0, 0.19, 1.56, 1.56, 0.07, 0.36, trim, { front: 0.82 }),
		...pair((s) => box(s * 0.76, 0.27, 1.5, 0.07, 0.22, 0.4, color)),
		...pair((s) => loft([[-0.32, s * 0.7, 0.45, 0.17, 0.15], [-0.08, s * 0.72, 0.48, 0.27, 0.23], [0.3, s * 0.71, 0.45, 0.25, 0.2], [0.66, s * 0.64, 0.36, 0.12, 0.1]], color, { stripe: trim, on: [s > 0 ? 0 : 2] })),
		loft([[-1.44, 0, 0.5, 0.32, 0.14], [-1.12, 0, 0.57, 0.44, 0.24], [-0.66, 0, 0.64, 0.42, 0.32], [-0.42, 0, 0.66, 0.34, 0.3]], color, { stripe: trim }),
		loft([[-1.58, 0, 0.3, 0.5, 0.07], [-1.5, 0, 0.32, 0.66, 0.11], [-1.38, 0, 0.32, 0.6, 0.1]], color),
		...pair((s) => box(s * 0.5, 0.49, -1.45, 0.2, 0.1, 0.06, '#ff7a5c')),
		...pair((s) => loft([[-1.7, s * 0.28, 0.6, 0.11, 0.11], [-1.2, s * 0.28, 0.58, 0.085, 0.085]], '#dfe4ec', { mouth: '#33222c' })),
		box(0, 0.99, -1.16, 0.96, 0.46, 0.05, color, { tag: 'plate' }),
		box(0, 0.84, -0.5, 0.66, 0.68, 0.13, dark, { top: 0.86 }),
		loft([[0.55, 0, -0.18, 0.26, 0.18], [0.9, 0, -0.2, 0.34, 0.2], [1.1, 0, -0.2, 0.4, 0.19], [1.26, 0, -0.2, 0.17, 0.13]], trim, { axis: 'y', stripe: color, on: [5] }),
		{ center: [0, 0.98, 0.5], tag: 'wheel-rim' },
		{ center: [0, 1, 0.2], tag: 'arms' },
		{ center: [0, 1.2, -0.66], tag: 'hoop' },
		{ center: [0, 1.58, -0.2], tag: 'helmet' },
		{ center: [0, 1.3, -1.3], tag: 'scarf' },
		...pair((s) => loft([[-1.26, s * 0.95, 0.83, 0.2, 0.035], [-1, s * 0.95, 0.97, 0.26, 0.05], [-0.58, s * 0.95, 0.98, 0.26, 0.05], [-0.3, s * 0.93, 0.84, 0.2, 0.035]], color, { stripe: trim })),
		...pair((s) => wheel(s * 0.95, 0.44, -0.78, 0.44, 0.54, trim)),
		...pair((s) => wheel(s * 0.9, 0.34, 0.98, 0.34, 0.34, trim)),
	];
}

export const BOX_MESH = [box(0, 0, 0, 1.35, 1.35, 1.35, '#ffc83a', { tag: 'crate' })];

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function middle(points) {
	const sum = [0, 0, 0];
	for (const p of points) for (let k = 0; k < 3; k++) sum[k] += p[k] / points.length;
	return sum;
}

/** Sun side warm and glossy, shade side falling to violet. */
function shade(base, facing) {
	if (facing <= 0) return mix(base, [30, 14, 50], 0.14 - facing * 0.45);
	return mix(base, [255, 252, 240], facing * 0.1 + facing ** 6 * 0.34);
}

/**
 * Draws a mesh at a placed road point. pose: { yaw, lean, lift, roll }; roll turns the wheels.
 * `detail(tag, project, turn)` lets the caller draw the tagged parts: plate, driver, hoop, scarf.
 */
export function drawMesh(ctx, view, at, mesh, pose, detail = null, opacity = 1) {
	const { yaw = 0, lean = 0, lift = 0, roll = 0 } = pose;
	const [cy, sy, cl, sl, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(lean), Math.sin(lean), Math.cos(roll), Math.sin(roll)];
	const turn = ([x, y, z]) => {
		const rx = x * cl + y * sl;
		const ry = y * cl - x * sl;
		return [rx * cy + z * sy, ry, z * cy - rx * sy];
	};
	const world = (v) => {
		const r = turn(v);
		return [at.wx + r[0], at.wy + r[1] + lift, Math.max(0.6, at.z + r[2])];
	};
	const screen = (p) => [view.width / 2 + (p[0] * view.f) / p[2], view.horizon - (p[1] * view.f) / p[2]];
	const project = (v) => screen(world(v));
	const rolled = (part) => ([x, y, z]) => {
		const [dy, dz] = [y - part.center[1], z - part.center[2]];
		return [x, part.center[1] + dy * cr - dz * sr, part.center[2] + dz * cr + dy * sr];
	};
	const parts = mesh.map((part) => ({ part, depth: Math.hypot(...world(part.center)) })).sort((a, b) => b.depth - a.depth);
	ctx.lineJoin = 'round';
	for (const { part } of parts) {
		if (part.verts) {
			const points = (part.hub ? part.verts.map(rolled(part)) : part.verts).map(world);
			const center = middle(points);
			const caps = part.faces.length - 2;
			part.faces.forEach((face, index) => {
				const [a, b, c] = [points[face[0]], points[face[1]], points[face[2]]];
				const n = cross(minus(b, a), minus(c, a));
				const outward = dot(n, minus(a, center)) > 0 ? 1 : -1;
				if (dot(n, a) * outward > 0) return;
				const lit = shade(part.tints[index] ?? part.color, (dot(n, LIGHT) * outward) / (Math.hypot(...n) || 1));
				const shape = face.map((k) => screen(points[k]));
				poly(ctx, shape, rgb(lit, opacity));
				pen(ctx, opacity < 1 ? 'rgba(255,248,214,0.95)' : rgb(part.smooth ? lit : mix(lit, [20, 10, 30], 0.35)), opacity < 1 ? Math.max(1, at.scale * 0.06) : part.smooth ? 0.7 : Math.max(0.4, at.scale * 0.012));
				ctx.stroke();
				if (part.hub && index >= caps) drawHub(ctx, shape, part.hub);
			});
		}
		if (detail) detail(part.tag, project, turn);
	}
}

function drawHub(ctx, shape, color) {
	const [cx, cy] = middle(shape.map(([x, y]) => [x, y, 0]));
	const ring = (size, pick = shape) => pick.map(([x, y]) => [cx + (x - cx) * size, cy + (y - cy) * size]);
	poly(ctx, ring(0.72), rgb(mix(color, [30, 14, 50], 0.35)));
	poly(ctx, ring(0.62), rgb(color));
	for (let k = 0; k < SIDES; k += 3) poly(ctx, [...ring(0.5, [shape[k], shape[(k + 1) % SIDES]]), ...ring(0.24, [shape[(k + 1) % SIDES]])], '#2c2a36');
	poly(ctx, ring(0.14), '#2c2a36');
}

/** The racing number, sheared to lie on the rear plate however the kart is turned. */
export function drawPlate(ctx, project, racer) {
	const [a, b, c] = [project([-0.48, 1.22, -1.2]), project([0.48, 1.22, -1.2]), project([-0.48, 0.76, -1.2])];
	if (b[0] - a[0] < 5) return;
	ctx.save();
	ctx.transform((b[0] - a[0]) / 100, (b[1] - a[1]) / 100, (c[0] - a[0]) / 48, (c[1] - a[1]) / 48, a[0], a[1]);
	ctx.fillStyle = '#fff8ea';
	ctx.beginPath();
	ctx.roundRect(5, 4, 90, 40, 9);
	ctx.fill();
	label(ctx, racer.number, 50, 41, 47, '#241c30', { align: 'center' });
	ctx.restore();
}
