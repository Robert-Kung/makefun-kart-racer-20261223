// Canvas 2D brushes shared by the painted textures and the dashboard.
import { TAU } from './config.js';

const FONT = '"Avenir Next Condensed", "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif';

export function fill(ctx, color, x = 0, y = 0, w = ctx.canvas.width, h = ctx.canvas.height) {
	ctx.fillStyle = color;
	ctx.fillRect(x, y, w, h);
}

export function line(ctx, points, color, width, closed = false) {
	ctx.lineCap = ctx.lineJoin = 'round';
	ctx.strokeStyle = color;
	ctx.lineWidth = width;
	ctx.beginPath();
	for (const p of points) ctx.lineTo(...p);
	if (closed) ctx.closePath();
	ctx.stroke();
}

export function poly(ctx, points, color) {
	ctx.fillStyle = color;
	ctx.beginPath();
	for (const p of points) ctx.lineTo(...p);
	ctx.fill();
}

export function disc(ctx, x, y, r, color, stroke, width) {
	ctx.beginPath();
	ctx.arc(x, y, r, 0, TAU);
	paintPath(ctx, color, stroke, width);
}

export function panel(ctx, x, y, w, h, r, color, stroke, width = 2) {
	ctx.beginPath();
	ctx.roundRect(x, y, w, h, r);
	paintPath(ctx, color, stroke, width);
}

function paintPath(ctx, color, stroke, width) {
	if (color) {
		ctx.fillStyle = color;
		ctx.fill();
	}
	if (!stroke) return;
	ctx.strokeStyle = stroke;
	ctx.lineWidth = width;
	ctx.stroke();
}

/** A gradient along [x0, y0, x1, y1], or between circles [x0, y0, r0, x1, y1, r1]; evenly spaced colours or [at, colour] pairs. */
export function blend(ctx, span, stops) {
	const gradient = span.length === 4 ? ctx.createLinearGradient(...span) : ctx.createRadialGradient(...span);
	stops.forEach((stop, i) => (Array.isArray(stop) ? gradient.addColorStop(...stop) : gradient.addColorStop(i / (stops.length - 1), stop)));
	return gradient;
}

/** Bold text, outlined when `edge` is given so it reads over anything. */
export function label(ctx, text, x, y, size, color, { align = 'left', base = 'alphabetic', edge, width = 0.16, style = '900', font = FONT, spacing = 0 } = {}) {
	ctx.font = `${style} ${size}px ${font}`;
	ctx.letterSpacing = `${spacing}px`;
	ctx.textAlign = align;
	ctx.textBaseline = base;
	if (edge) {
		ctx.lineJoin = 'round';
		ctx.strokeStyle = edge;
		ctx.lineWidth = size * width;
		ctx.strokeText(text, x, y);
	}
	ctx.fillStyle = color;
	ctx.fillText(text, x, y);
}
