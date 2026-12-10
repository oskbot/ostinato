/*
  One player: plays a project, tracks of clips, on the shared transport.
  Pure ES module like transport.js: createPlayer({ transport, chain }) takes the transport and
  a sound chain, so every timing rule is tested in Node with npx ava.

  project  { bpm, beats, stepsPerBeat, swing, len, tracks }
    stepsPerBeat  may be a fraction (a clip's steps / beats); the transport gets it rounded,
                  a note's length is counted on it as given
    len           steps in one pass of the whole (optional): onPass fires on each pass's first step
    once          true: nothing sounds from step len on, and onPass fires only at step 0
    count         { first: [drum key, level], rest: [...] } a drum for each beat of the count-in
                  (play's countIn: beats), the first beat's on first; onCount(beat, t) tells each
    tracks        [{ program, drums, muted, level = 1, gate = 0.95, min = 0 (s, the shortest note),
                     clips: [{ len, notes: [{ step, len, midi, vel }] }] }]
                  each clip loops on its own length (len, in steps), from the first downbeat;
                  a step may be fractional: free timing, the note that far into its step

  play(project, { owner, countIn, countInClick, lead, quiet, fade, onPass, onNote, onCount }) -> stop: sets the transport
    to the project's tempo and metre, schedules every unmuted track's notes ahead on the audio
    clock and starts the transport as owner (countIn: beats). quiet: set nothing on the transport
    (the caller has). fade: false lets what's sounding ring on at stop; a number is its time
    constant in s (0.03 by default). reverb: a send of this much into <piano-audio>'s reverb, set
    the first time owner sounds (the band's 0.15).
    onPass(t, n): a pass begins at audio time t; onNote(note, track, t, dur): a note was scheduled;
    onStep(n, t, info): every step from the downbeat on, after its notes (a view's cues)
    ride: a clock already running is joined where it is (steps counted from there), never set,
    started or stopped; else the project starts it. sink(note, track, at, dur, level): the notes go
    there instead of the GM engine (the dock's keys). onEnd(t): a once project has played through
    (it lets go of the clock it started)
  hit(owner, { drum | note: [program, midi], level, dur, delay, reverb }) one sound now (delay s from
    now), on owner's output (a pad, a drum step tapped)
  update(owner, project)  what plays changes, mid-play, without a restart (a layer added)
  stop(owner)  stops what it plays for owner (and the transport, if owner holds it); the sound
    fades out over 30 ms unless play said fade: false

  chain(owner, { reverb }) -> { sound: { note(program, midi, t, dur, level), drum(key, t, level) }, open(), close(tau) }
    one output per owner: open() lets it sound, close(tau) fades it out

  The browser singleton `player` plays through <piano-audio> (its gain, effects and limiter).
*/
import { engine } from "../band/sounds.js";
import { transport as shared } from "./transport.js";
import { VEL } from "../music/clip.js";
import { stepsForGap } from "./phrase-player.js";
import { hitsAt } from "../music/patterns.js";
import { say as sayState, DOCK } from "./player-state.js";

/* a bar of a pulse played once: drum rows (hitsAt) or, without rows, a click on each beat (76 high on one, 77 after);
   the project plays `bars` of it, and a count-in bar of woodblock (the same keys) before */
export const tapProject = (rows, beats, bars) => {
	const S = beats * 4;
	const notes = [];
	for (let i = 0; i < S; i++) {
		if (rows) for (const h of hitsAt(rows, i)) notes.push({ step: i, len: 1, midi: h.key, vel: h.level * 127 });
		else if (i % 4 === 0) notes.push({ step: i, len: 1, midi: i ? 77 : 76, vel: (i ? 0.55 : 0.85) * 127 });
	}
	return { bpm: 0, beats, stepsPerBeat: 4, len: bars * S, once: true, count: { first: [76, 0.85], rest: [77, 0.55] }, tracks: [{ drums: true, clips: [{ len: S, notes }] }] };
};

/* the notes of each clip by the step they start in, the clip's length beside them */
const lanes = (project) =>
	project.tracks
		.filter((t) => !t.muted)
		.flatMap((t) => (t.clips || []).filter((c) => c.len > 0 && c.notes?.length).map((c) => ({ t, len: c.len, byStep: Map.groupBy(c.notes, (n) => Math.floor(n.step)) })));

