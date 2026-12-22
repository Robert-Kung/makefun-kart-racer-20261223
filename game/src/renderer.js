// One frame, back to front: backdrop, road, paint on the road, depth-sorted sprites, effects, HUD.
import { buildView } from './projection.js';
import { drawBackdrop, paintPanorama } from './backdrop.js';
import { collectScenery, drawBelowRoad, drawMarkings, drawTrack } from './render-world.js';
import { collectRacers, drawSkids } from './render-karts.js';
import { drawEffects } from './effects.js';
import { drawHud } from './hud.js';
import { THEMES, plantScenery } from './themes.js';
import { gridSlot } from './state.js';

const SLOTS = [0, 1, 2, 3, 4, 5].map(gridSlot);

export function createRenderer(canvas, art) {
	const ctx = canvas.getContext('2d', { alpha: false });
	const sets = new Map();
	let width = 0;
	let height = 0;

	function resize() {
		const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
		width = window.innerWidth;
		height = window.innerHeight;
		canvas.width = Math.round(width * ratio);
		canvas.height = Math.round(height * ratio);
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
		ctx.imageSmoothingQuality = 'high';
	}

	function setFor(track) {
		if (!sets.has(track.id)) sets.set(track.id, { theme: THEMES[track.id], panorama: paintPanorama(THEMES[track.id]), props: plantScenery(track) });
		return sets.get(track.id);
	}

	/** A sprite whose foot is behind a crest shows only what clears the crest. */
	function drawSprite(sprite) {
		const { at } = sprite;
		const hidden = at.y > at.clip + 3;
		if (hidden) {
			ctx.save();
			ctx.beginPath();
			ctx.rect(0, -height, width, height + at.clip);
			ctx.clip();
		}
		sprite.draw(ctx, at);
		if (hidden) ctx.restore();
	}

	function draw(race, camera, { hud = true } = {}) {
		const { theme, panorama, props } = setFor(race.track);
		const view = buildView(race, camera, width, height);
		drawBackdrop(ctx, view, theme, panorama);
		drawBelowRoad(ctx, view, props, art);
		drawTrack(ctx, view, theme);
		drawMarkings(ctx, view, SLOTS, props);
		drawSkids(ctx, view, race);
		const sprites = [];
		collectScenery(sprites, view, theme, props, art);
		collectRacers(sprites, view, race, art);
		sprites.sort((a, b) => b.z - a.z).forEach(drawSprite);
		drawEffects(ctx, view, race);
		if (hud) drawHud(ctx, view, race, art);
	}

	window.addEventListener('resize', resize);
	resize();
	return { draw };
}
