/*
  A patch for each of the 128 General MIDI programs, as plain data.
  gm-voice.js turns a patch into sound. Times are in seconds.

  osc     [{ w: wave, r: ratio to the note, d: detune cents, g: gain, decay, to }]
          w: sine saw square tri, or a recipe: "strike:8" "hollow:0.1" "rich:0.8"
          "soft:0.3" "pulse:0.25" "organ:888000000" (drawbars)
  fm      { r: modulator ratio, i: index, d: index decay, s: index sustain }
  modal   [[ratio, gain, ring]]: inharmonic partials, each ringing on its own
  pluck   Karplus–Strong string: { decay, bright, pick, stretch, buzz, course }
  noise   { r | hz, q, type, g, a, d, s }: breath, bow, chiff, hammer, wind
  loop    a texture rendered once and looped
  filter  { type, f (Hz at middle C), track, q, env, a, d, vel, lfo: { rate, depth in octaves } }
  formants [[Hz, Q, dB]]: fixed resonances, a body or a vowel
  amp     { a, d, s, r, hold }: s = 0 is a struck sound that rings away
  keyDecay  how much sooner high notes die out
  vib, trem, pitch { from cents, t }, drive, spread, level, undamped
*/

const str = (body, extra = {}) => ({
	osc: [{ w: "rich:0.85" }, { w: "rich:0.85", d: 5, g: 0.6 }],
	formants: body,
	noise: { r: 6, q: 0.7, g: 0.025, a: 0.05, d: 0.2, s: 0.6 },
	amp: { a: 0.09, d: 0.3, s: 0.9, r: 0.25 },
	...extra,
});
const sax = (formants, f, extra = {}) => ({
	osc: [{ w: "rich:0.75" }],
	formants,
	filter: { f, track: 0.4, q: 0.8, env: 1.8, a: 0.03, d: 0.2, vel: 1.2 },
	noise: { r: 3, q: 0.8, g: 0.05, a: 0.02, d: 0.1, s: 0.5 },
	pitch: { from: -35, t: 0.025 },
	vib: { rate: 5.4, depth: 14, delay: 0.3 },
	amp: { a: 0.03, d: 0.2, s: 0.85, r: 0.1 },
	...extra,
});
const brass = (f, extra = {}) => ({
	osc: [{ w: "rich:0.8" }],
	filter: { f, track: 0.6, q: 1.2, env: 2.4, a: 0.035, d: 0.22, vel: 1.6 },
	pitch: { from: -45, t: 0.02 },
	vib: { rate: 5.3, depth: 9, delay: 0.4 },
	noise: { r: 2, q: 0.8, g: 0.03, a: 0.01, d: 0.05, s: 0.2 },
	amp: { a: 0.03, d: 0.2, s: 0.85, r: 0.12 },
	...extra,
});
const piano = (extra = {}) => ({
	osc: [
		{ w: "strike:8", decay: 0.7, to: 0.4 },
		{ w: "strike:8", d: 1.2, g: 0.8, decay: 0.7, to: 0.4 },
		{ w: "strike:8", d: -0.9, g: 0.6, decay: 0.7, to: 0.4 },
	],
	filter: { f: 1100, track: 0.85, q: 0.5, env: 5, a: 0.002, d: 1.6, vel: 1.4 },
	noise: { r: 5, q: 0.9, g: 0.22, a: 0.001, d: 0.04, s: 0 },
	amp: { a: 0.002, d: 9, s: 0, r: 0.16 },
	keyDecay: 0.75,
	undamped: 89,
	spread: 0.5,
	...extra,
});
const pad = (osc, extra = {}) => ({
	osc,
	filter: { f: 1800, track: 0.4, q: 0.7 },
	amp: { a: 0.5, d: 1, s: 1, r: 1 },
	...extra,
});
const det = (w, cents, g = 1) => [{ w, d: -cents, g }, { w, d: cents, g }];

