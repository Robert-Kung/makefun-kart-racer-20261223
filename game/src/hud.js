// The dashboard drawn over the race: place, lap, clock, running order, item, speed and drift charge,
// minimap, warnings and callouts. Laid out on an 800-unit-high page and scaled to the window.
import { DRIFT_TIERS, ITEMS, ITEM_IDS, PLAYER, TAU, clamp, formatTime, lerp, ordinal } from './config.js';
import { isDrafting } from './physics.js';
import { wrap } from './tracks.js';
import { alpha, circle, frost, glow, label, panel, pen, range, trace } from './paint.js';

const CREAM = 'rgba(255,248,230,0.94)';
const FROST = 'rgba(255,246,226,0.6)';
const RIM = 'rgba(255,252,242,0.9)';
const NAVY = '#1d2b45';
const RED = '#c4452b';

function drawLap(ctx, race, kart) {
	frost(ctx, 20, 18, 252, 74, 14, FROST, RIM, 2.5);
	label(ctx, 'LAP', 34, 68, 26, RED);
	label(ctx, `${Math.min(kart.lap, race.laps)}/${race.laps}`, 80, 74, 54, NAVY);
	label(ctx, formatTime(kart.finished ? kart.finishTime : race.time), 260, 52, 27, NAVY, { align: 'right' });
	const best = kart.splits.length ? Math.min(...kart.splits) : null;
	label(ctx, best ? `BEST ${formatTime(best)}` : 'BEST --', 260, 78, 18, '#5d5048', { align: 'right' });
}

function drawOrder(ctx, race) {
	frost(ctx, 20, 100, 134, 158, 12, 'rgba(24,36,62,0.46)', 'rgba(255,252,242,0.45)', 1.5);
	race.order.forEach((kart, i) => {
		const y = 104 + i * 25;
		const mine = kart.id === PLAYER;
		if (mine) panel(ctx, 23, y, 128, 25, 8, 'rgba(255,248,230,0.95)', RED, 2.5);
		label(ctx, String(i + 1), 31, y + 19, 18, mine ? NAVY : '#fff8e6');
		panel(ctx, 46, y + 4.5, 26, 16, 5, kart.racer.color, '#ffffff', 1.2);
		label(ctx, kart.racer.number, 59, y + 18, 14, '#ffffff', { align: 'center' });
		label(ctx, kart.racer.driver.toUpperCase(), 79, y + 19, 17, mine ? NAVY : '#fff8e6');
	});
}

function drawPlace(ctx, kart) {
	const text = ordinal(kart.place);
	const color = ['#ffd23f', '#f4f1ea', '#ffab6b'][kart.place - 1] ?? '#fff8e6';
	label(ctx, text[0], 26, 774, 150, color, { edge: NAVY, italic: true, width: 0.13 });
	label(ctx, text.slice(1), 104, 712, 58, color, { edge: NAVY, italic: true, width: 0.2 });
	label(ctx, '/ 6', 112, 772, 52, '#ffffff', { edge: NAVY, italic: true, width: 0.2 });
}

/** The item slot: brushed-metal frame, the item, its name and the keys that fire it. */
function drawItem(ctx, race, kart, art, cx) {
	const rolling = kart.roulette > 0;
	const id = rolling ? ITEM_IDS[Math.floor(race.time * 14) % ITEM_IDS.length] : kart.item;
	if (id && !rolling) glow(ctx, cx, 68, 92, ITEMS[id].color, 0.75);
	const metal = ctx.createLinearGradient(cx - 50, 16, cx + 50, 116);
	['#fffdf5', '#b9b3ad', '#f7f1e4', '#8d8790', '#ddd6cc'].forEach((tone, i) => metal.addColorStop(i / 4, tone));
	panel(ctx, cx - 50, 16, 100, 100, 21, metal, 'rgba(40,30,50,0.55)', 1.5);
	panel(ctx, cx - 42, 24, 84, 84, 15, id ? '#fff6e0' : 'rgba(255,246,226,0.55)', id ? ITEMS[id].color : 'rgba(90,76,80,0.4)', 3);
	if (!id) {
		label(ctx, '?', cx, 86, 56, 'rgba(120,100,90,0.5)', { align: 'center' });
		return;
	}
	ctx.drawImage(art[`item-${id.replace('_', '-')}`], cx - 39, 27, 78, 78);
	if (rolling) return;
	panel(ctx, cx - 104, 121, 208, 28, 14, 'rgba(24,36,62,0.86)', null);
	label(ctx, ITEMS[id].name, cx, 142, 20, '#fff8e6', { align: 'center' });
	panel(ctx, cx + 53, 38, 112, 47, 13, 'rgba(24,36,62,0.86)', null);
	panel(ctx, cx + 58, 43, 36, 37, 8, '#fffdf6', NAVY, 2);
	label(ctx, 'E', cx + 76, 71, 26, NAVY, { align: 'center' });
	label(ctx, '/ CLICK', cx + 100, 69, 19, '#ffffff');
}

