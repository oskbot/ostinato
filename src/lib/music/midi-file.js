/*
  Standard MIDI Files, written and read, no dependencies.

  writeMidi({ name, bpm, beats, ppq, tracks: [{ name, program, ch, drums, notes: [{ tick, dur, midi, vel }] }] })
    -> Uint8Array: a type-1 file. Track 0 holds the name, the tempo and the time signature;
       then one track per track, its name, its program, its notes (note on / note off).
  readMidi(bytes) -> { format, ppq, name, bpm, beats, tracks: [{ name, program, ch, notes: [{ tick, dur, midi, vel }] }] }
    type 0 and 1: notes, names, program changes, the first tempo and time signature;
    sysex and other meta skipped. Enough to check what we write, and to read it back later.

  ticks(ms, bpm, ppq): ms at a tempo, as ticks.
*/
export const PPQ = 480;
export const ticks = (ms, bpm, ppq = PPQ) => Math.round((ms / (60000 / bpm)) * ppq);

const vlq = (n) => {
	const out = [n & 0x7f];
	while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
	return out;
};
const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const text = (s) => [...new TextEncoder().encode(String(s ?? ""))];
const chunk = (id, data) => [...text(id), ...u32(data.length), ...data];
const meta = (type, data) => [0xff, type, ...vlq(data.length), ...data];

/* events [{ tick, bytes }] in time order (a note off before a note on at the same tick) -> a track chunk */
const track = (events) => {
	events.sort((a, b) => a.tick - b.tick || a.order - b.order);
	let last = 0;
	const data = [];
	for (const e of events) {
		data.push(...vlq(Math.max(0, e.tick - last)), ...e.bytes);
		last = Math.max(last, e.tick);
	}
	data.push(0, 0xff, 0x2f, 0); // end of track
	return chunk("MTrk", data);
};

export function writeMidi({ name = "", bpm = 120, beats = 4, ppq = PPQ, tracks = [] }) {
	const usPerBeat = Math.round(60000000 / bpm);
	const head = [
		{ tick: 0, order: 0, bytes: meta(0x03, text(name)) },
		{ tick: 0, order: 0, bytes: meta(0x51, [(usPerBeat >> 16) & 255, (usPerBeat >> 8) & 255, usPerBeat & 255]) },
		{ tick: 0, order: 0, bytes: meta(0x58, [beats, 2, 24, 8]) }, // beats / quarter notes
	];
	const body = tracks.map((t, i) => {
		// one channel per track (10 is the drums'), so a tool keeps them apart
		const ch = t.drums ? 9 : (i >= 9 ? i + 1 : i) & 15;
		const ev = [{ tick: 0, order: 0, bytes: meta(0x03, text(t.name || `Track ${i + 1}`)) }];
		if (!t.drums) ev.push({ tick: 0, order: 1, bytes: [0xc0 | ch, (t.program ?? 0) & 127] });
		for (const n of t.notes || []) {
			const midi = n.midi & 127;
			const vel = Math.max(1, Math.min(127, Math.round(n.vel ?? 100)));
			ev.push({ tick: Math.max(0, n.tick), order: 3, bytes: [0x90 | ch, midi, vel] });
			ev.push({ tick: Math.max(0, n.tick) + Math.max(1, n.dur), order: 2, bytes: [0x80 | ch, midi, 0] });
		}
		return track(ev);
	});
	const header = chunk("MThd", [0, 1, 0, 1 + body.length, (ppq >> 8) & 255, ppq & 255]);
	return new Uint8Array([...header, ...track(head), ...body.flat()]);
}

export function readMidi(bytes) {
	const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let p = 0;
	const str = (n) => String.fromCharCode(...b.slice(p, (p += n)));
	const u32r = () => ((b[p++] << 24) | (b[p++] << 16) | (b[p++] << 8) | b[p++]) >>> 0;
	const u16 = () => (b[p++] << 8) | b[p++];
	const readVlq = () => {
		let n = 0, c;
		do {
			c = b[p++];
			n = (n << 7) | (c & 0x7f);
		} while (c & 0x80);
		return n;
	};
	if (str(4) !== "MThd") throw new Error("not a MIDI file");
	const hl = u32r();
	const format = u16(), count = u16(), ppq = u16();
	p += hl - 6;
	if (format > 1) throw new Error("type 2 MIDI files aren't read");
	const out = { format, ppq, name: "", bpm: 120, beats: 4, tracks: [] };
	for (let t = 0; t < count && p < b.length; t++) {
		if (str(4) !== "MTrk") throw new Error("bad track");
		const end = u32r() + p;
		const tr = { name: "", program: null, ch: null, notes: [] };
		const open = new Map();
		let tick = 0, status = 0, tempoSeen = false;
		while (p < end) {
			tick += readVlq();
			let s = b[p];
			if (s & 0x80) p++;
			else s = status;
			if (s === 0xff) {
				const type = b[p++], len = readVlq();
				const d = b.slice(p, (p += len));
				if (type === 0x03) tr.name = new TextDecoder().decode(d);
				if (type === 0x51 && !tempoSeen) (out.bpm = Math.round((60000000 / ((d[0] << 16) | (d[1] << 8) | d[2])) * 100) / 100), (tempoSeen = true);
				if (type === 0x58) out.beats = d[0];
				continue;
			}
			if (s === 0xf0 || s === 0xf7) {
				p += readVlq();
				continue;
			}
			status = s;
			const kind = s & 0xf0, ch = s & 15;
			const d1 = b[p++], d2 = kind === 0xc0 || kind === 0xd0 ? 0 : b[p++];
			if (kind === 0xc0) (tr.program = d1), (tr.ch = ch);
			if (kind === 0x90 && d2 > 0) {
				open.set(ch * 128 + d1, { tick, midi: d1, vel: d2 });
				tr.ch ??= ch;
			} else if (kind === 0x80 || (kind === 0x90 && d2 === 0)) {
				const n = open.get(ch * 128 + d1);
				if (n) (tr.notes.push({ ...n, dur: tick - n.tick }), open.delete(ch * 128 + d1));
			}
		}
		p = end;
		tr.notes.sort((a, z) => a.tick - z.tick || a.midi - z.midi);
		out.tracks.push(tr);
	}
	out.name = out.tracks[0]?.name || "";
	return out;
}

/* a file name from a title: "scratch-2026-12-09-1046.mid" */
export const fileName = (title) =>
	(String(title || "scratch").normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").toLowerCase() || "scratch") + ".mid";
