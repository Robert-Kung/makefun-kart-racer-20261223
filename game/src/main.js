// Boot and the one loop: input each frame, the race in fixed 1/60 s steps, then one drawn frame.
// ?seed=N fixes the race; ?shot=cover|grid|items|finish stages a screenshot scene instead.
import { STEP } from './config.js';
import { CIRCUITS } from './tracks.js';
import { createRace, stepRace } from './state.js';
import { createInput } from './input.js';
import { createCamera, followCamera } from './projection.js';
import { createRenderer } from './renderer.js';
import { createScreens } from './screens.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';
import { loadArt } from './paint.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.2;
const RESULTS_DELAY = 2.4;

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const nextSeed = () => (Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296));

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const camera = createCamera();
const audio = createAudio();
const input = createInput(canvas);

let renderer = null;
let circuit = 0;
let cup = [0, 0, 0, 0, 0, 0];
let race = createRace({ circuit, seed: 7, autopilot: true });
let screen = 'title';

const screens = createScreens({ choose, start, resume: togglePause, restart: start, quit: toTitle, next: nextCircuit });

function show(name) {
	screen = name;
	screens.show(name);
}

/** Behind the title the six drivers race on by themselves. */
function toTitle() {
	race = createRace({ circuit, seed: 7, autopilot: true });
	camera.snap = true;
	cup = [0, 0, 0, 0, 0, 0];
	show('title');
}

function choose(index) {
	circuit = index;
	screens.markCircuit(index);
	if (screen === 'title') toTitle();
}

function start() {
	audio.start();
	race = createRace({ circuit, seed: nextSeed() });
	camera.snap = true;
	document.activeElement?.blur();
	show('race');
	status.textContent = `${CIRCUITS[circuit].name}. Three laps, six karts. You start last.`;
}

function nextCircuit() {
	if (circuit === CIRCUITS.length - 1) cup = [0, 0, 0, 0, 0, 0];
	choose((circuit + 1) % CIRCUITS.length);
	start();
}

function togglePause() {
	if (screen === 'race' && race.phase !== 'finished') show('paused');
	else if (screen === 'paused') show('race');
}

function showResults() {
	screens.fillResults(race, cup);
	show('results');
	status.textContent = document.getElementById('result-place').textContent;
}

/** Runs the queued presses; returns whether the item button was among them. */
function handleActions() {
	let item = false;
	for (const action of input.takeActions()) {
		if (action === 'mute') status.textContent = audio.toggleMute() ? 'Sound off.' : 'Sound on.';
		else if (action === 'pause') togglePause();
		else if (action === 'item') item = screen === 'race';
		else if (action === 'restart' && screen !== 'title') start();
		else if (action === 'confirm' && screen === 'title') start();
		else if (action === 'confirm' && screen === 'results') nextCircuit();
		else if (action === 'confirm' && screen === 'paused') togglePause();
		else if (action.startsWith('circuit') && screen === 'title') choose(Number(action.at(-1)));
	}
	return item;
}

function runGame() {
	let last = performance.now();
	let accumulator = 0;
	let item = false;

	function frame(now) {
		requestAnimationFrame(frame);
		const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
		last = now;
		item = handleActions() || item;
		if (screen !== 'paused') accumulator += elapsed;
		while (accumulator >= STEP) {
			accumulator -= STEP;
			stepRace(race, { ...input.controls(), item }, STEP);
			item = false;
			if (screen === 'race') audio.play(race.events);
		}
		audio.follow(race, screen === 'race');
		if (screen !== 'paused') followCamera(camera, race, elapsed);
		renderer.draw(race, camera, { hud: screen !== 'title' });
		if (screen === 'race' && race.phase === 'finished' && race.time > race.karts[0].finishTime + RESULTS_DELAY) showResults();
		if (screen === 'title' && race.phase === 'finished') toTitle();
	}
	requestAnimationFrame(frame);
}

function runShot(name) {
	const scene = stageShot(name, Number.isInteger(seedParam) ? seedParam : 1);
	race = scene.race;
	screens.show(null);
	if (scene.screen === 'results') showResults();
	followCamera(camera, race, STEP);
	renderer.draw(race, camera);
	requestAnimationFrame(() => {
		window.__shotReady = true;
	});
}

window.addEventListener('blur', () => screen === 'race' && togglePause());
/** Read-only view of the running game, for the browser tests. */
window.__terracotta = { get race() { return race; }, get screen() { return screen; } };

renderer = createRenderer(canvas, await loadArt());
screens.markCircuit(circuit);
if (params.has('shot')) runShot(params.get('shot'));
else {
	show('title');
	runGame();
}