function drawDial(ctx, race, kart, right) {
	const cx = right - 118;
	const cy = 682;
	const r = 92;
	const boosting = kart.boostTime > 0;
	if (boosting) glow(ctx, cx, cy, 165, kart.boostKind === 'slipstream' ? '#6fd3ff' : '#ff9a2e', 0.9);
	circle(ctx, cx, cy, r + 6, boosting ? '#ff8a2a' : 'rgba(29,43,69,0.8)');
	circle(ctx, cx, cy, r, CREAM);
	const from = Math.PI * 0.75;
	const sweep = Math.PI * 1.5;
	const arc = (start, end, color, width, radius) => {
		pen(ctx, color, width);
		ctx.lineCap = 'butt';
		ctx.beginPath();
		ctx.arc(cx, cy, radius, from + sweep * start, from + sweep * end);
		ctx.stroke();
	};
	// Drift charge fills three lit thirds: amber, crimson, violet.
	const marks = [0, ...DRIFT_TIERS.map((tier) => tier.at)];
	DRIFT_TIERS.forEach((tier, i) => {
		arc(i / 3 + 0.008, (i + 1) / 3 - 0.008, alpha(tier.color, 0.25), 17, r - 13);
		const fill = clamp((kart.driftCharge - marks[i]) / (marks[i + 1] - marks[i]), 0, 1);
		if (fill > 0) arc(i / 3 + 0.008, i / 3 + 0.008 + (1 / 3 - 0.016) * fill, tier.color, 17, r - 13);
	});
	label(ctx, String(Math.round(kart.v * 3.6)), cx, cy + 20, 62, boosting ? '#e2480f' : NAVY, { align: 'center', italic: true });
	label(ctx, 'KM/H', cx, cy + 43, 19, '#7a6a5a', { align: 'center' });
	const tier = DRIFT_TIERS[kart.driftTier - 1];
	const draft = isDrafting(kart);
	if (!boosting && !kart.driftDir && !draft) return;
	const [text, color] = boosting ? ['BOOST!', '#ff6a1c'] : kart.driftDir ? [tier ? `DRIFT ${kart.driftTier}` : 'DRIFT', tier ? tier.color : NAVY] : ['DRAFT +12%', '#2f8fd0'];
	panel(ctx, cx - 74, cy + 62, 148, 34, 17, color, '#fff8e6', 3);
	label(ctx, text, cx, cy + 87, 24, '#ffffff', { align: 'center', edge: 'rgba(60,20,30,0.55)', width: 0.12 });
}

