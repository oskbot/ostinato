/** the path, in order. Stages without a folder yet are where it's going.
    Plain data: content.js and tools/gen-lesson-list.mjs (which writes /ex) both read it. */
/** steps that moved or went: old path -> the step that took its place. Its old address
    redirects there (a static page) and saved progress maps over; tests/content.js checks
    every lesson file git ever removed is here. */
export const MOVED = {
	"ex/intro/001-without-a-piano": "ex/intro/001-make-a-sound",
	"ex/intro/002-piano-layout-introduction": "ex/intro/002-twos-and-threes",
	"ex/intro/003-the-notes-and-the-keys": "ex/intro/003-the-white-keys",
	"ex/intro/004-piano-keyboard-note-sound": "ex/intro/001-make-a-sound",
	"ex/practice/002-c-major-scale": "ex/intro/003-the-white-keys",
	"ex/practice/003-find-every-c": "ex/intro/002-twos-and-threes",
	"ex/practice/005-four-chord-loop": "ex/practice/004-triad-shape",
	"ex/practice/006-the-pull-home": "ex/practice/005-the-pull-home",
	"ex/theory/001-intervals": "ex/ear/002-intervals",
	"ex/time/003-backbeat": "ex/time/005-backbeat",
	"ex/time/004-with-the-band": "ex/time/006-with-the-band",
};
/** a path as it is now: a moved step's new one, else itself */
export const movedTo = (path) => (path && MOVED[path]) || path;

export const STAGES = [
	{ folder: "ex/intro", title: "Find your way", about: "Make a sound, read the black keys like a map, name every white key." },
	{ folder: "ex/time", title: "Keep time", about: "Tap along to a click, count a bar, copy a tune with a silent beat and move it, play a backbeat, keep time with the drums." },
	{ folder: "ex/practice", title: "First chords", about: "One hand shape, four chords, and a band to play them with." },
	{ folder: "ex/studio", title: "Build a groove", about: "Loop a bass line you play, layer chords on it, add drums, keep it: your first track, start to end." },
	{ folder: "ex/ear", title: "Hear it", about: "Tell major from minor with your eyes shut. Intervals, the bricks chords are made of." },
	{ folder: "ex/sevenths", title: "Into jazz", about: "Seventh chords, the ii–V–I, and your first swing." },
	{ folder: "ex/songs", title: "Songs", about: "Gypsy Woman's bass and organ riff, over a house beat, with both hands." },
	{ title: "Standards", about: "Lead sheets, Autumn Leaves, the blues, left hand shells under a melody." },
	{ title: "Voicings", about: "Rootless voicings, voice leading, playing with a bass player." },
	{ title: "Bill Evans", about: "Waltz for Debby, Peace Piece: touch, space and reharmonisation." },
];
