// The dashboard over the race, on its own canvas, 800 units high.
import { DRIFT_TIERS, ITEMS, ITEM_IDS, OVERWIND, PLAYER, ROAD, TAU, clamp, formatTime, ordinal } from './config.js';
import { blend, disc, fill, label, line, panel, poly } from './draw2d.js';
import { hash } from './random.js';
import { CIRCUITS, wrap } from './three-giant-workbenches.js';

const PAPER = 'rgba(253,247,232,0.96)';
const INK = 'rgba(26,36,58,0.88)';
const NAVY = '#1d2b45';
const RED = '#c92a2a';
const ITALIC = 'italic 900';

const centred = (ctx, text, x, y, size, color, options) => label(ctx, text, x, y, size, color, { align: 'center', ...options });
const alpha = (color, a) => color + Math.round(a * 255).toString(16).padStart(2, '0');

function glow(ctx, x, y, r, color, strength = 1) {
	disc(ctx, x, y, r, blend(ctx, [x, y, 0, x, y, r], [[0, alpha(color, strength)], [0.4, alpha(color, strength * 0.45)], [1, alpha(color, 0)]]));
}

function card(ctx, x, y, w, h, r, fill = PAPER) {
	ctx.save();
	ctx.shadowColor = 'rgba(60,34,14,0.4)';
	ctx.shadowBlur = 12;
	ctx.shadowOffsetY = 4;
	panel(ctx, x, y, w, h, r, fill);
	ctx.restore();
	panel(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(2, r - 3), 'rgba(0,0,0,0)', 'rgba(29,43,69,0.28)', 1.5);
}

function drawLap(ctx, race, kart) {
	card(ctx, 20, 18, 252, 74, 12);
	label(ctx, 'LAP', 34, 68, 26, RED);
	label(ctx, `${Math.min(kart.lap, race.laps)}/${race.laps}`, 80, 74, 54, NAVY);
	label(ctx, formatTime(kart.finished ? kart.finishTime : race.time), 260, 52, 27, NAVY, { align: 'right' });
	const best = kart.splits.length ? Math.min(...kart.splits) : null;
	label(ctx, best ? `BEST ${formatTime(best)}` : 'BEST --', 260, 78, 18, '#5d5048', { align: 'right' });
}

function drawOrder(ctx, race) {
	panel(ctx, 20, 102, 134, 158, 12, 'rgba(26,36,58,0.8)');
	race.order.forEach((kart, i) => {
		const y = 106 + i * 25;
		const mine = kart.id === PLAYER;
		if (mine) panel(ctx, 23, y, 128, 25, 8, 'rgba(255,248,230,0.95)', RED, 2.5);
		label(ctx, String(i + 1), 31, y + 19, 18, mine ? NAVY : '#fff8e6');
		panel(ctx, 46, y + 4.5, 26, 16, 5, kart.racer.color, '#ffffff', 1.2);
		centred(ctx, kart.racer.number, 59, y + 18, 14, '#ffffff');
		label(ctx, kart.racer.driver.toUpperCase(), 79, y + 19, 17, mine ? NAVY : '#fff8e6');
	});
}

function drawPlace(ctx, kart) {
	const text = ordinal(kart.place);
	const color = ['#ffd23f', '#f4f1ea', '#ffab6b'][kart.place - 1] ?? '#fff8e6';
	label(ctx, text[0], 26, 774, 150, color, { edge: NAVY, style: ITALIC, width: 0.13 });
	label(ctx, text.slice(1), 104, 712, 58, color, { edge: NAVY, style: ITALIC, width: 0.2 });
	label(ctx, '/ 6', 112, 772, 52, '#ffffff', { edge: NAVY, style: ITALIC, width: 0.2 });
}

function drawItem(ctx, race, kart, art, cx) {
	const rolling = kart.roulette > 0;
	const id = rolling ? ITEM_IDS[Math.floor(race.time * 14) % ITEM_IDS.length] : kart.item;
	if (id && !rolling) glow(ctx, cx, 68, 92, ITEMS[id].color, 0.75);
	panel(ctx, cx - 50, 16, 100, 100, 21, blend(ctx, [cx - 50, 16, cx + 50, 116], ['#fffdf5', '#b9b3ad', '#f7f1e4', '#8d8790', '#ddd6cc']), 'rgba(40,30,50,0.55)', 1.5);
	panel(ctx, cx - 42, 24, 84, 84, 15, '#fff6e0', id ? ITEMS[id].color : '#d99a2b', 3);
	if (!id) return centred(ctx, '?', cx, 89, 66, '#d99a2b');
	ctx.drawImage(art[`item-${id}`], cx - 39, 27, 78, 78);
	if (rolling) return undefined;
	panel(ctx, cx - 122, 121, 244, 30, 15, INK);
	centred(ctx, ITEMS[id].name, cx, 143, 21, '#fff8e6');
	panel(ctx, cx + 55, 42, 114, 47, 13, INK);
	panel(ctx, cx + 60, 47, 36, 37, 8, '#fffdf6', NAVY, 2);
	centred(ctx, 'E', cx + 78, 75, 26, NAVY);
	return label(ctx, '/ CLICK', cx + 102, 73, 19, '#ffffff');
}