/** Frosted parchment: the loop, the shortcut in dashed amber, the line and six pips. */
function drawMinimap(ctx, race, right) {
	const size = 136;
	const wide = 184;
	const x0 = right - 20 - (wide + size) / 2;
	const y0 = 34;
	frost(ctx, right - 20 - wide, 18, wide, size + 62, 16, 'rgba(255,250,242,0.88)', RIM, 2.5);
	const { track } = race;
	const at = (s) => {
		const f = (wrap(track, s) / track.length) * track.map.length;
		const [a, b] = [track.map[Math.floor(f) % track.map.length], track.map[(Math.floor(f) + 1) % track.map.length]];
		return [x0 + lerp(a[0], b[0], f % 1) * size, y0 + lerp(a[1], b[1], f % 1) * size];
	};
	const loop = range(Math.floor(track.length / 6), (k) => at(k * 6));
	trace(ctx, loop, NAVY, 11, true);
	trace(ctx, loop, '#fffaf0', 6, true);
	const chord = [at(track.shortcut.start + 8), at(track.shortcut.end - 8)];
	trace(ctx, chord, NAVY, 7);
	ctx.setLineDash([5, 6]);
	trace(ctx, chord, '#ffb000', 4.5);
	ctx.setLineDash([]);
	const [lx, ly] = at(0);
	for (let k = 0; k < 8; k++) {
		ctx.fillStyle = (k + (k >> 2)) % 2 ? NAVY : '#ffffff';
		ctx.fillRect(lx - 9 + (k % 4) * 4.5, ly - 4 + (k >> 2) * 4, 4.5, 4);
	}
	for (const kart of [...race.karts].reverse()) {
		const [x, y] = at(kart.dist);
		const mine = kart.id === PLAYER;
		if (mine) circle(ctx, x, y, 13, RED);
		circle(ctx, x, y, mine ? 11 : 6.8, '#ffffff');
		circle(ctx, x, y, mine ? 9 : 5.2, kart.racer.color);
		if (mine) label(ctx, kart.racer.number, x, y + 4.5, 13, '#ffffff', { align: 'center' });
	}
	const cx = right - 20 - wide / 2;
	label(ctx, track.name.toUpperCase(), cx, y0 + size + 22, 17, NAVY, { align: 'center' });
	label(ctx, `CIRCUIT ${track.index + 1} OF 3`, cx, y0 + size + 38, 14, RED, { align: 'center' });
}

function drawWarning(ctx, race, kart, cx) {
	if (!kart.incoming || kart.finished) return;
	const beat = 0.5 + 0.5 * Math.sin(race.time * 18);
	panel(ctx, cx - 176, 160, 352, 52, 26, `rgba(214,38,38,${0.78 + beat * 0.22})`, '#ffd23f', 4);
	pen(ctx, '#ffd23f', 4);
	ctx.beginPath();
	ctx.arc(cx - 143, 186, 12 + beat * 3, 0, TAU);
	ctx.stroke();
	circle(ctx, cx - 143, 186, 5, '#ffd23f');
	label(ctx, `INCOMING! ${kart.incoming.kind.toUpperCase()}`, cx + 22, 197, 31, '#ffffff', { align: 'center' });
}

function drawCallout(ctx, race, cx) {
	const call = race.callout;
	if (!call) return;
	const age = call.span - call.left;
	const pop = 1 + 0.45 * Math.max(0, 1 - age * 7);
	ctx.globalAlpha = clamp(call.left * 5, 0, 1);
	label(ctx, call.text, cx, 262, (call.text === 'GO!' ? 130 : 74) * pop, call.color, { align: 'center', edge: NAVY, italic: true, width: 0.17 });
	ctx.globalAlpha = 1;
}

function drawLights(ctx, race, cx) {
	if (race.phase !== 'countdown') return;
	const count = Math.ceil(race.countdown);
	panel(ctx, cx - 142, 176, 284, 96, 48, NAVY, '#fff8e6', 5);
	for (let i = 0; i < 3; i++) {
		const lit = count <= 3 - i;
		if (lit) glow(ctx, cx - 88 + i * 88, 224, 60, '#ff5a2e', 0.8);
		circle(ctx, cx - 88 + i * 88, 224, 32, lit ? '#ff5a2e' : '#40506e');
	}
	if (count <= 3) label(ctx, String(count), cx, 400, 130, '#fff8e6', { align: 'center', edge: RED, italic: true });
}

export function drawHud(ctx, view, race, art) {
	const unit = view.height / 800;
	const right = view.width / unit;
	const kart = race.karts[PLAYER];
	ctx.save();
	ctx.scale(unit, unit);
	drawLap(ctx, race, kart);
	if (race.phase !== 'finished') {
		drawOrder(ctx, race);
		drawItem(ctx, race, kart, art, right / 2);
		drawDial(ctx, race, kart, right);
		drawMinimap(ctx, race, right);
		drawCallout(ctx, race, right / 2);
	}
	drawPlace(ctx, kart);
	drawWarning(ctx, race, kart, right / 2);
	drawLights(ctx, race, right / 2);
	ctx.restore();
}