export function createPlayer({ transport, chain, say = sayState, setTimeout: setT = globalThis.setTimeout, clearTimeout: clearT = globalThis.clearTimeout, perfNow = () => (typeof performance !== "undefined" ? performance.now() : 0) }) {
	const playing = new Map(); // owner -> { un, parts }
	const opened = new Set(); // owners that have sounded: theirs to fade
	const fades = new Map(); // owner -> its fade's time constant (s), or false: it rings on at stop

	const stop = (owner) => {
		const was = playing.get(owner);
		was?.un();
		playing.delete(owner);
		if (was?.state) say({ ...was.state, owner, playing: false });
		transport.stop(owner);
		const fade = fades.get(owner) ?? 0.03;
		if (opened.has(owner) && fade !== false) chain(owner).close(fade);
	};

	const update = (owner, project) => {
		const p = playing.get(owner);
		if (p) p.parts = lanes(project);
	};

	const play = (project, { owner = "player", countIn = 0, countInClick, lead = 0.08, quiet = false, fade = true, reverb = 0, ride = false, sink = null, onPass = null, onNote = null, onCount = null, onStep = null, onEnd = null, state = null } = {}) => {
		playing.get(owner)?.un();
		playing.delete(owner);
		// a sink takes the notes instead of the GM engine (the dock's keys); else owner's own output
		const out = sink ? null : chain(owner, { reverb });
		if (out) {
			out.open();
			opened.add(owner);
		}
		fades.set(owner, fade === true ? 0.03 : fade);
		// ride: a clock already running is joined, never started or stopped (its tempo is the project's)
		const riding = ride && transport.running;
		if (!quiet && !riding) {
			transport.setBpm(project.bpm);
			transport.setBeats(project.beats);
			transport.setStepsPerBeat(Math.max(1, Math.round(project.stepsPerBeat)));
			transport.setSwing(project.swing ?? 0.5);
		}
		const perBeat = project.stepsPerBeat;
		const whole = project.len;
		// state: { label, project, by } says it is a loop that shows as one (the header's stop, the dock's): player:state, once, on play and on stop
		const p = { parts: lanes(project), state: state && { looping: true, ...state } };
		let base = riding ? null : 0; // the transport's step that is this project's first
		p.un = transport.onStep((step, t, _dur, info) => {
			if (base == null) base = step;
			const n = step - base;
			if (n < 0) {
				// a count-in beat: the step that starts it
				if (!project.count || !countIn || (n + countIn * perBeat) % perBeat) return;
				const beat = (n + countIn * perBeat) / perBeat;
				const [key, level] = beat ? project.count.rest : project.count.first;
				out?.sound.drum(key, t, level);
				onCount?.(beat, t);
				return;
			}
			if (project.once && whole && n >= whole) {
				// played once through: let go (of the clock too, if it was ours) and say so
				if (onEnd && !p.ended) {
					p.ended = true;
					p.un();
					playing.delete(owner);
					if (!riding) transport.stop(owner);
					onEnd(t);
				}
				return;
			}
			if (whole && (project.once ? n === 0 : n % whole === 0)) onPass?.(t, n);
			const sec = 60 / info.bpm / perBeat;
			for (const { t: track, len, byStep } of p.parts)
				for (const note of byStep.get(n % len) || []) {
					const at = t + (note.step - Math.floor(note.step)) * sec;
					const level = ((note.vel ?? VEL) / 127) * (track.level ?? 1);
					const dur = Math.max(track.min ?? 0, note.len * sec * (track.gate ?? 0.95));
					if (sink) sink(note, track, at, dur, level);
					else if (track.drums) out.sound.drum(note.midi, at, level);
					else out.sound.note(track.program ?? 0, note.midi, at, dur, level);
					onNote?.(note, track, at, dur);
				}
			onStep?.(n, t, info);
		});
		playing.set(owner, p);
		if (p.state) say({ ...p.state, owner, playing: true });
		if (!riding) transport.start({ owner, countIn, lead, ...(countInClick === undefined ? {} : { countInClick }) });
		return () => stop(owner);
	};

	/* one sound now, on owner's output: a pad's own */
	const hit = (owner, { drum = null, note = null, level = 1, dur = 0.3, delay = 0, reverb = 0 } = {}) => {
		const out = chain(owner, { reverb });
		out.open();
		opened.add(owner);
		const t = (out.now?.() ?? 0) + delay;
		if (drum) out.sound.drum(drum, t, level);
		else if (note) out.sound.note(note[0], note[1], t, dur, level);
	};

	/* a phrase: notes in order, or one chord, out to `out.on(midi, idx, t, info)` / `out.off(...)` / `out.done()`
	   at the time each is heard (the dock's keys, not the GM engine). One at a time: a new phrase cuts the one before.
	   - a lone chord or note (gap 0, no loop) sounds at once, off the grid, and overlaps others
	   - otherwise it starts on the next beat (next subdivision for 16ths and 8ths), a loop's length rounds up to whole bars
	   - a clock already running (the band) is ridden, never started or stopped; alone, the phrase starts it as "phrase" and stops it after its last note */
	let unsub = null;
	let ownStart = false;
	const timers = new Set();
	const active = new Map(); // key -> { midi, idx, off }
	let pending = null; // the notes a running loop takes up at its next pass (swap)
	let looped = false;
	let said = null; // the loop's state as last told, to say it stopped

	const later = (ms, fn) => {
		if (ms <= 1) return fn();
		const id = setT(() => {
			timers.delete(id);
			fn();
		}, ms);
		timers.add(id);
		return id;
	};

	/* a running loop plays these notes from its next pass on: same gap, length of gate, clock; nothing if no loop runs */
	const swap = (midi) => {
		if (looped && midi?.length) pending = midi;
	};

	/* cut: the phrase ends (a new one takes over, or stopPhrase says so); stopPhrase also tells a loop's end */
	const cut = () => {
		pending = null;
		looped = false;
		unsub?.();
		unsub = null;
		for (const id of timers) clearT(id);
		timers.clear();
		for (const [k, item] of active) {
			item.off?.(item.midi, item.idx);
			active.delete(k);
		}
		if (ownStart) {
			ownStart = false;
			transport.stop("phrase");
		}
	};
	const stopPhrase = () => {
		cut();
		if (said) say({ ...said, playing: false });
		said = null;
	};

	const phrase = ({ midi: first = [], gap = 0, duration = 1400, loop = false, stepSteps = null, label, by } = {}, { on, off, done } = {}) => {
		let midi = first;
		if (!midi.length) return;
		const perNote = stepSteps != null ? stepSteps : stepsForGap(gap);

		if (perNote === 0 && !loop) {
			const now = transport.audibleAt();
			const tag = `${Date.now()}:${Math.random()}`;
			midi.forEach((m, i) => {
				const k = `${tag}:${i}`;
				active.set(k, { midi: m, idx: i, off });
				on?.(m, i, now, null);
				later(duration, () => {
					if (!active.has(k)) return;
					active.delete(k);
					off?.(m, i, now + duration / 1000, null);
				});
			});
			later(duration, () => done?.());
			return;
		}
		cut();
		looped = loop;
		// a loop says so, again for each new sound that takes it over
		if (loop) say((said = { owner: DOCK, project: "notes:" + first.join("."), label, by, playing: true, looping: true }));

		let startStep = null;
		let seqId = 0;

		const fire = (m, idx, t, info, gateMs) => {
			const delayMs = Math.max(0, transport.perfOf(t) - perfNow());
			const k = `${++seqId}:${idx}`;
			later(delayMs, () => {
				active.set(k, { midi: m, idx, off });
				on?.(m, idx, t, info);
			});
			later(delayMs + gateMs, () => {
				if (!active.has(k)) return;
				active.delete(k);
				off?.(m, idx, t + gateMs / 1000, info);
			});
			return delayMs + gateMs;
		};

		unsub = transport.onStep((n, t, _dur, info) => {
			const spb = transport.stepsPerBeat;
			const barSteps = info.beats * spb;
			const beatMs = 60000 / info.bpm;

			// a looped chord: all its notes on each bar's first beat
			if (perNote === 0) {
				if (startStep === null) {
					if (!info.onBeat) return;
					startStep = n;
				}
				if ((n - startStep) % barSteps !== 0) return;
				const gateMs = Math.max(150, Math.round(barSteps * (beatMs / spb) * 0.9));
				if (pending) ((midi = pending), (pending = null));
				midi.forEach((m, i) => fire(m, i, t, info, gateMs));
				return;
			}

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
				const idx = slot % (loopSteps / perNote);
				if (idx === 0 && pending) ((midi = pending), (pending = null));
				if (idx < midi.length) fire(midi[idx], idx, t, info, gateMs);
				return;
			}

			if (slot < midi.length) {
				const endMs = fire(midi[slot], slot, t, info, gateMs);
				if (slot === midi.length - 1) {
					unsub?.();
					unsub = null;
					later(endMs, () => {
						if (ownStart) {
							ownStart = false;
							transport.stop("phrase");
						}
						done?.();
					});
				}
			}
		});
		if (!transport.running) {
			ownStart = true;
			transport.start({ owner: "phrase", lead: 0.02 });
		}
	};

	return { play, stop, update, hit, phrase, swap, stopPhrase, isPlaying: (owner) => playing.has(owner) };
}

