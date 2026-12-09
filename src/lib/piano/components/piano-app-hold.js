/* notes:play { midi, hold: owner }: the keys that owner holds down, as a whole. Each call
   lets go of what's gone and presses what's new; a note in both sounds on, unstruck.
   The owner is anything with an identity (the element asking, or a string).
   Its keys are its own sources (hold:<n>:<midi>), so your fingers, the computer keys
   and a MIDI keyboard on the same key neither cut it nor get cut by it.
   holds: owner -> Set of midi; answers what that owner holds now */
export const holdIds = new Map();
let lastHoldId = 0;
const holdId = (owner) => {
	if (!holdIds.has(owner)) holdIds.set(owner, ++lastHoldId);
	return holdIds.get(owner);
};

export function holdNotes($l, holds, owner, midi = []) {
	const next = new Set(midi.map(Number).filter(Number.isInteger));
	const id = holdId(owner);
	for (const m of holds.get(owner) || []) if (!next.has(m)) $l.release(`hold:${id}:${m}`);
	// a key it still holds is left alone (press skips it); one let go of meanwhile sounds again
	for (const m of next) $l.playNote({ midi: m, source: `hold:${id}:${m}`, demo: true });
	if (!next.size) holdIds.delete(owner);
	next.size ? holds.set(owner, next) : holds.delete(owner);
	return next;
}
