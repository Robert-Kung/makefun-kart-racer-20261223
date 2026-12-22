// Every sound is synthesised: an engine that follows speed, tyre screech, turbo whoosh, item chimes,
// countdown beeps, the spin thud and a finishing fanfare. Silent until the first key or click.
import { KART, PLAYER } from './config.js';

export function createAudio() {
	let context = null;
	let master = null;
	let engine = null;
	let screech = null;
	let noise = null;
	let muted = false;

	function start() {
		if (context) {
			context.resume();
			return;
		}
		if (!window.AudioContext) return;
		context = new AudioContext();
		master = context.createGain();
		master.gain.value = muted ? 0 : 0.5;
		master.connect(context.destination);
		noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
		const data = noise.getChannelData(0);
		for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
		engine = loop(oscillator('sawtooth', 60), 'lowpass', 420);
		screech = loop(noiseSource(true), 'bandpass', 2100);
	}

	function oscillator(type, frequency) {
		const node = context.createOscillator();
		node.type = type;
		node.frequency.value = frequency;
		return node;
	}

	function noiseSource(looped) {
		const node = context.createBufferSource();
		node.buffer = noise;
		node.loop = looped;
		return node;
	}

	function loop(source, type, frequency) {
		const filter = context.createBiquadFilter();
		const gain = context.createGain();
		filter.type = type;
		filter.frequency.value = frequency;
		gain.gain.value = 0;
		source.connect(filter).connect(gain).connect(master);
		source.start();
		return { source, filter, gain };
	}

	function tone(from, to, seconds, { type = 'triangle', volume = 0.3, delay = 0 } = {}) {
		if (!context) return;
		const at = context.currentTime + delay;
		const node = oscillator(type, from);
		const gain = context.createGain();
		node.frequency.setValueAtTime(from, at);
		node.frequency.exponentialRampToValueAtTime(to, at + seconds);
		gain.gain.setValueAtTime(volume, at);
		gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
		node.connect(gain).connect(master);
		node.start(at);
		node.stop(at + seconds);
	}

	function whoosh(seconds, from, to, volume) {
		if (!context) return;
		const at = context.currentTime;
		const { source, filter, gain } = loop(noiseSource(true), 'bandpass', from);
		filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
		gain.gain.setValueAtTime(volume, at);
		gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
		source.stop(at + seconds);
	}

	const chord = (notes, step, seconds) => notes.forEach((note, i) => tone(note, note, seconds, { delay: i * step, volume: 0.22 }));

	const VOICES = {
		beep: () => tone(440, 440, 0.18, { type: 'square', volume: 0.15 }),
		go: () => tone(880, 880, 0.5, { type: 'square', volume: 0.18 }),
		hop: () => tone(180, 320, 0.1),
		tier: (event) => tone(500 + event.tier * 220, 700 + event.tier * 300, 0.13, { volume: 0.2 }),
		miniturbo: (event) => whoosh(0.5 + event.tier * 0.2, 300, 1800 + event.tier * 900, 0.6),
		pad: () => whoosh(0.4, 500, 2600, 0.45),
		draft: () => whoosh(0.8, 700, 1500, 0.35),
		launch: () => whoosh(0.7, 300, 3000, 0.6),
		box: () => chord([660, 880, 1320], 0.05, 0.14),
		item: () => chord([880, 1175], 0.07, 0.2),
		use: () => whoosh(0.6, 400, 2400, 0.5),
		hit: () => {
			tone(190, 46, 0.35, { type: 'square', volume: 0.35 });
			whoosh(0.4, 1600, 200, 0.5);
		},
		blocked: () => chord([1320, 1760], 0.04, 0.3),
		shortcut: () => chord([523, 784], 0.08, 0.2),
		lap: () => chord([523, 659, 784], 0.09, 0.25),
		finish: () => chord([523, 659, 784, 1047, 784, 1047, 1319], 0.13, 0.45),
	};

	return {
		start,
		toggleMute() {
			muted = !muted;
			if (master) master.gain.value = muted ? 0 : 0.5;
			return muted;
		},
		/** Follows the player's kart each frame; `live` is false on menus and pause. */
		follow(race, live) {
			if (!context) return;
			const kart = race.karts[PLAYER];
			const at = context.currentTime;
			const pace = kart.v / KART.topSpeed;
			const boost = kart.boostTime > 0 ? 1.25 : 1;
			engine.source.frequency.setTargetAtTime((52 + pace * 120) * boost, at, 0.05);
			engine.filter.frequency.setTargetAtTime(300 + pace * 900 * boost, at, 0.05);
			engine.gain.gain.setTargetAtTime(live ? 0.1 + pace * 0.1 : 0, at, 0.08);
			screech.gain.gain.setTargetAtTime(live && (kart.driftDir || kart.spinTimer > 0) ? 0.12 : 0, at, 0.04);
		},
		play(events) {
			for (const event of events) if (event.id === PLAYER || event.id === -1) VOICES[event.type]?.(event);
		},
	};
}