/* the browser's: one gain per owner into <piano-audio>'s main gain, or a context of its own */
function browserChain() {
	let ctx = null;
	let own = null;
	const outs = new Map();
	const context = () => {
		const pa = document.querySelector("piano-audio");
		const next = pa?.audioContext || (own ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
		if (next !== ctx) {
			ctx = next;
			outs.clear();
		}
		return { ctx, pa };
	};
	return (owner, { reverb = 0 } = {}) => {
		if (typeof window === "undefined") return { sound: { note() {}, drum() {} }, open() {}, close() {} };
		const { ctx, pa } = context();
		let o = outs.get(owner);
		if (!o) {
			const out = ctx.createGain();
			if (pa?.mainGainNode) {
				out.connect(pa.mainGainNode);
				// a send into the keys' reverb (the band's: it sits in the same room)
				if (reverb && pa.reverb) {
					const send = ctx.createGain();
					send.gain.value = reverb;
					out.connect(send).connect(pa.reverb);
				}
			} else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				out.connect(master).connect(ctx.destination);
			}
			o = {
				sound: engine(ctx, out),
				now: () => ctx.currentTime,
				open() {
					ctx.resume();
					out.gain.cancelScheduledValues(ctx.currentTime);
					out.gain.setValueAtTime(1, ctx.currentTime);
				},
				close(tau = 0.03) {
					out.gain.setTargetAtTime(0, ctx.currentTime, tau);
				},
			};
			outs.set(owner, o);
		}
		return o;
	};
}

export const player = createPlayer({ transport: shared, chain: browserChain() });
