// Every sound is synthesised. Silent until the first key or click.
import { KART, PLAYER } from './config.js';

export function createAudio() {
	let context, master, engine, screech, noise;
	let muted = false;

	function start() {
		if (context) return context.resume();
		context = new AudioContext();
		master = context.createGain();
		master.gain.value = muted ? 0 : 0.5;
		master.connect(context.destination);
		noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
		noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
		engine = loop(new OscillatorNode(context, { type: 'sawtooth' }), 'lowpass', 420);
		screech = loop(hiss(), 'bandpass', 2100);
		return undefined;
	}

	const hiss = () => new AudioBufferSourceNode(context, { buffer: noise, loop: true });

	function loop(source, type, frequency) {
		const filter = new BiquadFilterNode(context, { type, frequency });
		const gain = new GainNode(context, { gain: 0 });
		source.connect(filter).connect(gain).connect(master);
		source.start();
		return { source, filter, gain };
	}

	/** Slides `pitch` from one frequency to another while `gain` dies away, then stops the source. */
	function sweep(source, pitch, gain, from, to, seconds, volume, at) {
		pitch.setValueAtTime(from, at);
		pitch.exponentialRampToValueAtTime(to, at + seconds);
		gain.setValueAtTime(volume, at);
		gain.exponentialRampToValueAtTime(0.001, at + seconds);
		source.stop(at + seconds);
	}

	function tone(from, to, seconds, { type = 'triangle', volume = 0.3, delay = 0 } = {}) {
		const at = context.currentTime + delay;
		const node = new OscillatorNode(context, { type });
		const gain = new GainNode(context);
		node.connect(gain).connect(master);
		node.start(at);
		sweep(node, node.frequency, gain.gain, from, to, seconds, volume, at);
	}

	function whoosh(seconds, from, to, volume) {
		const { source, filter, gain } = loop(hiss(), 'bandpass', from);
		sweep(source, filter.frequency, gain.gain, from, to, seconds, volume, context.currentTime);
	}

	const chord = (notes, step, seconds) => notes.forEach((note, i) => tone(note, note, seconds, { delay: i * step, volume: 0.22 }));

	const VOICES = {
		beep: () => tone(440, 440, 0.18, { type: 'square', volume: 0.15 }),
		go: () => tone(880, 880, 0.5, { type: 'square', volume: 0.18 }),
		hop: () => tone(180, 320, 0.1),
		tier: (event) => tone(500 + event.tier * 220, 700 + event.tier * 300, 0.13, { volume: 0.2 }),
		miniturbo: (event) => whoosh(0.5 + event.tier * 0.2, 300, 1800 + event.tier * 900, 0.6),
		pad: () => whoosh(0.4, 500, 2600, 0.45),
		launch: () => whoosh(0.7, 300, 3000, 0.6),
		box: () => chord([660, 880, 1320], 0.05, 0.14),
		item: () => chord([880, 1175], 0.07, 0.2),
		use: () => whoosh(0.6, 400, 2400, 0.5),
		hit: () => {
			tone(190, 46, 0.35, { type: 'square', volume: 0.35 });
			whoosh(0.4, 1600, 200, 0.5);
		},
		blocked: () => chord([1320, 1760], 0.04, 0.3),
		gear: () => chord([1047, 1319, 1568], 0.05, 0.2),
		clunk: () => tone(120, 40, 0.4, { type: 'square', volume: 0.4 }),
		paw: () => tone(520, 760, 0.35, { type: 'sawtooth', volume: 0.14 }),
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
		follow(race, live) {
			if (!context) return;
			const kart = race.karts[PLAYER];
			const pace = kart.v / KART.topSpeed;
			const boost = kart.boostTime > 0 ? 1.25 : 1;
			const glide = (node, value) => node.setTargetAtTime(value, context.currentTime, 0.05);
			glide(engine.source.frequency, (52 + pace * 120) * boost);
			glide(engine.filter.frequency, 300 + pace * 900 * boost);
			glide(engine.gain.gain, live ? 0.1 + pace * 0.1 : 0);
			glide(screech.gain.gain, live && (kart.driftDir || kart.spinTimer > 0) ? 0.12 : 0);
		},
		play(events) {
			for (const event of context ? events : []) if (event.id === PLAYER || event.id === -1) VOICES[event.type]?.(event);
		},
	};
}
