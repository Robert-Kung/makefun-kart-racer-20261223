// The HTML pages over the canvas: title with circuit choice, pause, and the results card.
import { PLAYER, formatTime, ordinal } from './config.js';
import { CIRCUITS } from './tracks.js';
import { awardPoints, standings } from './state.js';

const byId = (id) => document.getElementById(id);

export function createScreens(handlers) {
	const pages = { title: byId('title'), paused: byId('pause'), results: byId('results') };
	const cards = byId('circuits');
	CIRCUITS.forEach((circuit, index) => {
		const button = document.createElement('button');
		button.className = 'circuit';
		button.id = `circuit-${circuit.id}`;
		button.innerHTML = `<img src="./art/${circuit.crest}.svg" alt=""><b>${index + 1}. ${circuit.name}</b><span>${circuit.blurb}</span>`;
		button.addEventListener('click', () => handlers.choose(index));
		cards.append(button);
	});
	const wire = { 'start-race': 'start', resume: 'resume', 'restart-race': 'restart', 'quit-race': 'quit', 'race-again': 'restart', 'next-circuit': 'next' };
	for (const [id, action] of Object.entries(wire)) byId(id).addEventListener('click', () => handlers[action]());

	/** Shows one page, or none during a race. */
	function show(name) {
		for (const [key, page] of Object.entries(pages)) page.hidden = key !== name;
	}

	function markCircuit(index) {
		[...cards.children].forEach((card, i) => card.setAttribute('aria-pressed', String(i === index)));
	}

	function fillResults(race, cup) {
		const rows = standings(race);
		const kart = race.karts[PLAYER];
		awardPoints(cup, race);
		byId('result-place').textContent = `${ordinal(kart.place)} PLACE`;
		byId('result-circuit').textContent = race.track.name;
		byId('result-trophy').src = kart.place === 1 ? './art/trophy-gold.svg' : './art/flag-checkered.svg';
		byId('result-rows').innerHTML = rows.map((row) => {
			const time = row.place === 1 ? formatTime(row.time) : `+${(row.time - rows[0].time).toFixed(2)}`;
			return `<tr class="${row.id === PLAYER ? 'mine' : ''}"><td>${row.place}</td><td><i style="background:${row.racer.color}">${row.racer.number}</i>${row.racer.driver}</td><td>${time}</td><td>+${row.points}</td><td>${cup[row.id]}</td></tr>`;
		}).join('');
		const best = Math.min(...kart.splits);
		byId('result-splits').innerHTML = kart.splits.map((split, i) => `<li class="${split === best ? 'best' : ''}"><small>LAP ${i + 1}</small>${formatTime(split)}</li>`).join('');
		byId('result-stats').innerHTML = [['Drift boosts', kart.turbos], ['Shortcuts', kart.cuts], ['Items used', kart.itemsUsed]].map(([name, value]) => `<li><b>${value}</b>${value === 1 ? name.replace(/s\b/, '') : name}</li>`).join('');
	}

	return { show, markCircuit, fillResults };
}