function drawDial(ctx, race, kart, right) {
	const [cx, cy, r] = [right - 118, 682, 92];
	const boosting = kart.boostTime > 0;
	if (boosting) glow(ctx, cx, cy, 165, '#ff9a2e', 0.9);
	disc(ctx, cx, cy, r + 7, boosting ? '#ff8a2a' : NAVY);
	disc(ctx, cx, cy, r + 3, '#e2b04a');
	disc(ctx, cx, cy, r, PAPER);
	const sweep = Math.PI * 1.5;
	const arc = (i, part, color) => {
		const start = sweep * (i / 3 + 0.508);
		ctx.strokeStyle = color;
		ctx.lineWidth = 17;
		ctx.lineCap = 'butt';
		ctx.beginPath();
		ctx.arc(cx, cy, r - 13, start, start + sweep * 0.317 * part);
		ctx.stroke();
	};
	const marks = [0, ...DRIFT_TIERS.map((tier) => tier.at)];
	DRIFT_TIERS.forEach((tier, i) => {
		arc(i, 1, alpha(tier.color, 0.25));
		arc(i, clamp((kart.driftCharge - marks[i]) / (tier.at - marks[i]), 0, 1), tier.color);
	});
	const notch = (part, color, width) => {
		const a = sweep * (2 / 3 + 0.508 + 0.317 * part);
		line(ctx, [r - 24, r - 2].map((d) => [cx + Math.cos(a) * d, cy + Math.sin(a) * d]), color, width);
	};
	const over = kart.driftCharge > OVERWIND.at;
	notch(1, '#e01b1b', over ? 9 : 5);
	if (kart.driftTier === 3 && !over) notch((kart.driftCharge - marks[3]) / (OVERWIND.at - marks[3]), '#ffffff', 4);
	centred(ctx, String(Math.round(Math.abs(kart.v) * 3.6)), cx, cy + 20, 62, boosting ? '#e2480f' : NAVY, { style: ITALIC });
	centred(ctx, 'KM/H', cx, cy + 43, 19, '#7a6a5a');
	const tier = DRIFT_TIERS[kart.driftTier - 1];
	if (!boosting && !kart.driftDir) return;
	const [text, color] = boosting ? ['BOOST!', '#ff6a1c'] : over ? ['OVERWOUND', RED] : tier ? [`WOUND ×${kart.driftTier}`, tier.color] : ['WINDING', NAVY];
	panel(ctx, cx - 74, cy + 62, 148, 34, 17, color, '#fff8e6', 3);
	centred(ctx, text, cx, cy + 87, 24, '#ffffff', { edge: 'rgba(60,20,30,0.55)', width: 0.12 });
}

function drawMinimap(ctx, race, right) {
	const [size, wide, y0] = [136, 184, 34];
	const x0 = right - 20 - (wide + size) / 2;
	card(ctx, right - 20 - wide, 18, wide, size + 90, 12);
	for (let k = 1; k < 9; k++) fill(ctx, '#4a96be33', right - 20 - wide + k * 20.4, 24, 1, size + 14);
	for (let k = 1; k < 8; k++) fill(ctx, '#4a96be33', right - 14 - wide, 18 + k * 20.4, wide - 12, 1);
	const { track } = race;
	const at = (s) => {
		const [x, y] = track.map[Math.floor(wrap(track, s) / ROAD.segment) % track.map.length];
		return [x0 + x * size, y0 + y * size];
	};
	const loop = track.map.map((_, i) => at(i * 2));
	line(ctx, loop, NAVY, 11, true);
	line(ctx, loop, '#fffaf0', 6, true);
	const chord = [at(track.shortcut.start + 8), at(track.shortcut.end - 8)];
	line(ctx, chord, NAVY, 7);
	ctx.setLineDash([5, 6]);
	line(ctx, chord, '#ffb000', 4.5);
	ctx.setLineDash([]);
	const [lx, ly] = at(0);
	for (let k = 0; k < 8; k++) fill(ctx, (k + (k >> 2)) % 2 ? NAVY : '#ffffff', lx - 9 + (k % 4) * 4.5, ly - 4 + (k >> 2) * 4, 4.5, 4);
	for (const kart of [...race.karts].reverse()) {
		const [x, y] = at(kart.dist);
		const mine = kart.id === PLAYER;
		if (mine) disc(ctx, x, y, 13, RED);
		disc(ctx, x, y, mine ? 11 : 6.8, '#ffffff');
		disc(ctx, x, y, mine ? 9 : 5.2, kart.racer.color);
		if (mine) centred(ctx, kart.racer.number, x, y + 4.5, 13, '#ffffff');
	}
	const cx = right - 20 - wide / 2;
	centred(ctx, track.name.toUpperCase(), cx, y0 + size + 22, 18, RED);
	centred(ctx, `CIRCUIT ${track.index + 1} OF ${CIRCUITS.length}`, cx, y0 + size + 41, 16, NAVY);
	panel(ctx, cx - 87, y0 + size + 48, 174, 18, 9, NAVY);
	centred(ctx, '3 WORKBENCHES · 3 SHORTCUTS · CUP', cx, y0 + size + 60.5, 9.7, '#fff8e6');
}

