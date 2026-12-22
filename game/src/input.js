// Keyboard and mouse. Held keys become steering, throttle and drift; single presses are queued as
// named actions and taken once by the loop, so none is lost between frames or counted twice.

const HELD = {
	ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'gas', KeyW: 'gas',
	ArrowDown: 'brake', KeyS: 'brake', Space: 'drift', ShiftLeft: 'drift', ShiftRight: 'drift',
};
const PRESSED = {
	KeyE: 'item', KeyF: 'item', KeyX: 'item', KeyR: 'restart', KeyM: 'mute', KeyP: 'pause', Escape: 'pause',
	Enter: 'confirm', Digit1: 'circuit0', Digit2: 'circuit1', Digit3: 'circuit2',
};

export function createInput(canvas) {
	const held = new Map();
	let actions = [];

	window.addEventListener('keydown', (event) => {
		if (event.ctrlKey || event.metaKey || event.altKey) return;
		// A focused button keeps its own Enter and Space.
		if (event.target instanceof HTMLButtonElement && (event.code === 'Enter' || event.code === 'Space')) return;
		const hold = HELD[event.code];
		const press = PRESSED[event.code];
		if (!hold && !press) return;
		event.preventDefault();
		if (hold) held.set(event.code, hold);
		else if (!event.repeat) actions.push(press);
	});
	window.addEventListener('keyup', (event) => held.delete(event.code));
	window.addEventListener('blur', () => held.clear());
	canvas.addEventListener('pointerdown', () => actions.push('item'));

	return {
		/** The controls for one simulation step, item presses aside. */
		controls() {
			const on = new Set(held.values());
			return { throttle: on.has('gas'), brake: on.has('brake'), steer: (on.has('right') ? 1 : 0) - (on.has('left') ? 1 : 0), drift: on.has('drift'), item: false };
		},
		takeActions() {
			const taken = actions;
			actions = [];
			return taken;
		},
	};
}
