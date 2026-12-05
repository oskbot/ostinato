/*
  General MIDI Level 1: the 128 melodic programs in 16 families of 8,
  and the percussion map on channel 10 (keys 35–81).
  Pure data, no audio: numbers and names as the spec writes them.
*/

export const GM_FAMILIES = [
	{ id: "piano", name: "Piano" },
	{ id: "chromatic-percussion", name: "Chromatic Percussion" },
	{ id: "organ", name: "Organ" },
	{ id: "guitar", name: "Guitar" },
	{ id: "bass", name: "Bass" },
	{ id: "strings", name: "Strings" },
	{ id: "ensemble", name: "Ensemble" },
	{ id: "brass", name: "Brass" },
	{ id: "reed", name: "Reed" },
	{ id: "pipe", name: "Pipe" },
	{ id: "synth-lead", name: "Synth Lead" },
	{ id: "synth-pad", name: "Synth Pad" },
	{ id: "synth-effects", name: "Synth Effects" },
	{ id: "ethnic", name: "Ethnic" },
	{ id: "percussive", name: "Percussive" },
	{ id: "sound-effects", name: "Sound Effects" },
];

const NAMES = [
	// piano
	"Acoustic Grand Piano", "Bright Acoustic Piano", "Electric Grand Piano", "Honky-tonk Piano",
	"Electric Piano 1", "Electric Piano 2", "Harpsichord", "Clavinet",
	// chromatic percussion
	"Celesta", "Glockenspiel", "Music Box", "Vibraphone", "Marimba", "Xylophone", "Tubular Bells", "Dulcimer",
	// organ
	"Drawbar Organ", "Percussive Organ", "Rock Organ", "Church Organ", "Reed Organ", "Accordion", "Harmonica", "Tango Accordion",
	// guitar
	"Acoustic Guitar (nylon)", "Acoustic Guitar (steel)", "Electric Guitar (jazz)", "Electric Guitar (clean)",
	"Electric Guitar (muted)", "Overdriven Guitar", "Distortion Guitar", "Guitar Harmonics",
	// bass
	"Acoustic Bass", "Electric Bass (finger)", "Electric Bass (pick)", "Fretless Bass", "Slap Bass 1", "Slap Bass 2", "Synth Bass 1", "Synth Bass 2",
	// strings
	"Violin", "Viola", "Cello", "Contrabass", "Tremolo Strings", "Pizzicato Strings", "Orchestral Harp", "Timpani",
	// ensemble
	"String Ensemble 1", "String Ensemble 2", "Synth Strings 1", "Synth Strings 2", "Choir Aahs", "Voice Oohs", "Synth Voice", "Orchestra Hit",
	// brass
	"Trumpet", "Trombone", "Tuba", "Muted Trumpet", "French Horn", "Brass Section", "Synth Brass 1", "Synth Brass 2",
	// reed
	"Soprano Sax", "Alto Sax", "Tenor Sax", "Baritone Sax", "Oboe", "English Horn", "Bassoon", "Clarinet",
	// pipe
	"Piccolo", "Flute", "Recorder", "Pan Flute", "Blown Bottle", "Shakuhachi", "Whistle", "Ocarina",
	// synth lead
	"Lead 1 (square)", "Lead 2 (sawtooth)", "Lead 3 (calliope)", "Lead 4 (chiff)", "Lead 5 (charang)", "Lead 6 (voice)", "Lead 7 (fifths)", "Lead 8 (bass + lead)",
	// synth pad
	"Pad 1 (new age)", "Pad 2 (warm)", "Pad 3 (polysynth)", "Pad 4 (choir)", "Pad 5 (bowed)", "Pad 6 (metallic)", "Pad 7 (halo)", "Pad 8 (sweep)",
	// synth effects
	"FX 1 (rain)", "FX 2 (soundtrack)", "FX 3 (crystal)", "FX 4 (atmosphere)", "FX 5 (brightness)", "FX 6 (goblins)", "FX 7 (echoes)", "FX 8 (sci-fi)",
	// ethnic
	"Sitar", "Banjo", "Shamisen", "Koto", "Kalimba", "Bag pipe", "Fiddle", "Shanai",
	// percussive
	"Tinkle Bell", "Agogo", "Steel Drums", "Woodblock", "Taiko Drum", "Melodic Tom", "Synth Drum", "Reverse Cymbal",
	// sound effects
	"Guitar Fret Noise", "Breath Noise", "Seashore", "Bird Tweet", "Telephone Ring", "Helicopter", "Applause", "Gunshot",
];

export const slug = (name) =>
	name.toLowerCase().replace(/\+/g, " ").replace(/[()]/g, "").trim().replace(/[^a-z0-9]+/g, "-");

/** [{ program: 0..127, id: "acoustic-grand-piano", name, family }] */
export const GM_PROGRAMS = NAMES.map((name, program) => ({
	program,
	id: slug(name),
	name,
	family: GM_FAMILIES[program >> 3].id,
}));

const DRUM_NAMES = {
	35: "Acoustic Bass Drum", 36: "Bass Drum 1", 37: "Side Stick", 38: "Acoustic Snare", 39: "Hand Clap",
	40: "Electric Snare", 41: "Low Floor Tom", 42: "Closed Hi-Hat", 43: "High Floor Tom", 44: "Pedal Hi-Hat",
	45: "Low Tom", 46: "Open Hi-Hat", 47: "Low-Mid Tom", 48: "Hi-Mid Tom", 49: "Crash Cymbal 1",
	50: "High Tom", 51: "Ride Cymbal 1", 52: "Chinese Cymbal", 53: "Ride Bell", 54: "Tambourine",
	55: "Splash Cymbal", 56: "Cowbell", 57: "Crash Cymbal 2", 58: "Vibraslap", 59: "Ride Cymbal 2",
	60: "Hi Bongo", 61: "Low Bongo", 62: "Mute Hi Conga", 63: "Open Hi Conga", 64: "Low Conga",
	65: "High Timbale", 66: "Low Timbale", 67: "High Agogo", 68: "Low Agogo", 69: "Cabasa",
	70: "Maracas", 71: "Short Whistle", 72: "Long Whistle", 73: "Short Guiro", 74: "Long Guiro",
	75: "Claves", 76: "Hi Wood Block", 77: "Low Wood Block", 78: "Mute Cuica", 79: "Open Cuica",
	80: "Mute Triangle", 81: "Open Triangle",
};

/** [{ key: 35..81, id: "acoustic-bass-drum", name }] */
export const GM_DRUMS = Object.entries(DRUM_NAMES).map(([key, name]) => ({ key: Number(key), id: slug(name), name }));

/** GM drums that cut each other off: a closed hat chokes the open one, and so on */
export const DRUM_CHOKE = { 42: "hat", 44: "hat", 46: "hat", 71: "whistle", 72: "whistle", 73: "guiro", 74: "guiro", 78: "cuica", 79: "cuica", 80: "triangle", 81: "triangle" };

export const DRUM_CHANNEL = 9; // channel 10, counted from 0
