// The HTML pages over the canvas: title, pause, and the results card.
import { PLAYER, formatTime, ordinal } from './config.js';
import { scoreCup } from './state.js';
import { CIRCUITS } from './three-giant-workbenches.js';

const byId = (id) => document.getElementById(id);

export function createScreens(handlers) {
	const pages = { title: byId('title'), paused: byId('pause'), results: byId('results') };
	const wire = { 'start-race': 'start', resume: 'resume', 'restart-race': 'restart', 'quit-race': 'quit', 'race-again': 'restart', 'next-circuit': 'next' };
	for (const [id, action] of Object.entries(wire)) byId(id).addEventListener('click', () => handlers[action]());

	const picks = [...document.querySelectorAll('.circuits button')];
	picks.forEach((button, i) => button.addEventListener('click', () => {
		handlers.pick(i);
		byId('start-race').focus();
	}));
	const mark = (index) => picks.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));

	function show(name) {
		for (const [key, page] of Object.entries(pages)) page.hidden = key !== name;
	}

	function fillResults(race) {
		const rows = scoreCup(race);
		const kart = race.karts[PLAYER];
		byId('result-place').textContent = `${ordinal(kart.place)} PLACE`;
		byId('result-circuit').textContent = `${race.track.name} · CIRCUIT ${race.track.index + 1} OF ${CIRCUITS.length}`;
		byId('result-rows').innerHTML = rows.map((row) => {
			const time = row.place === 1 ? formatTime(row.time) : `+${(row.time - rows[0].time).toFixed(2)}`;
			return `<tr class="${row.id === PLAYER ? 'mine' : ''}"><td>${row.place}</td><td><i style="background:${row.racer.color}">${row.racer.number}</i>${row.racer.driver}</td><td>${time}</td><td>+${row.points}</td><td>${row.cup}</td></tr>`;
		}).join('');
		const champion = rows.reduce((a, b) => (b.cup > a.cup ? b : a));
		const done = Object.keys(race.cup).length;
		byId('result-cup').textContent = done === CIRCUITS.length ? `${champion.racer.driver.toUpperCase()} WINS THE GRAND PRIX CUP!` : `GRAND PRIX CUP · ${done} OF ${CIRCUITS.length} RACED`;
		byId('next-circuit').textContent = done === CIRCUITS.length ? 'NEW CUP' : 'NEXT CIRCUIT';
		const best = Math.min(...kart.splits);
		byId('result-splits').innerHTML = kart.splits.map((split, i) => `<li class="${split === best ? 'best' : ''}"><small>LAP ${i + 1}</small>${formatTime(split)}</li>`).join('');
		byId('result-stats').innerHTML = [['Drift boosts', kart.turbos], ['Shortcuts', kart.cuts], ['Items used', kart.itemsUsed]].map(([name, value]) => `<li><b>${value}</b>${value === 1 ? name.replace(/s\b/, '') : name}</li>`).join('');
	}

	function sound(muted) {
		byId('muted').hidden = !muted;
		byId('sound-line').textContent = `SOUND: ${muted ? 'MUTED' : 'ON'}`;
		return muted ? 'Sound off.' : 'Sound on.';
	}

	return { show, mark, fillResults, sound };
}