export const GM_PATCHES = [
	/* ---- piano ---- */
	piano(), // 0 acoustic grand
	piano({ osc: [{ w: "strike:7", decay: 0.5, to: 0.35 }, { w: "strike:7", d: 1.5, g: 0.8, decay: 0.5, to: 0.35 }, { w: "strike:7", d: -1.1, g: 0.6, decay: 0.5, to: 0.35 }], filter: { f: 2400, track: 0.7, q: 0.6, env: 3.5, a: 0.002, d: 1.2, vel: 1.2 }, amp: { a: 0.002, d: 7, s: 0, r: 0.14 } }), // 1 bright
	piano({ osc: [{ w: "strike:6", decay: 0.4, to: 0.3 }, { w: "strike:6", d: 7, g: 0.7, decay: 0.4, to: 0.3 }], filter: { f: 1700, track: 0.7, q: 1.2, env: 3, a: 0.002, d: 0.9 }, amp: { a: 0.002, d: 4.5, s: 0, r: 0.15 }, trem: { rate: 3.2, depth: 0.08 } }), // 2 electric grand
	piano({ osc: [{ w: "strike:9", decay: 0.6, to: 0.4 }, { w: "strike:9", d: 14, g: 0.9, decay: 0.6, to: 0.4 }, { w: "strike:9", d: -11, g: 0.7, decay: 0.6, to: 0.4 }], filter: { f: 1900, track: 0.7, q: 0.8, env: 3, a: 0.002, d: 1 }, amp: { a: 0.002, d: 5, s: 0, r: 0.12 } }), // 3 honky-tonk
	{ osc: [{ w: "sine" }, { w: "sine", r: 1, d: 4, g: 0.5 }, { w: "sine", r: 7.02, g: 0.12, decay: 0.12, to: 0, nofm: true }], fm: { r: 1, i: 1.3, d: 0.9, s: 0.12, track: 0.4 }, amp: { a: 0.002, d: 4, s: 0, r: 0.25 }, keyDecay: 0.5, trem: { rate: 4.2, depth: 0.18 }, spread: 0.4 }, // 4 electric piano 1 (tine)
	{ osc: [{ w: "sine", nofm: true }, { w: "sine", d: 7, nofm: true, g: 0.6 }, { w: "sine", g: 0.55 }], fm: { r: 14, i: 0.22, d: 0.22, s: 0 }, amp: { a: 0.002, d: 3.5, s: 0, r: 0.2 }, keyDecay: 0.5, spread: 0.4 }, // 5 electric piano 2 (FM)
	{ pluck: { decay: 2.5, bright: 0.97, pick: 0.09, stretch: 0.92, seconds: 2.5, course: 4 }, filter: { type: "highpass", f: 180, track: 1, q: 0.6, vel: 0 }, amp: { a: 0.001, s: 1, r: 0.1 }, spread: 0.4 }, // 6 harpsichord
	{ pluck: { decay: 1.4, bright: 0.9, pick: 0.05, stretch: 0.7, seconds: 1.6 }, filter: { f: 1600, track: 0.6, q: 4, env: 2, a: 0.001, d: 0.15 }, amp: { a: 0.001, s: 1, r: 0.04 } }, // 7 clavinet

	/* ---- chromatic percussion ---- */
	{ modal: [[1, 1, 1.3], [4, 0.22, 0.4], [10, 0.05, 0.12]], noise: { r: 8, q: 1, g: 0.05, d: 0.01, s: 0 }, amp: { a: 0.002, s: 1, r: 0.5 }, keyDecay: 0.4 }, // 8 celesta
	{ modal: [[1, 1, 1.8], [2.71, 0.35, 0.7], [5.15, 0.2, 0.3], [8.43, 0.08, 0.15]], amp: { a: 0.001, s: 1, r: 1.5 }, keyDecay: 0.3, transpose: 12 }, // 9 glockenspiel
	{ modal: [[1, 1, 1.2], [2, 0.1, 0.5], [5.93, 0.2, 0.25], [12.3, 0.05, 0.08]], amp: { a: 0.001, s: 1, r: 1.2 }, keyDecay: 0.35, transpose: 12 }, // 10 music box
	{ modal: [[1, 1, 2.6], [4, 0.3, 0.9], [10, 0.06, 0.3]], trem: { rate: 5.5, depth: 0.4 }, amp: { a: 0.002, s: 1, r: 0.7 }, keyDecay: 0.4 }, // 11 vibraphone
	{ modal: [[1, 1, 0.45], [3.9, 0.3, 0.1], [9.2, 0.06, 0.04]], noise: { r: 1, q: 2, g: 0.15, d: 0.015, s: 0 }, amp: { a: 0.002, s: 1, r: 0.2 }, keyDecay: 0.6 }, // 12 marimba
	{ modal: [[1, 1, 0.3], [3, 0.6, 0.12], [6.1, 0.2, 0.05]], noise: { hz: 3500, q: 1, g: 0.25, d: 0.008, s: 0 }, amp: { a: 0.001, s: 1, r: 0.15 }, keyDecay: 0.5, transpose: 12 }, // 13 xylophone
	{ modal: [[1, 0.6, 3.5], [2.76, 1, 2.6], [5.4, 0.7, 1.8], [8.93, 0.45, 1.2], [13.34, 0.2, 0.7]], noise: { r: 6, q: 0.8, g: 0.08, d: 0.02, s: 0 }, amp: { a: 0.001, s: 1, r: 2 }, keyDecay: 0.3 }, // 14 tubular bells
	{ pluck: { decay: 3, bright: 0.85, pick: 0.12, stretch: 0.8, seconds: 2.5, course: 6 }, amp: { a: 0.001, s: 1, r: 0.6 }, spread: 0.3 }, // 15 dulcimer

	/* ---- organ ---- */
	{ osc: [{ w: "organ:888000000" }], noise: { hz: 2800, q: 0.6, g: 0.12, a: 0.001, d: 0.012, s: 0, post: true }, trem: { rate: 6.6, depth: 0.12 }, amp: { a: 0.004, s: 1, r: 0.03 } }, // 16 drawbar
	{ osc: [{ w: "organ:808000000" }, { w: "sine", r: 3, g: 0.7, decay: 0.25, to: 0 }], noise: { hz: 2800, q: 0.6, g: 0.1, a: 0.001, d: 0.012, s: 0, post: true }, amp: { a: 0.004, s: 1, r: 0.03 } }, // 17 percussive
	{ osc: [{ w: "organ:888800008" }], drive: 0.45, filter: { f: 4000, track: 0, q: 0.7, vel: 0 }, trem: { rate: 7, depth: 0.25 }, amp: { a: 0.004, s: 1, r: 0.04 }, level: 0.8 }, // 18 rock
	{ osc: [{ w: "organ:868684046" }, { w: "organ:808008000", d: 4, g: 0.6 }], noise: { r: 4, q: 1, g: 0.05, a: 0.02, d: 0.08, s: 0.05 }, amp: { a: 0.07, s: 1, r: 0.45 } }, // 19 church
	{ osc: [{ w: "rich:1.1" }], filter: { f: 1600, track: 0.5, q: 1.5, vel: 0.2 }, trem: { rate: 5, depth: 0.08 }, amp: { a: 0.06, s: 1, r: 0.12 } }, // 20 reed organ
	{ osc: det("pulse:0.3", 9), filter: { f: 3200, track: 0.3, q: 1, vel: 0.5 }, formants: [[1100, 2, 5]], amp: { a: 0.03, s: 1, r: 0.08 } }, // 21 accordion
	{ osc: [{ w: "pulse:0.42" }], filter: { f: 2000, track: 0.3, q: 2.5, env: 1.5, a: 0.05, d: 0.2 }, noise: { r: 3, q: 0.7, g: 0.08, a: 0.02, d: 0.1, s: 0.5 }, vib: { rate: 5, depth: 16, delay: 0.25 }, pitch: { from: -40, t: 0.04 }, amp: { a: 0.04, s: 1, r: 0.08 } }, // 22 harmonica
	{ osc: det("pulse:0.45", 3), filter: { f: 1400, track: 0.4, q: 1.6, vel: 0.5 }, formants: [[600, 2, 6]], amp: { a: 0.06, s: 1, r: 0.1 } }, // 23 tango accordion

	/* ---- guitar ---- */
	{ pluck: { decay: 3, bright: 0.45, pick: 0.18, stretch: 0.35 }, formants: [[200, 1.4, 5]], amp: { a: 0.001, s: 1, r: 0.2 } }, // 24 nylon
	{ pluck: { decay: 4, bright: 0.82, pick: 0.12, stretch: 0.72 }, formants: [[180, 1.2, 5], [3000, 1, 3]], amp: { a: 0.001, s: 1, r: 0.2 } }, // 25 steel
	{ pluck: { decay: 3.5, bright: 0.35, pick: 0.25, stretch: 0.25 }, filter: { f: 1100, track: 0.6, q: 1.2 }, amp: { a: 0.001, s: 1, r: 0.15 } }, // 26 jazz
	{ pluck: { decay: 4, bright: 0.7, pick: 0.15, stretch: 0.6, course: 7 }, filter: { f: 3500, track: 0.2, q: 0.9 }, amp: { a: 0.001, s: 1, r: 0.15 } }, // 27 clean
	{ pluck: { decay: 0.3, bright: 0.55, pick: 0.14, stretch: 0.2, seconds: 0.6 }, filter: { f: 1400, track: 0.6, q: 1 }, amp: { a: 0.001, s: 1, r: 0.05 } }, // 28 muted
	{ pluck: { decay: 9, bright: 0.75, pick: 0.13, stretch: 0.85, seconds: 3 }, drive: 0.5, filter: { f: 2800, track: 0.15, q: 1.2, vel: 0.3 }, formants: [[120, 1, -6]], amp: { a: 0.001, s: 1, r: 0.1 }, level: 0.6 }, // 29 overdriven
	{ pluck: { decay: 12, bright: 0.8, pick: 0.12, stretch: 0.9, seconds: 3.5 }, drive: 0.95, filter: { f: 2400, track: 0, q: 1.6, vel: 0.2 }, formants: [[750, 1, -8], [120, 1, -6]], amp: { a: 0.001, s: 1, r: 0.1 }, level: 0.5 }, // 30 distortion
	{ osc: [{ w: "soft:0.15", r: 2 }], noise: { r: 6, q: 1, g: 0.1, d: 0.01, s: 0 }, amp: { a: 0.002, d: 2.5, s: 0, r: 0.3 }, keyDecay: 0.4 }, // 31 harmonics

	/* ---- bass ---- */
	{ pluck: { decay: 2.5, bright: 0.25, pick: 0.3, stretch: 0.2 }, filter: { f: 700, track: 0.6, q: 0.8 }, formants: [[100, 1, 4]], amp: { a: 0.001, s: 1, r: 0.12 } }, // 32 acoustic bass
	{ pluck: { decay: 4, bright: 0.45, pick: 0.22, stretch: 0.4 }, filter: { f: 1400, track: 0.5, q: 0.9 }, amp: { a: 0.001, s: 1, r: 0.08 } }, // 33 finger
	{ pluck: { decay: 4, bright: 0.88, pick: 0.1, stretch: 0.6 }, filter: { f: 2600, track: 0.4, q: 1.1 }, amp: { a: 0.001, s: 1, r: 0.06 } }, // 34 pick
	{ osc: [{ w: "saw" }, { w: "sine", g: 0.6 }], filter: { f: 520, track: 0.8, q: 3, env: 2.6, a: 0.02, d: 0.35 }, pitch: { from: -30, t: 0.04 }, vib: { rate: 4.5, depth: 7, delay: 0.5 }, amp: { a: 0.01, d: 2.5, s: 0.35, r: 0.1 } }, // 35 fretless
	{ pluck: { decay: 2.2, bright: 1, pick: 0.05, stretch: 0.9 }, noise: { hz: 2500, q: 1, g: 0.35, d: 0.015, s: 0 }, formants: [[500, 1, -6], [2500, 1.5, 6]], amp: { a: 0.001, s: 1, r: 0.06 } }, // 36 slap 1
	{ pluck: { decay: 2.5, bright: 0.95, pick: 0.07, stretch: 0.85 }, drive: 0.25, formants: [[3200, 1.5, 9], [80, 1, 5]], amp: { a: 0.001, s: 1, r: 0.06 }, level: 0.8 }, // 37 slap 2
	{ osc: det("saw", 5), filter: { f: 380, track: 0.5, q: 6, env: 6, a: 0.002, d: 0.25, vel: 1 }, amp: { a: 0.002, d: 0.6, s: 0.6, r: 0.08 } }, // 38 synth bass 1
	{ osc: [{ w: "pulse:0.3" }, { w: "sine", r: 0.5, g: 0.6 }], filter: { f: 650, track: 0.5, q: 3, env: 4, a: 0.002, d: 0.4 }, amp: { a: 0.002, d: 0.8, s: 0.8, r: 0.08 } }, // 39 synth bass 2

	/* ---- strings ---- */
	str([[450, 2, 6], [2500, 1.5, 5]], { filter: { f: 3800, track: 0.3, q: 0.6 }, vib: { rate: 5.6, depth: 18, delay: 0.3 } }), // 40 violin
	str([[350, 2, 6], [1800, 1.5, 4]], { osc: [{ w: "rich:1.05" }, { w: "rich:1.05", d: -6, g: 0.6 }], filter: { f: 2700, track: 0.3, q: 0.6 }, vib: { rate: 4.9, depth: 11, delay: 0.38 }, amp: { a: 0.12, d: 0.3, s: 0.9, r: 0.28 } }), // 41 viola
	str([[230, 2, 7], [1200, 1.5, 4]], { filter: { f: 2000, track: 0.3, q: 0.6 }, vib: { rate: 5, depth: 14, delay: 0.35 }, amp: { a: 0.12, d: 0.3, s: 0.9, r: 0.3 } }), // 42 cello
	str([[130, 1.5, 7], [700, 1.5, 3]], { filter: { f: 1100, track: 0.4, q: 0.6 }, vib: { rate: 4.7, depth: 10, delay: 0.4 }, amp: { a: 0.15, d: 0.3, s: 0.9, r: 0.3 } }), // 43 contrabass
	str([[400, 1.5, 4]], { osc: [...det("saw", 8), { w: "saw", g: 0.7 }], filter: { f: 2600, track: 0.3, q: 0.6 }, trem: { rate: 12, depth: 0.75 }, amp: { a: 0.03, d: 0.3, s: 0.9, r: 0.2 }, level: 0.7 }), // 44 tremolo strings
	{ pluck: { decay: 0.6, bright: 0.35, pick: 0.4, stretch: 0.3, seconds: 0.9 }, formants: [[450, 2, 6], [2500, 1.5, 4]], amp: { a: 0.001, s: 1, r: 0.15 } }, // 45 pizzicato
	{ pluck: { decay: 5, bright: 0.4, pick: 0.48, stretch: 0.6, seconds: 3 }, amp: { a: 0.001, s: 1, r: 1.2 }, spread: 0.6 }, // 46 harp
	{ modal: [[1, 1, 1.8], [1.5, 0.5, 1.2], [1.98, 0.35, 1], [2.44, 0.2, 0.7]], noise: { type: "lowpass", hz: 250, q: 0.7, g: 0.6, d: 0.05, s: 0 }, pitch: { from: 35, t: 0.05 }, amp: { a: 0.002, s: 1, r: 0.9 }, keyDecay: 0.2 }, // 47 timpani

	/* ---- ensemble ---- */
	{ osc: [...det("saw", 9), { w: "saw" }], formants: [[400, 1.2, 4]], filter: { f: 2500, track: 0.35, q: 0.6, vel: 0.6 }, vib: { rate: 5.2, depth: 7, delay: 0.2 }, amp: { a: 0.22, s: 1, r: 0.45 }, level: 0.7 }, // 48 string ensemble 1
	{ osc: [...det("saw", 12), { w: "saw", r: 0.5, g: 0.35 }], formants: [[300, 1.2, 4]], filter: { f: 1600, track: 0.35, q: 0.6, vel: 0.6 }, vib: { rate: 4.8, depth: 6, delay: 0.3 }, amp: { a: 0.6, s: 1, r: 0.9 }, level: 0.7 }, // 49 string ensemble 2 (slow)
	{ osc: det("saw", 13), filter: { f: 2200, track: 0.4, q: 1, env: 1.6, a: 0.3, d: 1 }, trem: { rate: 0.8, depth: 0.1 }, amp: { a: 0.15, s: 1, r: 0.5 }, level: 0.8 }, // 50 synth strings 1
	{ osc: det("pulse:0.18", 16), filter: { f: 1800, track: 0.4, q: 2, env: 2, a: 0.4, d: 1 }, amp: { a: 0.3, s: 1, r: 0.6 }, level: 0.8 }, // 51 synth strings 2
	{ osc: det("saw", 7), formants: [[800, 4, 13], [1150, 5, 11], [2900, 6, 9]], filter: { f: 3500, track: 0, q: 0.5, vel: 0.4 }, noise: { hz: 3000, q: 0.5, g: 0.04, a: 0.1, d: 0.2, s: 0.6 }, vib: { rate: 5, depth: 10, delay: 0.2 }, amp: { a: 0.2, s: 1, r: 0.4 }, level: 0.45 }, // 52 choir aahs
	{ osc: det("soft:0.45", 5), formants: [[320, 5, 12], [800, 5, 8]], filter: { f: 1400, track: 0.2, q: 0.5, vel: 0.3 }, vib: { rate: 5, depth: 9, delay: 0.2 }, amp: { a: 0.18, s: 1, r: 0.4 } }, // 53 voice oohs
	{ osc: [{ w: "saw" }, { w: "tri", d: 6 }], formants: [[530, 6, 12], [1850, 6, 11]], filter: { f: 2800, track: 0.3, q: 0.8, env: 1.5, a: 0.2, d: 0.6 }, vib: { rate: 5.5, depth: 12, delay: 0.15 }, amp: { a: 0.08, s: 1, r: 0.4 }, level: 0.5 }, // 54 synth voice
	{ osc: [{ w: "saw" }, { w: "saw", r: 2, g: 0.6 }, { w: "saw", r: 1.5, g: 0.5 }, { w: "saw", r: 0.5, g: 0.5 }], noise: { r: 4, q: 0.6, g: 0.5, d: 0.08, s: 0 }, filter: { f: 2500, track: 0.3, q: 0.8, env: 2, a: 0.002, d: 0.2 }, pitch: { from: -50, t: 0.015 }, amp: { a: 0.002, d: 0.45, s: 0, r: 0.15 }, level: 0.6 }, // 55 orchestra hit

	/* ---- brass ---- */
	brass(1800), // 56 trumpet
	brass(1050, { pitch: { from: -70, t: 0.035 }, filter: { f: 1050, track: 0.6, q: 1, env: 2, a: 0.05, d: 0.25, vel: 1.6 }, amp: { a: 0.045, d: 0.2, s: 0.85, r: 0.15 } }), // 57 trombone
	brass(650, { osc: [{ w: "rich:0.9" }, { w: "sine", g: 0.4 }], filter: { f: 650, track: 0.5, q: 2, env: 2.2, a: 0.06, d: 0.3, vel: 1.2 }, amp: { a: 0.06, d: 0.2, s: 0.85, r: 0.15 }, vib: null }), // 58 tuba
	brass(3500, { osc: [{ w: "rich:0.6" }], formants: [[1500, 3, 14], [400, 1, -10]], drive: 0.15, pitch: { from: -80, t: 0.03 }, filter: { f: 3500, track: 0.3, q: 0.7, env: 2.5, a: 0.03, d: 0.12 }, level: 0.5 }), // 59 muted trumpet
	brass(750, { osc: [{ w: "rich:1.3" }, { w: "rich:1.3", d: 4, g: 0.5 }], filter: { f: 750, track: 0.6, q: 0.6, env: 1.5, a: 0.08, d: 0.3, vel: 1.2 }, pitch: { from: -25, t: 0.04 }, amp: { a: 0.08, d: 0.2, s: 0.9, r: 0.25 } }), // 60 french horn
	brass(1500, { osc: [...det("rich:0.8", 9), { w: "rich:0.8", r: 0.5, g: 0.3 }], filter: { f: 1500, track: 0.6, q: 1, env: 2.2, a: 0.06, d: 0.25, vel: 1.6 }, amp: { a: 0.05, d: 0.2, s: 0.85, r: 0.18 }, level: 0.7 }), // 61 brass section
	{ osc: det("saw", 6), filter: { f: 800, track: 0.5, q: 2, env: 4, a: 0.08, d: 0.4, vel: 1 }, amp: { a: 0.02, d: 0.3, s: 0.8, r: 0.15 }, level: 0.8 }, // 62 synth brass 1
	{ osc: [{ w: "square" }, { w: "saw", d: 8 }], filter: { f: 600, track: 0.5, q: 4, env: 3.5, a: 0.25, d: 0.6, vel: 1 }, amp: { a: 0.1, d: 0.3, s: 0.85, r: 0.2 }, level: 0.7 }, // 63 synth brass 2

	/* ---- reed ---- */
	sax([[1000, 2, 6], [2700, 2, 5]], 4000), // 64 soprano sax
	sax([[700, 2, 7], [1700, 1.5, 5]], 3000, { drive: 0.1, osc: [{ w: "rich:0.85" }] }), // 65 alto sax
	sax([[450, 2, 8], [1300, 1.5, 5]], 2200, { drive: 0.35, osc: [{ w: "rich:0.65" }], vib: { rate: 5, depth: 18, delay: 0.25 }, noise: { r: 3, q: 0.8, g: 0.08, a: 0.02, d: 0.1, s: 0.5 } }), // 66 tenor sax
	sax([[300, 2, 8], [900, 1.5, 6]], 1500, { drive: 0.25, vib: { rate: 5, depth: 10, delay: 0.35 } }), // 67 baritone sax
	{ osc: [{ w: "rich:0.5" }], formants: [[1100, 4, 12], [2900, 3, 6], [300, 0.7, -10]], filter: { f: 4500, track: 0.2, q: 0.6 }, vib: { rate: 5.6, depth: 12, delay: 0.25 }, noise: { r: 3, q: 1, g: 0.03, a: 0.02, d: 0.1, s: 0.4 }, amp: { a: 0.035, s: 1, r: 0.08 }, level: 0.45 }, // 68 oboe
	{ osc: [{ w: "rich:0.6" }], formants: [[700, 4, 12], [2000, 3, 6], [250, 0.7, -6]], filter: { f: 3000, track: 0.2, q: 0.6 }, vib: { rate: 5.2, depth: 10, delay: 0.3 }, noise: { r: 3, q: 1, g: 0.03, a: 0.02, d: 0.1, s: 0.4 }, amp: { a: 0.045, s: 1, r: 0.1 }, level: 0.45 }, // 69 english horn
	{ osc: [{ w: "rich:0.6" }], formants: [[450, 3, 10], [1150, 3, 6]], filter: { f: 1600, track: 0.3, q: 0.7 }, vib: { rate: 5, depth: 6, delay: 0.4 }, noise: { r: 2, q: 1, g: 0.03, a: 0.02, d: 0.1, s: 0.4 }, amp: { a: 0.04, s: 1, r: 0.1 }, level: 0.55 }, // 70 bassoon
	{ osc: [{ w: "hollow:0.06" }], filter: { f: 2200, track: 0.3, q: 0.7, env: 1.3, a: 0.04, d: 0.2 }, noise: { r: 3, q: 0.8, g: 0.04, a: 0.02, d: 0.1, s: 0.4 }, vib: { rate: 5, depth: 5, delay: 0.5 }, amp: { a: 0.04, s: 1, r: 0.1 } }, // 71 clarinet

	/* ---- pipe ---- */
	{ osc: [{ w: "soft:0.12" }], noise: { r: 2, q: 1.5, g: 0.07, a: 0.01, d: 0.06, s: 0.35 }, vib: { rate: 5.6, depth: 10, delay: 0.2 }, amp: { a: 0.035, s: 1, r: 0.08 }, transpose: 12 }, // 72 piccolo
	{ osc: [{ w: "soft:0.3" }], noise: { r: 2, q: 0.8, g: 0.12, a: 0.01, d: 0.08, s: 0.25 }, vib: { rate: 5, depth: 12, delay: 0.3 }, amp: { a: 0.06, s: 1, r: 0.12 } }, // 73 flute
	{ osc: [{ w: "hollow:0.15" }], filter: { f: 1300, track: 1, q: 0.5, vel: 0.2 }, noise: { r: 3, q: 1, g: 0.25, a: 0.003, d: 0.04, s: 0.04 }, amp: { a: 0.02, s: 1, r: 0.06 } }, // 74 recorder
	{ osc: [{ w: "soft:0.2" }], noise: { r: 1, q: 5, g: 0.35, a: 0.005, d: 0.06, s: 0.35 }, vib: { rate: 4.5, depth: 8, delay: 0.25 }, pitch: { from: -20, t: 0.05 }, amp: { a: 0.05, s: 1, r: 0.15 } }, // 75 pan flute
	{ osc: [{ w: "sine" }], noise: { r: 1, q: 9, g: 0.5, a: 0.06, d: 0.1, s: 0.6 }, amp: { a: 0.12, s: 1, r: 0.2 } }, // 76 blown bottle
	{ osc: [{ w: "soft:0.3" }], noise: { r: 1.5, q: 2, g: 0.3, a: 0.02, d: 0.15, s: 0.4 }, pitch: { from: -90, t: 0.12 }, vib: { rate: 4.4, depth: 25, delay: 0.4 }, amp: { a: 0.09, s: 1, r: 0.2 } }, // 77 shakuhachi
	{ osc: [{ w: "sine" }], noise: { hz: 3000, q: 1, g: 0.03, a: 0.03, d: 0.1, s: 0.5 }, vib: { rate: 6, depth: 22, delay: 0.12 }, pitch: { from: -60, t: 0.03 }, amp: { a: 0.03, s: 1, r: 0.06 }, transpose: 12 }, // 78 whistle
	{ osc: [{ w: "soft:0.08" }], filter: { f: 1100, track: 1, q: 0.5, vel: 0.2 }, noise: { r: 1, q: 3, g: 0.06, a: 0.01, d: 0.05, s: 0.2 }, vib: { rate: 5, depth: 7, delay: 0.3 }, amp: { a: 0.04, s: 1, r: 0.1 } }, // 79 ocarina

	/* ---- synth lead ---- */
	{ osc: [{ w: "square" }], filter: { f: 4000, track: 0.3, q: 0.7 }, vib: { rate: 5.5, depth: 15, delay: 0.45 }, amp: { a: 0.005, d: 0.3, s: 0.9, r: 0.08 }, level: 0.7 }, // 80 square
	{ osc: det("saw", 8), filter: { f: 3200, track: 0.3, q: 1, env: 1.6, a: 0.005, d: 0.3 }, vib: { rate: 5.5, depth: 15, delay: 0.45 }, amp: { a: 0.005, d: 0.3, s: 0.9, r: 0.08 }, level: 0.7 }, // 81 sawtooth
	{ osc: [{ w: "soft:0.4" }, { w: "soft:0.4", r: 2, g: 0.35 }], noise: { r: 2, q: 1, g: 0.15, a: 0.01, d: 0.1, s: 0.4 }, vib: { rate: 6.5, depth: 20, delay: 0 }, amp: { a: 0.02, s: 1, r: 0.1 } }, // 82 calliope
	{ osc: [{ w: "tri" }, { w: "square", g: 0.25 }], noise: { r: 3, q: 1, g: 0.6, a: 0.002, d: 0.05, s: 0 }, filter: { f: 2500, track: 0.4, q: 0.8 }, amp: { a: 0.01, s: 1, r: 0.1 } }, // 83 chiff
	{ osc: [{ w: "saw" }, { w: "saw", d: 10 }], drive: 0.7, filter: { f: 2600, track: 0.2, q: 2, env: 1.5, a: 0.002, d: 0.4 }, amp: { a: 0.002, d: 1, s: 0.6, r: 0.1 }, level: 0.55 }, // 84 charang
	{ osc: [{ w: "saw" }], formants: [[700, 6, 12], [1200, 6, 10]], filter: { f: 3000, track: 0.3, q: 0.6 }, vib: { rate: 5, depth: 15, delay: 0.2 }, amp: { a: 0.05, s: 1, r: 0.2 }, level: 0.55 }, // 85 voice
	{ osc: [{ w: "saw" }, { w: "saw", r: 1.5, g: 0.7 }], filter: { f: 3000, track: 0.3, q: 0.8 }, amp: { a: 0.01, s: 1, r: 0.1 }, level: 0.7 }, // 86 fifths
	{ osc: [{ w: "saw" }, { w: "square", r: 0.5, g: 0.8 }], filter: { f: 2200, track: 0.4, q: 2, env: 2.5, a: 0.002, d: 0.3 }, amp: { a: 0.005, d: 0.4, s: 0.8, r: 0.08 }, level: 0.7 }, // 87 bass + lead

	/* ---- synth pad ---- */
	pad([{ w: "sine" }, { w: "tri", d: 7 }, { w: "saw", d: -7, g: 0.25 }], { fm: { r: 3.5, i: 0.9, d: 0.6, s: 0.06 }, amp: { a: 0.02, d: 1.2, s: 0.6, r: 1.2 } }), // 88 new age
	pad(det("saw", 10), { filter: { f: 650, track: 0.4, q: 0.5, vel: 0.3 }, vib: { rate: 4, depth: 5, delay: 0.5 } }), // 89 warm
	pad(det("saw", 6), { filter: { f: 1400, track: 0.4, q: 2, env: 3, a: 0.01, d: 0.5 }, amp: { a: 0.01, d: 0.8, s: 0.5, r: 0.4 } }), // 90 polysynth
	pad(det("saw", 10), { formants: [[650, 3, 10], [1100, 4, 8]], filter: { f: 2400, track: 0.2, q: 0.5 }, vib: { rate: 4.5, depth: 6, delay: 0.3 }, amp: { a: 0.6, s: 1, r: 1.2 }, level: 0.6 }), // 91 choir
	pad(det("soft:0.5", 4), { filter: { f: 1500, track: 0.4, q: 1, env: 1.6, a: 0.4, d: 1 }, noise: { r: 2, q: 2, g: 0.05, a: 0.4, d: 0.5, s: 0.7 }, amp: { a: 0.4, s: 1, r: 0.8 } }), // 92 bowed
	pad([{ w: "tri" }, { w: "tri", d: 12 }], { fm: { r: 3.14, i: 1.2, d: 1, s: 0.6 }, filter: { f: 3000, track: 0.3, q: 0.8 }, amp: { a: 0.3, s: 1, r: 1 } }), // 93 metallic
	pad([{ w: "soft:0.5" }, { w: "soft:0.5", r: 2, d: 8, g: 0.4 }], { formants: [[2200, 2, 6]], noise: { hz: 6000, q: 0.5, g: 0.04, a: 0.5, d: 0.5, s: 1 }, vib: { rate: 5, depth: 6, delay: 0.3 }, trem: { rate: 0.5, depth: 0.2 }, amp: { a: 0.6, s: 1, r: 1.4 } }), // 94 halo
	pad(det("saw", 10), { filter: { f: 600, track: 0.3, q: 6, lfo: { rate: 0.25, depth: 2.5 } }, amp: { a: 0.5, s: 1, r: 1 }, level: 0.8 }), // 95 sweep

	/* ---- synth effects ---- */
	{ modal: [[1, 0.8, 1], [3.9, 0.3, 0.4]], osc: [{ w: "tri", g: 0.3 }], noise: { type: "highpass", hz: 5000, q: 0.7, g: 0.15, a: 0.2, d: 0.3, s: 1 }, trem: { w: "sawtooth", rate: 7, depth: 0.5 }, amp: { a: 0.01, s: 1, r: 1.2 } }, // 96 rain
	{ osc: det("saw", 9), filter: { f: 500, track: 0.3, q: 3, env: 6, a: 2, d: 4 }, amp: { a: 1.2, s: 1, r: 1.5 }, level: 0.8 }, // 97 soundtrack
	{ modal: [[1, 1, 2.5], [2.76, 0.5, 1.5], [5.4, 0.3, 0.8]], osc: [{ w: "sine", r: 2, g: 0.25 }], vib: { rate: 4, depth: 5, delay: 0.5 }, amp: { a: 0.002, s: 1, r: 1.2 } }, // 98 crystal
	{ osc: [...det("saw", 8), { w: "sine", r: 2, g: 0.4, decay: 0.6, to: 0.1 }], filter: { f: 1500, track: 0.3, q: 0.8, env: 2, a: 0.01, d: 0.5 }, noise: { hz: 4000, q: 0.5, g: 0.04, a: 0.3, d: 0.5, s: 1 }, amp: { a: 0.05, d: 1, s: 0.5, r: 1.5 }, level: 0.8 }, // 99 atmosphere
	{ osc: [...det("saw", 12), { w: "square", r: 2, g: 0.3 }], filter: { f: 6000, track: 0.2, q: 1 }, trem: { rate: 0.4, depth: 0.15 }, amp: { a: 0.3, s: 1, r: 1.2 }, level: 0.6 }, // 100 brightness
	{ osc: [{ w: "saw" }], filter: { f: 700, track: 0.3, q: 10, lfo: { rate: 0.6, depth: 2 } }, pitch: { from: -1200, t: 0.5 }, vib: { rate: 3, depth: 40, delay: 0.5 }, amp: { a: 0.8, s: 1, r: 1 }, level: 0.6 }, // 101 goblins
	{ osc: [{ w: "tri" }, { w: "saw", d: 5, g: 0.5 }], filter: { f: 2000, track: 0.3, q: 0.8 }, trem: { w: "sawtooth", rate: 4, depth: 0.8 }, amp: { a: 0.01, d: 2, s: 0.4, r: 1.5 } }, // 102 echoes
	{ osc: [{ w: "sine" }], fm: { r: 0.5, i: 4, s: 1 }, vib: { rate: 7, depth: 250, delay: 0 }, filter: { f: 2000, track: 0.3, q: 8, lfo: { rate: 2, depth: 0.6 } }, amp: { a: 0.05, s: 1, r: 0.6 }, level: 0.7 }, // 103 sci-fi

	/* ---- ethnic ---- */
	{ pluck: { decay: 4, bright: 0.9, pick: 0.08, stretch: 0.85, buzz: 0.6, seconds: 3 }, formants: [[2500, 2, 5]], amp: { a: 0.001, s: 1, r: 0.4 }, level: 0.8 }, // 104 sitar
	{ pluck: { decay: 1.2, bright: 0.95, pick: 0.08, stretch: 0.75, seconds: 1.4 }, formants: [[600, 1, 6], [2500, 1.5, 5]], amp: { a: 0.001, s: 1, r: 0.1 } }, // 105 banjo
	{ pluck: { decay: 1.5, bright: 0.9, pick: 0.06, stretch: 0.6, buzz: 0.4, seconds: 1.6 }, formants: [[1200, 2, 6]], amp: { a: 0.001, s: 1, r: 0.1 } }, // 106 shamisen
	{ pluck: { decay: 2.5, bright: 0.7, pick: 0.15, stretch: 0.5 }, formants: [[300, 1, 4]], vib: { rate: 5, depth: 8, delay: 0.45 }, amp: { a: 0.001, s: 1, r: 0.3 } }, // 107 koto
	{ modal: [[1, 1, 0.9], [6.1, 0.3, 0.12], [9.6, 0.1, 0.05]], noise: { type: "lowpass", hz: 400, q: 0.7, g: 0.25, d: 0.01, s: 0 }, amp: { a: 0.001, s: 1, r: 0.4 }, keyDecay: 0.4 }, // 108 kalimba
	{ osc: [{ w: "rich:0.6" }, { w: "rich:0.9", r: 0.25, g: 0.45 }], formants: [[1200, 3, 10]], filter: { f: 4000, track: 0, q: 0.6, vel: 0 }, amp: { a: 0.03, s: 1, r: 0.05 }, level: 0.5 }, // 109 bag pipe
	str([[500, 2, 6], [3000, 2, 6]], { drive: 0.1, filter: { f: 4500, track: 0.3, q: 0.6 }, vib: { rate: 6, depth: 20, delay: 0.1 }, amp: { a: 0.03, d: 0.3, s: 0.9, r: 0.12 } }), // 110 fiddle
	{ osc: [{ w: "rich:0.45" }], formants: [[1300, 5, 14], [3000, 3, 8], [300, 0.7, -10]], vib: { rate: 6, depth: 28, delay: 0.15 }, pitch: { from: -100, t: 0.06 }, amp: { a: 0.03, s: 1, r: 0.08 }, level: 0.35 }, // 111 shanai

	/* ---- percussive ---- */
	{ modal: [[1, 1, 1], [2.76, 0.6, 0.6], [5.4, 0.4, 0.3], [8.93, 0.3, 0.2]], noise: { type: "highpass", hz: 7000, q: 0.7, g: 0.12, d: 0.2, s: 0 }, amp: { a: 0.001, s: 1, r: 1 }, keyDecay: 0.3, transpose: 24 }, // 112 tinkle bell
	{ modal: [[1, 1, 0.35], [2.24, 0.4, 0.2], [3.74, 0.25, 0.12]], noise: { hz: 3000, q: 1, g: 0.2, d: 0.005, s: 0 }, amp: { a: 0.001, s: 1, r: 0.3 }, keyDecay: 0.2, transpose: 12 }, // 113 agogo
	{ modal: [[1, 1, 0.9], [2, 0.6, 0.7], [3, 0.25, 0.4], [4.2, 0.1, 0.2]], noise: { r: 3, q: 1, g: 0.1, d: 0.01, s: 0 }, amp: { a: 0.002, s: 1, r: 0.4 }, keyDecay: 0.3 }, // 114 steel drums
	{ modal: [[1, 1, 0.08], [2.4, 0.4, 0.05]], noise: { r: 2, q: 2, g: 0.3, d: 0.004, s: 0 }, amp: { a: 0.001, s: 1, r: 0.1 }, transpose: 12 }, // 115 woodblock
	{ modal: [[0.25, 1, 0.6], [0.375, 0.4, 0.3], [0.52, 0.2, 0.2]], noise: { type: "lowpass", hz: 300, q: 0.7, g: 0.8, d: 0.08, s: 0 }, pitch: { from: 200, t: 0.05 }, amp: { a: 0.001, s: 1, r: 0.6 }, keyDecay: 0.1 }, // 116 taiko
	{ modal: [[0.5, 1, 0.45], [0.8, 0.3, 0.2]], noise: { r: 2, q: 1, g: 0.25, d: 0.02, s: 0 }, pitch: { from: 300, t: 0.08 }, amp: { a: 0.001, s: 1, r: 0.4 }, keyDecay: 0.2 }, // 117 melodic tom
	{ osc: [{ w: "sine", r: 0.5 }, { w: "tri", r: 0.5, g: 0.3 }], noise: { r: 4, q: 0.8, g: 0.12, d: 0.03, s: 0 }, pitch: { from: 1200, t: 0.06 }, amp: { a: 0.001, d: 0.5, s: 0, r: 0.2 }, keyDecay: 0.2 }, // 118 synth drum
	{ noise: { type: "highpass", r: 10, q: 0.7, g: 0.6, a: 1.6, d: 0.05, s: 1, sweep: 2.5, st: 1.6 }, osc: [], amp: { a: 1.6, d: 0.1, s: 0, r: 0.15 }, keyDecay: 0 }, // 119 reverse cymbal

	/* ---- sound effects ---- */
	{ osc: [], noise: { r: 4, q: 6, g: 1, a: 0.005, d: 0.15, s: 0, sweep: 0.5, st: 0.15 }, amp: { a: 0.002, d: 0.2, s: 0, r: 0.1 }, keyDecay: 0, level: 4 }, // 120 guitar fret noise
	{ osc: [], noise: { r: 3, q: 1.2, g: 1, a: 0.15, d: 0.3, s: 0.8 }, filter: { f: 3000, track: 0.3, q: 0.5, lfo: { rate: 0.3, depth: 0.4 } }, amp: { a: 0.15, s: 1, r: 0.3 } }, // 121 breath noise
	{ osc: [], noise: { type: "lowpass", hz: 900, q: 0.5, g: 1, a: 0.5, d: 1, s: 1 }, filter: { f: 1200, track: 0.3, q: 0.5, lfo: { rate: 0.12, depth: 1.5 } }, trem: { rate: 0.12, depth: 0.8 }, amp: { a: 1.5, s: 1, r: 2 } }, // 122 seashore
	{ osc: [{ w: "sine", r: 4 }], vib: { rate: 14, depth: 500, delay: 0 }, trem: { w: "triangle", rate: 7, depth: 0.95 }, pitch: { from: 700, t: 0.05 }, amp: { a: 0.01, s: 1, r: 0.1 }, transpose: 12, level: 0.7 }, // 123 bird tweet
	{ osc: [{ w: "soft:0.6" }, { w: "soft:0.6", r: 1.26 }], filter: { f: 3000, track: 0, q: 0.6, vel: 0 }, trem: { w: "triangle", rate: 18, depth: 1 }, amp: { a: 0.01, s: 1, r: 0.05 }, level: 0.6 }, // 124 telephone ring
	{ osc: [{ w: "tri", r: 0.25, g: 0.3 }], noise: { type: "lowpass", hz: 350, q: 1, g: 1, a: 0.3, d: 0.5, s: 1 }, trem: { w: "sawtooth", rate: 12, depth: 0.9 }, amp: { a: 0.5, s: 1, r: 1 } }, // 125 helicopter
	{ loop: "applause", osc: [], amp: { a: 0.3, s: 1, r: 1 } }, // 126 applause
	{ osc: [{ w: "sine", r: 0.25 }], noise: { type: "lowpass", hz: 1500, q: 0.7, g: 1.2, a: 0.001, d: 0.3, s: 0 }, pitch: { from: 1200, t: 0.03 }, amp: { a: 0.001, d: 0.5, s: 0, r: 0.2 }, keyDecay: 0 }, // 127 gunshot
];

