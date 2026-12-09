/** the path, in order. Stages without a folder yet are where it's going.
    Plain data: content.js and tools/gen-lesson-list.mjs (which writes /ex) both read it. */
export const STAGES = [
	{ folder: "ex/intro", title: "Find your way", about: "Make a sound, read the black keys like a map, name every white key." },
	{ folder: "ex/practice", title: "First chords", about: "One hand shape, four chords, and a band to play them with." },
	{ folder: "ex/studio", title: "Build a groove", about: "Loop a bass line you play, layer chords on it, add drums, keep it: your first track, start to end." },
	{ folder: "ex/ear", title: "Hear it", about: "Tell major from minor with your eyes shut. Intervals, the bricks chords are made of." },
	{ folder: "ex/sevenths", title: "Into jazz", about: "Seventh chords, the ii–V–I, and your first swing." },
	{ folder: "ex/songs", title: "Songs", about: "Gypsy Woman's bass and organ riff, over a house beat, with both hands." },
	{ title: "Standards", about: "Lead sheets, Autumn Leaves, the blues, left hand shells under a melody." },
	{ title: "Voicings", about: "Rootless voicings, voice leading, playing with a bass player." },
	{ title: "Bill Evans", about: "Waltz for Debby, Peace Piece: touch, space and reharmonisation." },
];
