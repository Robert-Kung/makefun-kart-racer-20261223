// Boot and the one loop: input, fixed 1/60 s race steps, one drawn frame. ?seed=N fixes the race; ?shot=cover|grid|items|finish stages a screenshot.
import { ITEM_IDS, STEP } from './config.js';
import { createRace, stepRace } from './state.js';
import { createInput } from './input.js';
import { createScene } from './scene3d.js';
import { drawHud } from './hud.js';
import { loadDrawings } from './textures3d.js';
import { createScreens } from './screens.js';
import { CIRCUITS } from './tracks3d.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const ART = ['studio', 'loft', 'road-blueprint', 'road-dial', 'maple', 'walnut', 'sheet-desk', 'watch-dial', 'set-square', 'crate', 'chevrons', 'fur', 'pages', 'steam', ...ITEM_IDS.map((id) => `item-${id}`)];
const MAX_FRAME = 0.2;
const RESULTS_DELAY = 2.4;
/** Below this rate the picture is softened, a notch every couple of seconds. */
const SLOW_FPS = 40;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const nextSeed = () => (Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296));

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const overlay = document.getElementById('hud');
const hud = overlay.getContext('2d');
const audio = createAudio();
const input = createInput(canvas);

let circuit = 0;
let screen = 'title';
let race = createRace({ seed: 7, autopilot: true });
const [art, view] = await loadDrawings(ART).then((drawings) => [drawings, createScene(canvas)]).catch((error) => {
	document.body.append('WINDUP GP could not start. It needs a browser with WebGL 2.');
	throw error;
});

const screens = createScreens({ start, resume: togglePause, restart: start, quit: toTitle, pick, next: () => {
	circuit = (circuit + 1) % CIRCUITS.length;
	start();
} });

function show(name) {
	screen = name;
	screens.show(name);
}

function toTitle() {
	race = createRace({ circuit, seed: 7, autopilot: true });
	view.reset();
	screens.mark(circuit);
	show('title');
}

/** Chooses a circuit on the title page, where karts are already lapping it. */
function pick(index) {
	circuit = index;
	toTitle();
	status.textContent = `${CIRCUITS[index].name} chosen.`;
}

function start() {
	audio.start();
	race = createRace({ circuit, seed: nextSeed() });
	view.reset();
	document.activeElement?.blur();
	show('race');
	status.textContent = `${race.track.name}. Three laps, six karts. You start last.`;
}

function togglePause() {
	if (screen === 'race' && race.phase !== 'finished') show('paused');
	else if (screen === 'paused') show('race');
}

function showResults() {
	screens.fillResults(race);
	show('results');
	status.textContent = document.getElementById('result-place').textContent;
}

function handleActions() {
	let item = false;
	for (const action of input.takeActions()) {
		if (action.startsWith('circuit') && screen === 'title') pick(Number(action.at(-1)));
		else if (action === 'mute') status.textContent = audio.toggleMute() ? 'Sound off.' : 'Sound on.';
		else if (action === 'pause') togglePause();
		else if (action === 'item') item = screen === 'race';
		else if (action === 'confirm' && screen === 'paused') togglePause();
		else if (action === 'confirm' && screen === 'results') document.getElementById('next-circuit').click();
		else if (action === (screen === 'title' ? 'confirm' : 'restart')) start();
	}
	return item;
}

function sizeHud() {
	const ratio = Math.min(window.devicePixelRatio || 1, 2);
	overlay.width = Math.round(window.innerWidth * ratio);
	overlay.height = Math.round(window.innerHeight * ratio);
}

function drawFrame() {
	view.draw(race);
	if (screen === 'title') hud.clearRect(0, 0, overlay.width, overlay.height);
	else drawHud(hud, race, art);
}

function runGame() {
	let frames = 0;
	let since = performance.now();
	let last = performance.now();
	let accumulator = 0;
	let item = false;

	function frame(now) {
		requestAnimationFrame(frame);
		// A hidden tab or a bench being built is no sign of a slow card.
		if (now - last > 500) [frames, since] = [0, now];
		const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
		last = now;
		item = handleActions() || item;
		if (screen !== 'paused') accumulator += elapsed;
		while (accumulator >= STEP) {
			accumulator -= STEP;
			stepRace(race, { ...input.controls(), item }, STEP);
			view.step(race, STEP);
			item = false;
			if (screen === 'race') audio.play(race.events);
		}
		audio.follow(race, screen === 'race');
		if (screen !== 'paused') view.follow(race, elapsed);
		drawFrame();
		frames += 1;
		if (now - since > 2000) {
			if ((frames * 1000) / (now - since) < SLOW_FPS) view.easeOff();
			frames = 0;
			since = now;
		}
		if (screen === 'race' && race.phase === 'finished' && race.time > race.karts[0].finishTime + RESULTS_DELAY) showResults();
		if (screen === 'title' && race.phase === 'finished') toTitle();
	}
	requestAnimationFrame(frame);
}

function runShot(name) {
	screen = 'race';
	race = stageShot(name, Number.isInteger(seedParam) ? seedParam : 1, view.step);
	screens.show(null);
	if (race.phase === 'finished') screens.fillResults(race), screens.show('results');
	view.follow(race, STEP);
	drawFrame();
	requestAnimationFrame(() => {
		drawFrame();
		window.__shotReady = true;
	});
}

window.addEventListener('resize', sizeHud);
window.addEventListener('blur', () => screen === 'race' && togglePause());
window.__windup = { get race() { return race; }, get screen() { return screen; }, view };

sizeHud();
if (params.has('shot')) runShot(params.get('shot'));
else {
	toTitle();
	runGame();
}
