// Geometry builders, and a Batch that bakes many coloured parts into one mesh per material.
import * as THREE from 'three';
import { lerp, spline } from './config.js';
import { place } from './tracks3d.js';

const vector = (p) => new THREE.Vector3(...p);

/** Collects parts, then merges them: one mesh per material, part colours baked in as vertex colours. */
export class Batch {
	constructor() {
		this.parts = new Map();
		this.frame = new THREE.Matrix4();
	}

	within(frame, move) {
		this.frame = move ? frame.clone().multiply(move) : frame;
		return this;
	}

	add(material, geometry, color = '#ffffff', at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]) {
		const pose = new THREE.Matrix4().compose(vector(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn, 'YXZ')), vector(scale));
		const part = (geometry.index ? geometry.toNonIndexed() : geometry.clone()).applyMatrix4(pose.premultiply(this.frame));
		if (!this.parts.has(material)) this.parts.set(material, []);
		this.parts.get(material).push({ part, color: new THREE.Color(color) });
		return this;
	}

	/** `cell` splits the merged meshes into map squares that size, so those out of view cost nothing. */
	build({ cast = true, cell = 0 } = {}) {
		const group = new THREE.Group();
		for (const [material, all] of this.parts) {
			const squares = Map.groupBy(all, ({ part }) => {
				const { array } = part.attributes.position;
				return cell && `${Math.floor(array[0] / cell)},${Math.floor(array[2] / cell)}`;
			});
			for (const parts of squares.values()) {
				const mesh = new THREE.Mesh(merge(parts), material);
				mesh.castShadow = cast && !material.transparent;
				mesh.receiveShadow = true;
				group.add(mesh);
			}
		}
		return group;
	}
}

function merge(parts) {
	const merged = new THREE.BufferGeometry();
	const counts = parts.map(({ part }) => part.attributes.position.count);
	const total = counts.reduce((sum, n) => sum + n, 0);
	for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
		const array = new Float32Array(total * size);
		let offset = 0;
		parts.forEach(({ part, color }, i) => {
			const end = offset + counts[i] * size;
			if (name === 'color') for (let k = offset; k < end; k += 3) color.toArray(array, k);
			else if (part.attributes[name]) array.set(part.attributes[name].array, offset);
			offset = end;
		});
		merged.setAttribute(name, new THREE.BufferAttribute(array, size));
	}
	return merged;
}

/** An indexed sheet of rows x columns points [x, y, z, u, v]; `closed` smooths the seam between the end columns. */
function sheet(rows, columns, point, closed) {
	const [positions, uvs, index] = [[], [], []];
	for (let r = 0; r < rows; r++) {
		for (let c = 0; c < columns; c++) {
			const [x, y, z, u, v] = point(r, c);
			positions.push(x, y, z);
			uvs.push(u, v);
			const [a, b] = [r * columns + c, (r + 1) * columns + c];
			if (r < rows - 1 && c < columns - 1) index.push(a, a + 1, b, a + 1, b + 1, b);
		}
	}
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
	geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
	geometry.setIndex(index);
	geometry.computeVertexNormals();
	const { normal } = geometry.attributes;
	for (let r = 0; closed && r < rows; r++) {
		const [a, b] = [r * columns, (r + 1) * columns - 1];
		const n = new THREE.Vector3().fromBufferAttribute(normal, a).add(new THREE.Vector3().fromBufferAttribute(normal, b)).normalize();
		normal.setXYZ(a, n.x, n.y, n.z);
		normal.setXYZ(b, n.x, n.y, n.z);
	}
	return geometry;
}

/**
 * A smooth shell through cross-sections [z, y, halfWidth, halfHeight, squareness?], nose first.
 * Around the shell u runs from the right side (0) over the top (0.25) to the left (0.5) and under.
 */
export function loft(sections, around = 32) {
	const last = sections.length - 1;
	const at = (i, k) => sections[Math.min(last, Math.max(0, i))][k] ?? 2;
	const rings = Array.from({ length: last * 5 + 1 }, (_, n) => {
		const [i, t] = [Math.floor(n / 5), (n % 5) / 5];
		return [0, 1, 2, 3, 4].map((k) => spline(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), t));
	});
	const cap = ([z, y]) => [z, y, 0, 0, 2];
	const all = [cap(rings[0]), ...rings, cap(rings.at(-1))];
	const round = (v, power) => Math.sign(v) * Math.abs(v) ** (2 / power);
	return sheet(all.length, around + 1, (r, c) => {
		const [z, y, w, h, power] = all[r];
		const a = (c / around) * Math.PI * 2;
		return [w * round(Math.cos(a), power), y + h * round(Math.sin(a), power), z, c / around, r / (all.length - 1)];
	}, true);
}

/** A box with rounded edges of radius `r`; every face keeps its own 0..1 texture square. */
export function roundedBox(w, h, d, r) {
	const geometry = new THREE.BoxGeometry(2, 2, 2, 7, 7, 7);
	const { position, normal, uv } = geometry.attributes;
	const size = [w, h, d];
	for (let i = 0; i < position.count; i++) {
		// Grid lines bunch up at the edges: three rows round the corner, one flat span between.
		const corner = [];
		const out = new THREE.Vector3(...[position.getX(i), position.getY(i), position.getZ(i)].map((v, k) => {
			const row = Math.round((1 - Math.abs(v)) * 3.5);
			corner.push(Math.sign(v) * (size[k] / 2 - r));
			return Math.sign(v) * (row < 3 ? r * [1, 0.7, 0.3][row] : 0);
		})).normalize();
		const [x, y, z] = [out.x, out.y, out.z].map((v, k) => corner[k] + v * r);
		position.setXYZ(i, x, y, z);
		normal.setXYZ(i, out.x, out.y, out.z);
		// Faces come in the order +x -x +y -y +z -z, 64 points each.
		const [u, v] = [[-z / d, y / h], [z / d, y / h], [x / w, -z / d], [x / w, z / d], [x / w, y / h], [-x / w, y / h]][Math.floor(i / 64)];
		uv.setXY(i, 0.5 + u, 0.5 + v);
	}
	return geometry;
}

/**
 * A strip that follows the circuit. `across` lists [x, y, u] points left to right; x and y may be
 * functions of s, and y null drops a point to the table. `tile` is the length one texture covers.
 */
export function ribbon(track, across, { from = 0, to = track.length, step = 2, tile = 26 } = {}) {
	const rows = Math.max(2, Math.round((to - from) / step) + 1);
	const value = (v, s) => (typeof v === 'function' ? v(s) : v);
	return sheet(rows, across.length, (r, c) => {
		const s = lerp(from, to, r / (rows - 1));
		const [x, y, u] = across[c];
		const p = place(track, s, value(x, s), value(y, s) ?? 0);
		return [p.x, y === null ? 0 : p.y, p.z, u, (s - from) / tile];
	});
}

export const plate = (shape, depth, bevel = 0, curveSegments = 20) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments }).translate(0, 0, -depth / 2);
export const cylinder = (top, bottom, height, sides = 24) => new THREE.CylinderGeometry(top, bottom, height, sides);
export const ball = (r, sides = 18) => new THREE.SphereGeometry(r, sides, Math.round(sides * 0.7));
export const torus = (r, thick, sides = 8, around = 28) => new THREE.TorusGeometry(r, thick, sides, around);
export const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);
export const tube = (points, radius, segments = 32, sides = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(vector)), segments, radius, sides);
export const lathe = (profile, sides = 48) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
export const rod = (a, b, radius) => new THREE.TubeGeometry(new THREE.LineCurve3(vector(a), vector(b)), 1, radius, 12);