function drawWarning(ctx, race, kart, cx) {
	if (!kart.incoming || kart.finished) return;
	const beat = 0.5 + 0.5 * Math.sin(race.time * 18);
	panel(ctx, cx - 176, 160, 352, 52, 26, `rgba(214,38,38,${0.78 + beat * 0.22})`, '#ffd23f', 4);
	disc(ctx, cx - 143, 186, 12 + beat * 3, null, '#ffd23f', 4);
	disc(ctx, cx - 143, 186, 5, '#ffd23f');
	centred(ctx, 'INCOMING PAPER PLANE!', cx + 20, 196, 28, '#ffffff');
}

function drawCallout(ctx, race, cx) {
	const call = race.callout;
	if (!call) return;
	const age = call.span - call.left;
	const go = call.text === 'GO!';
	// Below the minimap, and never wide enough to reach under it.
	const size = (go ? 120 : Math.min(52, (cx - 230) * 3 / call.text.length)) * (1 + 0.3 * Math.max(0, 1 - age * 7));
	ctx.globalAlpha = clamp(call.left * 5, 0, 1);
	centred(ctx, call.text, cx, go ? 352 : 282, size, call.color, { edge: NAVY, style: ITALIC, width: 0.17 });
	ctx.globalAlpha = 1;
}

function drawLights(ctx, race, cx) {
	if (race.phase !== 'countdown') return;
	const count = Math.ceil(race.countdown);
	panel(ctx, cx - 142, 176, 284, 96, 48, NAVY, '#fff8e6', 5);
	for (let i = 0; i < 3; i++) {
		const lit = count <= 3 - i;
		if (lit) glow(ctx, cx - 88 + i * 88, 224, 60, '#ff5a2e', 0.8);
		disc(ctx, cx - 88 + i * 88, 224, 32, lit ? '#ff5a2e' : '#40506e');
	}
	if (count <= 3) centred(ctx, String(count), cx, 400, 130, '#fff8e6', { edge: RED, style: ITALIC });
}

/** Streaks rushing in from the edge of the view for as long as the player is boosting. */
function drawSpeed(ctx, race, kart, wide) {
	if (kart.boostTime <= 0) return;
	const strength = Math.min(1, kart.boostTime * 4);
	const beat = Math.floor(race.time * 24) * 97;
	for (let k = 0; k < 72; k++) {
		const a = ((k + hash(beat + k) * 0.8) / 72) * TAU;
		const [x, y] = [Math.cos(a), Math.sin(a)];
		const from = 0.62 + hash(beat + k + 300) * 0.3;
		const at = (r, turn) => [wide / 2 + (x - y * turn) * r * wide * 0.66, 420 + (y + x * turn) * r * 540];
		poly(ctx, [at(from, 0), at(1.12, 0.012 + hash(k) * 0.01), at(1.12, -0.01)], `rgba(255,252,238,${(0.55 + hash(k + 60) * 0.4) * strength})`);
	}
}

export function drawHud(ctx, race, art) {
	const { width, height } = ctx.canvas;
	const unit = height / 800;
	const right = width / unit;
	const kart = race.karts[PLAYER];
	ctx.clearRect(0, 0, width, height);
	ctx.save();
	ctx.scale(unit, unit);
	if (race.phase !== 'finished') drawSpeed(ctx, race, kart, right);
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
