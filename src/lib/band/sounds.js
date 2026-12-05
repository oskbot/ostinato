/*
  The band plays on the same General MIDI sound set as the keyboard
  (src/lib/piano/synths/gm*.js): drums are the channel 10 kit by GM key,
  bass and piano are GM programs. One sound engine serves everything.

  The GM voices start "now" (they're made for keys being pressed); the band
  schedules ahead on the audio clock, so each note is built through a view
  of the AudioContext whose currentTime is the note's time. Everything
  else goes to the real context, so nothing else changes.

  engine(ctx, out) -> { drum(key, t, level), note(program, midi, t, dur, level) }
  level is 0–1 (MIDI velocity / 127).
*/
import { patchOf, drumBuffer } from "../piano/synths/gm.js";
import { makeVoice, playBuffer } from "../piano/synths/gm-voice.js";

const views = new WeakMap();
/* the context, as it looks at audio time t; one view per context, so the voices' caches stay shared */
const at = (ctx, t) => {
	let v = views.get(ctx);
	if (!v) {
		v = { t: 0 };
		v.ctx = new Proxy(ctx, {
			get(target, p) {
				if (p === "currentTime") return Math.max(v.t, target.currentTime);
				const x = Reflect.get(target, p, target);
				return typeof x === "function" ? x.bind(target) : x;
			},
		});
		views.set(ctx, v);
	}
	v.t = t - 0.002; // the voices add their own 2 ms
	return v.ctx;
};

const patches = new Map();
const patch = (program) => (patches.has(program) ? patches.get(program) : patches.set(program, patchOf(program)).get(program));
const velocity = (level) => Math.max(1, Math.min(127, Math.round(level * 127)));

export const engine = (ctx, out) => ({
	drum(key, t, level = 0.7) {
		const hit = drumBuffer(ctx, Number(key));
		if (hit) playBuffer(at(ctx, t), out, hit.buffer, { gain: 0.45 * hit.level, velocity: velocity(level) });
	},
	note(program, midi, t, dur, level = 0.7) {
		const voice = makeVoice(at(ctx, t), out, patch(program), { midi, velocity: velocity(level) });
		voice.stop(t + dur);
		return voice;
	},
});
