/*
  One player: plays a project, tracks of clips, on the shared transport.
  Pure ES module like transport.js: createPlayer({ transport, chain }) takes the transport and
  a sound chain, so every timing rule is tested in Node with npx ava.

  project  { bpm, beats, stepsPerBeat, swing, tracks }
    stepsPerBeat  may be a fraction (a clip's steps / beats); the transport gets it rounded,
                  a note's length is counted on it as given
    tracks        [{ program, drums, muted, level = 1, gate = 0.95,
                     clips: [{ len, notes: [{ step, len, midi, vel }] }] }]
                  each clip loops on its own length (len, in steps), from the first downbeat

  play(project, { owner, countIn, lead, quiet }) -> stop: sets the transport to the project's
    tempo and metre, schedules every unmuted track's notes ahead on the audio clock and starts
    the transport as owner (countIn: beats). quiet: set nothing on the transport (the caller has)
  stop(owner)  stops what it plays for owner (and the transport, if owner holds it); the sound
    fades out over 30 ms

  chain(owner) -> { sound: { note(program, midi, t, dur, level), drum(key, t, level) }, open(), close() }
    one output per owner: open() lets it sound, close() fades it out

  The browser singleton `player` plays through <piano-audio> (its gain, effects and limiter).
*/
import { engine } from "../band/sounds.js";
import { transport as shared } from "./transport.js";
import { VEL } from "../music/clip.js";

/* the notes of each clip by step, the clip's length beside them */
const lanes = (project) =>
	project.tracks
		.filter((t) => !t.muted)
		.flatMap((t) => (t.clips || []).filter((c) => c.len > 0 && c.notes?.length).map((c) => ({ t, len: c.len, byStep: Map.groupBy(c.notes, (n) => n.step) })));

export function createPlayer({ transport, chain }) {
	const playing = new Map(); // owner -> unsubscribe
	const opened = new Set(); // owners that have sounded: theirs to fade

	const stop = (owner) => {
		const un = playing.get(owner);
		if (un) un();
		playing.delete(owner);
		transport.stop(owner);
		if (opened.has(owner)) chain(owner).close();
	};

	const play = (project, { owner = "player", countIn = 0, lead = 0.08, quiet = false } = {}) => {
		if (playing.has(owner)) {
			playing.get(owner)();
			playing.delete(owner);
		}
		const out = chain(owner);
		out.open();
		opened.add(owner);
		if (!quiet) {
			transport.setBpm(project.bpm);
			transport.setBeats(project.beats);
			transport.setStepsPerBeat(Math.max(1, Math.round(project.stepsPerBeat)));
			transport.setSwing(project.swing ?? 0.5);
		}
		const parts = lanes(project);
		const perBeat = project.stepsPerBeat;
		const un = transport.onStep((n, t, _dur, info) => {
			if (n < 0) return;
			const sec = 60 / info.bpm / perBeat;
			for (const { t: track, len, byStep } of parts)
				for (const note of byStep.get(n % len) || []) {
					const level = ((note.vel ?? VEL) / 127) * (track.level ?? 1);
					if (track.drums) out.sound.drum(note.midi, t, level);
					else out.sound.note(track.program ?? 0, note.midi, t, note.len * sec * (track.gate ?? 0.95), level);
				}
		});
		playing.set(owner, un);
		transport.start({ owner, countIn, lead });
		return () => stop(owner);
	};

	return { play, stop, isPlaying: (owner) => playing.has(owner) };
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
