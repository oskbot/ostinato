/*
  Rhythm as data: what the Rhythm section of the library shows, and the one-bar tunes that
  <beat-tap notes>, <entry-card rest> and the rest page play. Pure, no DOM.

  RHYTHMS  [{ id, name, line, about, lesson, madeOf, partOf, example: { degrees, rest, bpm } }]
           degrees: semitones above the root, one per beat; rest: the silent beats, 1-based;
           lesson: the step that introduces it; madeOf / partOf: [{ path, name }] (lesson paths)
  rhythmById(id)
  tuneNotes(example, root)  the example on a root (0 = C, 60 the C it starts from): midi per beat
  tuneBar({ notes, rests, bpm, click })  one bar to play: a click on each beat (high on one) and
           a note on every beat that isn't a rest (0-based rests); a project for audio/player.js
*/
export const RHYTHMS = [
	{
		id: "rest",
		name: "Rest",
		line: "A beat you count and don't play.",
		about: "A rest keeps its place in the bar. The beats go on through it, so the note after it still lands on time: the silence is part of the tune, not a stop.",
		lesson: { path: "ex/time/004-move-the-gap", name: "Move the gap" },
		madeOf: [{ path: "ex/time/002-count-to-four", name: "Beats and bars" }],
		partOf: [{ path: "ex/time/005-backbeat", name: "Backbeat" }],
		example: { degrees: [7, 4, 0, 0], rest: [3], bpm: 90 },
	},
];

export const rhythmById = (id) => RHYTHMS.find((r) => r.id === id) || null;

export const tuneNotes = (example, root = 0) => example.degrees.map((d) => 60 + root + d);

export const tuneBar = ({ notes, rests = [], bpm = 0, click = true }) => {
	const n = notes.length;
	const S = n * 4;
	const clicks = click ? Array.from({ length: n }, (_, i) => ({ step: i * 4, len: 1, midi: i ? 77 : 76, vel: (i ? 0.45 : 0.7) * 127 })) : [];
	const tune = notes.flatMap((midi, i) => (rests.includes(i) ? [] : [{ step: i * 4, len: 3, midi, vel: 100 }]));
	return { bpm, beats: n, stepsPerBeat: 4, len: S, once: true, count: { first: [76, 0.85], rest: [77, 0.55] }, tracks: [{ drums: true, clips: [{ len: S, notes: clicks }] }, { program: 0, clips: [{ len: S, notes: tune }] }] };
};
