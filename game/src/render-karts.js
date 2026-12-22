// Karts on the road: body, driver, skid marks and effects, in the right order.
import { DRAFT, PLAYER, RACERS, SPIN, clamp } from './config.js';
import { isDrafting, visualYaw } from './physics.js';
import { shortcutHeight } from './tracks.js';
import { place } from './projection.js';
import { buildKartMesh, drawMesh, drawPlate } from './kart-mesh.js';
import { SOFT_PARTS, turnOf } from './driver.js';
import { drawDrift, drawFlames, drawFlareArc, drawLaunchSmoke, drawReticle, drawScuff, drawShadow, drawShield, drawSpinMarks, drawSwoosh, drawTow } from './kart-fx.js';
import { collectItems } from './render-items.js';
import { glow, poly } from './paint.js';

const MESHES = RACERS.map(buildKartMesh);
const REAR = -0.95;

const deck = (view, kart) => (kart.lane === 'cut' ? shortcutHeight(view.track, kart.dist) : 0);

/** Twin tyre marks, laid where the rear wheels slid and fading as they age. */
export function drawSkids(ctx, view, race) {
	for (const kart of race.karts) {
		let last = null;
		for (const mark of kart.skids) {
			const age = (race.tick - mark.tick) / 420;
			const pair = [-0.95, 0.95].map((side) => {
				const right = side * Math.cos(mark.yaw) + REAR * Math.sin(mark.yaw);
				return place(view, mark.dist + REAR * Math.cos(mark.yaw) - side * Math.sin(mark.yaw), mark.x + right, 0.01);
			});
			if (last && mark.joined) {
				pair.forEach((p, k) => {
					const q = last[k];
					if (!p || !q || p.y > p.clip + 2) return;
					const w = 0.22;
					poly(ctx, [[q.x - w * q.scale, q.y], [q.x + w * q.scale, q.y], [p.x + w * p.scale, p.y], [p.x - w * p.scale, p.y]], `rgba(18,12,22,${0.72 * (1 - age)})`);
				});
			}
			last = pair;
		}
	}
}

function drawKart(ctx, view, race, kart, at, art) {
	const { time } = race;
	const m = at.scale;
	const spinning = kart.spinTimer > 0;
	const hop = kart.hop > 0 ? Math.sin((1 - kart.hop / 0.24) * Math.PI) * 0.42 : 0;
	const lift = hop + (spinning ? 0.25 * Math.sin((kart.spinTimer / SPIN.time) * Math.PI) : 0);
	const yaw = visualYaw(kart) + at.heading;
	if (spinning) drawScuff(ctx, at, kart);
	drawShadow(ctx, at, yaw, lift);
	if (kart.shield > 0) glow(ctx, at.x, at.y - m, m * 2.6, '#8fdcff', 0.5);
	if (spinning) drawSwoosh(ctx, at, kart, false);
	let project = null;
	drawMesh(ctx, view, at, MESHES[kart.id], { yaw, lean: turnOf(kart) * -0.08, lift, roll: kart.dist * 0.35 }, (tag, toScreen, turn) => {
		project = toScreen;
		if (tag === 'plate' && Math.cos(yaw) > 0.2) drawPlate(ctx, toScreen, kart.racer);
		SOFT_PARTS[tag]?.(ctx, m, toScreen, kart, time, turn);
	});
	drawFlames(ctx, project, m, kart, time);
	drawDrift(ctx, project, m, kart, time);
	if (race.phase === 'racing' && time < 1.2) drawLaunchSmoke(ctx, project, m, kart, time);
	if (kart.shield > 0) drawShield(ctx, at, time);
	if (kart.incoming?.kind === 'sunflare') drawReticle(ctx, at, time);
	if (!spinning) return;
	drawSwoosh(ctx, at, kart, true);
	const thrower = race.karts[kart.hitOwner];
	if (kart.hitBy === 'sunflare') drawFlareArc(ctx, view, { dist: thrower.dist, x: thrower.x, lift: deck(view, thrower) }, { dist: kart.dist, x: kart.x, lift: deck(view, kart) }, Math.min(1, (kart.spinTimer / SPIN.time) * 1.6));
	drawSpinMarks(ctx, at, kart, art);
}

export function collectRacers(sprites, view, race, art) {
	const add = (at, draw) => at && at.z > 2.6 && at.z < 250 && sprites.push({ z: at.z, at, draw });
	for (const kart of race.karts) {
		const at = place(view, kart.dist, kart.x, deck(view, kart));
		add(at, (ctx) => {
			// A rival right behind the camera turns to glass rather than blocking the road.
			ctx.globalAlpha = kart.id === PLAYER ? 1 : clamp((at.z - 3.5) / 3, 0, 1);
			drawKart(ctx, view, race, kart, at, art);
			ctx.globalAlpha = 1;
		});
		if (at && kart.towedBy >= 0 && (isDrafting(kart) || kart.draftTime > DRAFT.charge * 0.25)) add({ ...at, z: at.z + 0.1 }, (ctx) => drawTow(ctx, view, kart, race.karts[kart.towedBy], deck(view, kart), race.time));
	}
	collectItems(add, view, race, art);
}
