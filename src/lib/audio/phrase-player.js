/*
  Beat-synced phrase playback and drill timing on the shared transport.
  Pure ES module (no DOM), testable in Node with npx ava via fake clocks.

  - stepsForGap(gapMs): maps legacy ms gaps (e.g. 280/350 -> 1 beat, 120 -> 16th)
    to transport steps (4 steps = 1 beat).
  - createPhrasePlayer(transport): plays one-shot or looped note sequences
    aligned to transport beats, following mid-phrase tempo changes with zero drift.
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

export function createPhrasePlayer(transport, { setTimeout: setT = globalThis.setTimeout, clearTimeout: clearT = globalThis.clearTimeout, perfNow = () => (typeof performance !== "undefined" ? performance.now() : 0) } = {}) {
	let unsub = null;
	let ownStart = false;
	const timers = new Set();
	const active = new Map(); // key -> { midi, idx, onNoteOff }

	const schedule = (ms, fn) => {
		if (ms <= 1) return fn();
		const id = setT(() => {
			timers.delete(id);
			fn();
		}, ms);
		timers.add(id);
		return id;
	};

	const stop = () => {
		if (unsub) {
			unsub();
			unsub = null;
		}
		for (const id of timers) clearT(id);
		timers.clear();
		for (const [k, item] of active) {
			item.onNoteOff?.(item.midi, item.idx);
			active.delete(k);
		}
		if (ownStart) {
			ownStart = false;
			transport.stop("phrase");
		}
	};

	const play = ({ midi = [], gap = 0, duration = 1400, loop = false, stepSteps = null } = {}, { onNoteOn, onNoteOff, onDone } = {}) => {
		if (!midi.length) return;
		const perNote = stepSteps != null ? stepSteps : stepsForGap(gap);

		// simultaneous one-shot chord/note: play immediately without cutting overlapping one-shots (e.g. polyphonic scratch replay)
		if (perNote === 0 && !loop) {
			const now = transport.audibleAt();
			const tag = `${Date.now()}:${Math.random()}`;
			midi.forEach((m, i) => {
				const k = `${tag}:${i}`;
				active.set(k, { midi: m, idx: i, onNoteOff });
				onNoteOn?.(m, i, now, null);
				schedule(duration, () => {
					if (!active.has(k)) return;
					active.delete(k);
					onNoteOff?.(m, i, now + duration / 1000, null);
				});
			});
			schedule(duration, () => onDone?.());
			return;
		}
		stop();

		let startStep = null;
		let seqId = 0;

		const fireNote = (m, idx, t, info, gateMs) => {
			const delayMs = Math.max(0, transport.perfOf(t) - perfNow());
			const k = `${++seqId}:${idx}`;
			schedule(delayMs, () => {
				active.set(k, { midi: m, idx, onNoteOff });
				onNoteOn?.(m, idx, t, info);
			});
			schedule(delayMs + gateMs, () => {
				if (!active.has(k)) return;
				active.delete(k);
				onNoteOff?.(m, idx, t + gateMs / 1000, info);
			});
			return delayMs + gateMs;
		};

		const onStep = (n, t, _dur, info) => {
			const spb = transport.stepsPerBeat;
			const barSteps = info.beats * spb;
			const beatMs = 60000 / info.bpm;

			// simultaneous looped chord: fire all notes on each bar's beat 1 (or first beat)
			if (perNote === 0) {
				if (startStep === null) {
					if (!info.onBeat) return;
					startStep = n;
				}
				if ((n - startStep) % barSteps !== 0) return;
				const gateMs = Math.max(150, Math.round(barSteps * (beatMs / spb) * 0.9));
				midi.forEach((m, i) => fireNote(m, i, t, info, gateMs));
				return;
			}

			// timed sequence: align start to next beat (for >=1 beat spacing) or subdivision
			if (startStep === null) {
				const align = perNote >= spb ? spb : perNote;
				if (((n % align) + align) % align !== 0) return;
				startStep = n;
			}
			const offset = n - startStep;
			if (offset < 0 || offset % perNote !== 0) return;
			const slot = offset / perNote;
			const gateMs = Math.max(80, Math.round(perNote * (beatMs / spb) * 0.9));

			if (loop) {
				const loopSteps = Math.max(barSteps, Math.ceil((midi.length * perNote) / barSteps) * barSteps);
				const loopSlots = loopSteps / perNote;
				const idx = slot % loopSlots;
				if (idx < midi.length) fireNote(midi[idx], idx, t, info, gateMs);
				return;
			}

			if (slot < midi.length) {
				const endMs = fireNote(midi[slot], slot, t, info, gateMs);
				if (slot === midi.length - 1) {
					if (unsub) {
						unsub();
						unsub = null;
					}
					schedule(endMs, () => {
						if (ownStart) {
							ownStart = false;
							transport.stop("phrase");
						}
						onDone?.();
					});
				}
			}
		};

		unsub = transport.onStep(onStep);
		if (!transport.running) {
			ownStart = true;
			transport.start({ owner: "phrase", lead: 0.02 });
		}
	};

	return { play, stop };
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