/* Loudness trims in dB, measured: bench/gm-bench.js plays middle C at velocity 100
   and takes its loudest 50 ms; these bring every program near the same level. */
export const GM_TRIM_DB = [-1,-0.5,3.5,3.5,-4.5,-6.5,6.5,11.5,1,0.5,1.5,1,3,5,-3,8.5,1.5,0.5,-2,-0.5,0,-6.5,-1,-6.5,9.5,10.5,11.5,8,17.5,1.5,5.5,0,15.5,11,11,-3,8.5,-2,-1.5,-1.5,-0.5,-4,-3,0.5,-2,12,9,-1,-6,-4.5,-1.5,-2,-1.5,-9.5,0,9.5,5.5,5.5,0,7.5,-4,3,-0.5,-3,4,-2.5,-4,-8,13,13,9.5,-2.5,-1.5,-1,-2,-1.5,-1.5,-1,-1.5,-1.5,1,0,-2,-2,2,5.5,3.5,1,-6,-4,-0.5,-1.5,-6.5,-5.5,-2,-2,2,2,-1.5,1.5,1.5,2.5,0,0,8,10,6.5,11.5,1.5,8.5,-6,14.5,1,4,0.5,9,2,3,1,16,17,14.5,17,3.5,6,12.5,13.5,3];