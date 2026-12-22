// Full-screen feedback: speed lines, a flash when hit, confetti and sun at the flag.
import { PLAYER, RACERS, TAU, clamp } from './config.js';
import { hash } from './random.js';
import { isDrafting } from './physics.js';
import { alpha, glow } from './paint.js';

/** Crisp wedges from every edge toward the vanishing point, under boost or in a slipstream. */
function speedLines(ctx, view, kart, time) {
	const strength = kart.boostTime > 0 ? clamp(kart.boostTime * 3, 0, 1) : isDrafting(kart) ? 0.55 : 0;
	if (strength <= 0) return;
	const [cx, cy] = [view.width / 2, view.horizon + view.height * 0.1];
	const cool = kart.boostKind === 'slipstream' || kart.boostTime <= 0;
	const beat = Math.floor(time * 24);
	for (let i = 0; i < 84; i++) {
		const seed = i * 7 + beat * 131;
		const angle = ((i + hash(seed) * 0.9) / 84) * TAU;
		const [c, s] = [Math.cos(angle), Math.sin(angle)];
		const edge = Math.min((c > 0 ? view.width - cx : cx) / Math.max(Math.abs(c), 1e-3), (s > 0 ? view.height - cy : cy) / Math.max(Math.abs(s), 1e-3));
		const inner = edge * (0.7 + 0.24 * hash(seed + 1));
		const half = (2.5 + 8 * hash(seed + 2) ** 2) * (view.height / 800);
		ctx.fillStyle = alpha(i % 4 ? '#ffffff' : cool ? '#9fe4ff' : '#ffd45a', (0.4 + 0.45 * hash(seed + 3)) * strength);
		ctx.beginPath();
		ctx.moveTo(cx + c * inner, cy + s * inner);
		ctx.lineTo(cx + c * edge * 1.06 - s * half, cy + s * edge * 1.06 + c * half);
		ctx.lineTo(cx + c * edge * 1.06 + s * half, cy + s * edge * 1.06 - c * half);
		ctx.fill();
	}
}

function confetti(ctx, view, time) {
	const unit = view.height / 800;
	for (let i = 0; i < 190; i++) {
		const fall = (hash(i) + time * (0.12 + 0.12 * hash(i * 3))) % 1;
		const x = (hash(i * 5) + Math.sin(time * 1.4 + i) * 0.012) * view.width;
		const y = fall * view.height * 1.05 - 20;
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(time * 3 * (hash(i * 7) - 0.5) + i);
		ctx.fillStyle = i % 3 === 0 ? '#ffcf3f' : i % 3 === 1 ? '#fff3c4' : RACERS[i % 6].color;
		const size = (6 + 9 * hash(i * 9)) * unit;
		ctx.fillRect(-size / 2, -size / 4, size, size * 0.5 * (0.4 + 0.6 * Math.abs(Math.sin(time * 5 + i))));
		ctx.restore();
	}
}

export function drawEffects(ctx, view, race) {
	const kart = race.karts[PLAYER];
	speedLines(ctx, view, kart, race.time);
	if (kart.spinTimer > 0) {
		ctx.fillStyle = `rgba(230,40,40,${kart.spinTimer * 0.35})`;
		ctx.fillRect(0, 0, view.width, view.height);
	}
	if (race.phase !== 'finished' || kart.place > 3) return;
	glow(ctx, view.width * 0.3, view.height * 0.12, view.height * 0.75, '#ffe9a0', 0.5);
	confetti(ctx, view, race.time - kart.finishTime + 2);
}
