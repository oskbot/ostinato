/*
  Drill timing and step spacing on the shared transport.
  Pure ES module (no DOM), testable in Node with npx ava via fake clocks.

  - stepsForGap(gapMs): maps legacy ms gaps (e.g. 280/350 -> 1 beat, 120 -> 16th)
    to transport steps (4 steps = 1 beat).
  (the phrase player itself is player.phrase in player.js)
  - scheduleNextBeat(transport, fn): runs fn on the next downbeat when transport
    is running, else after 1 beat at transport.bpm (used by <quest-practice>).
  - afterBeats(transport, count, fn): runs fn after count beats on transport
    (used by <ear-quiz> chord comparisons).
*/

export function stepsForGap(gap = 0) {
	const g = Number(gap) || 0;
	if (g <= 0) return 0;
	if (g <= 150) return 1; // 16th note (e.g. ear-quiz flourish)
	if (g <= 220) return 2; // 8th note
	return 4; // quarter note = 1 beat (scales, arpeggios, one-by-one)
}

export function scheduleNextBeat(transport, fn, { downbeat = true, setTimeout: setT = globalThis.setTimeout, clearTimeout: clearT = globalThis.clearTimeout, perfNow = () => (typeof performance !== "undefined" ? performance.now() : 0) } = {}) {
	if (transport.running && !transport.muted) {
		let tid = null;
		const unsub = transport.onStep((_n, t, _dur, info) => {
			if (!info.onBeat) return;
			if (downbeat && info.beat !== 0) return;
			unsub();
			const delay = Math.max(0, transport.perfOf(t) - perfNow());
			if (delay <= 1) fn(t, info);
			else tid = setT(() => ((tid = null), fn(t, info)), delay);
		});
		return () => {
			unsub();
			if (tid != null) clearT(tid);
		};
	}
	const tid = setT(() => fn(transport.audibleAt(), null), Math.round(60000 / transport.bpm));
	return () => clearT(tid);
}

export function afterBeats(transport, count, fn, { setTimeout: setT = globalThis.setTimeout, clearTimeout: clearT = globalThis.clearTimeout, perfNow = () => (typeof performance !== "undefined" ? performance.now() : 0) } = {}) {
	const beats = Math.max(1, Math.round(count));
	if (transport.running && !transport.muted) {
		let left = beats;
		let tid = null;
		const unsub = transport.onStep((_n, t, _dur, info) => {
			if (!info.onBeat) return;
			if (--left > 0) return;
			unsub();
			const delay = Math.max(0, transport.perfOf(t) - perfNow());
			if (delay <= 1) fn(t, info);
			else tid = setT(() => ((tid = null), fn(t, info)), delay);
		});
		return () => {
			unsub();
			if (tid != null) clearT(tid);
		};
	}
	const tid = setT(() => fn(transport.audibleAt(), null), Math.round(beats * (60000 / transport.bpm)));
	return () => clearT(tid);
}
