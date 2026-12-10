/*
  One player: plays a project, tracks of clips, on the shared transport.
  Pure ES module like transport.js: createPlayer({ transport, chain }) takes the transport and
  a sound chain, so every timing rule is tested in Node with npx ava.

  project  { bpm, beats, stepsPerBeat, swing, len, tracks }
    stepsPerBeat  may be a fraction (a clip's steps / beats); the transport gets it rounded,
                  a note's length is counted on it as given
    len           steps in one pass of the whole (optional): onPass fires on each pass's first step
    tracks        [{ program, drums, muted, level = 1, gate = 0.95, min = 0 (s, the shortest note),
                     clips: [{ len, notes: [{ step, len, midi, vel }] }] }]
                  each clip loops on its own length (len, in steps), from the first downbeat;
                  a step may be fractional: free timing, the note that far into its step

  play(project, { owner, countIn, lead, quiet, fade, onPass, onNote }) -> stop: sets the transport
    to the project's tempo and metre, schedules every unmuted track's notes ahead on the audio
    clock and starts the transport as owner (countIn: beats). quiet: set nothing on the transport
    (the caller has). fade: false lets what's sounding ring on at stop.
    onPass(t, n): a pass begins at audio time t; onNote(note, track, t, dur): a note was scheduled
  update(owner, project)  what plays changes, mid-play, without a restart (a layer added)
  stop(owner)  stops what it plays for owner (and the transport, if owner holds it); the sound
    fades out over 30 ms unless play said fade: false

  chain(owner) -> { sound: { note(program, midi, t, dur, level), drum(key, t, level) }, open(), close() }
    one output per owner: open() lets it sound, close() fades it out

  The browser singleton `player` plays through <piano-audio> (its gain, effects and limiter).
*/
import { engine } from "../band/sounds.js";
import { transport as shared } from "./transport.js";
import { VEL } from "../music/clip.js";

/* the notes of each clip by the step they start in, the clip's length beside them */
const lanes = (project) =>
	project.tracks
		.filter((t) => !t.muted)
		.flatMap((t) => (t.clips || []).filter((c) => c.len > 0 && c.notes?.length).map((c) => ({ t, len: c.len, byStep: Map.groupBy(c.notes, (n) => Math.floor(n.step)) })));

export function createPlayer({ transport, chain }) {
	const playing = new Map(); // owner -> { un, parts }
	const opened = new Set(); // owners that have sounded: theirs to fade
	const ringing = new Set(); // owners whose sound rings on at stop

	const stop = (owner) => {
		playing.get(owner)?.un();
		playing.delete(owner);
		transport.stop(owner);
		if (opened.has(owner) && !ringing.has(owner)) chain(owner).close();
	};

	const update = (owner, project) => {
		const p = playing.get(owner);
		if (p) p.parts = lanes(project);
	};

	const play = (project, { owner = "player", countIn = 0, lead = 0.08, quiet = false, fade = true, onPass = null, onNote = null } = {}) => {
		playing.get(owner)?.un();
		playing.delete(owner);
		const out = chain(owner);
		out.open();
		opened.add(owner);
		fade ? ringing.delete(owner) : ringing.add(owner);
		if (!quiet) {
			transport.setBpm(project.bpm);
			transport.setBeats(project.beats);
			transport.setStepsPerBeat(Math.max(1, Math.round(project.stepsPerBeat)));
			transport.setSwing(project.swing ?? 0.5);
		}
		const perBeat = project.stepsPerBeat;
		const whole = project.len;
		const p = { parts: lanes(project) };
		p.un = transport.onStep((n, t, _dur, info) => {
			if (n < 0) return;
			if (whole && n % whole === 0) onPass?.(t, n);
			const sec = 60 / info.bpm / perBeat;
			for (const { t: track, len, byStep } of p.parts)
				for (const note of byStep.get(n % len) || []) {
					const at = t + (note.step - Math.floor(note.step)) * sec;
					const level = ((note.vel ?? VEL) / 127) * (track.level ?? 1);
					const dur = Math.max(track.min ?? 0, note.len * sec * (track.gate ?? 0.95));
					if (track.drums) out.sound.drum(note.midi, at, level);
					else out.sound.note(track.program ?? 0, note.midi, at, dur, level);
					onNote?.(note, track, at, dur);
				}
		});
		playing.set(owner, p);
		transport.start({ owner, countIn, lead });
		return () => stop(owner);
	};

	return { play, stop, update, isPlaying: (owner) => playing.has(owner) };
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
	return (owner) => {
		if (typeof window === "undefined") return { sound: { note() {}, drum() {} }, open() {}, close() {} };
		const { ctx, pa } = context();
		let o = outs.get(owner);
		if (!o) {
			const out = ctx.createGain();
			if (pa?.mainGainNode) out.connect(pa.mainGainNode);
			else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				out.connect(master).connect(ctx.destination);
			}
			o = {
				sound: engine(ctx, out),
				open() {
					ctx.resume();
					out.gain.cancelScheduledValues(ctx.currentTime);
					out.gain.setValueAtTime(1, ctx.currentTime);
				},
				close() {
					out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
				},
			};
			outs.set(owner, o);
		}
		return o;
	};
}

export const player = createPlayer({ transport: shared, chain: browserChain() });
