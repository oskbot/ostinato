/* Where <sketch-pad>'s clip comes from and goes back to: the address, the attribute, your last sketch, a recording, a built-in song. Methods mixed into SketchPad. */
import { decode, tidy } from "../music/clip.js";
import { transport } from "../audio/transport.js";
import { ui } from "../i18n/index.js";
import { currentId as currentScratchId, programAt, get as getRecording, loopOf, layersOf, updateDoc, isOwn, phraseOf, tempoAt, clickAt, createRecording } from "../store/recordings.js";
import { songProject, jamProject } from "../music/projects.js";
import { when } from "./recording-list.js";

export const DRAFT = "ostinato:sketch";

export const sources = {
	/* where the clip comes from: the address, the attribute, your last sketch, or nothing yet */
	load() {
		// ?r=<id>: a scratch from Projects and scratches (or home's pencil): its loop and layers, as tracks, saved back into it
		const q = new URLSearchParams(location.search);
		// scratch: this tab's own scratch (a lesson builds on what you played a step before)
		const r = (this.hasAttribute("link") && q.get("r")) || (this.hasAttribute("scratch") && currentScratchId());
		if (r) return void this.fromRecording(r);
		if (this.hasAttribute("scratch")) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.show(true);
			return this.say("sketch_no_scratch");
		}
		// ?song=<riff>&bars=1+3 or ?jam=Am.F.C.G&feel=rock: the band's music as tracks, built in until you change it
		if (this.hasAttribute("link") && (q.get("song") || q.get("jam"))) return void this.fromBuiltIn(q);
		if (this.hasAttribute("link") && this.fromAddress()) return;
		const own = decode(this.getAttribute("clip"));
		let draft = null;
		try {
			draft = this.hasAttribute("link") && decode(localStorage.getItem(DRAFT));
		} catch (e) {}
		const clip = own || draft;
		clip ? this.adopt(clip) : (this.clip = tidy({ bpm: this.bpm, bars: 2 }));
		this.show(true);
		this.say(clip ? "sketch_recorded" : "sketch_hint");
	},
	/*
	  A recording as a project: its newest loop and that loop's layers, each a track (its edited version when it
	  has one, else its grid as played). With no loop yet, the last phrase you played, cut as home's ↻ would.
	  Edits go back into the same clips (store/recordings.js updateDoc): edited beside as played, never over it.
	*/
	async fromRecording(id) {
		const doc = await getRecording(id);
		if (!doc) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.show(true);
			return this.say("recording_gone");
		}
		let loop = loopOf(doc);
		let cut = null;
		if (!loop) {
			// no loop yet: the last phrase of your own notes, as home's ↻ would cut it (kept once you edit)
			const own = doc.tracks[0].notes.filter(isOwn).map((n) => ({ ...n, off: n.off ?? n.on + 200 }));
			if (!own.length) {
				this.clip = tidy({ bpm: this.bpm, bars: 2 });
				this.show(true);
				return this.say("sketch_hint");
			}
			const phrase = phraseOf(own, Infinity);
			const { bpm, beats } = tempoAt(doc, phrase[0].on, transport);
			loop = cut = { id: Date.now().toString(36), kind: "loop", ...loopClip(own, { from: phrase[0].on, to: phrase.at(-1).on, click: clickAt(doc, phrase[0].on), bpm, beats }), program: programAt(doc, phrase[0].on) ?? 0 };
		}
		const layers = layersOf(doc, loop.id);
		const asClip = (c, program = 0) => {
			const e = c.edited;
			const g = e?.grid || c.grid;
			return tidy({ bpm: g.bpm, beats: g.beats, steps: g.steps, bars: g.bars, swing: 0.5, notes: g.notes, program: e?.program ?? program, drums: !!(e ? e.drums : c.drums), muted: !!e?.muted });
		};
		const clips = [asClip(loop, loop.program ?? programAt(doc, loop.from) ?? 0), ...layers.map((t) => asClip(t.clips[0], t.prog?.[0]?.[1] ?? 0))];
		this.project = { id, loop, cut, ids: [loop.id, ...layers.map((t) => t.id)] };
		// a song or jam made yours keeps its parts' names and its chords
		const own = doc.source === "song" || doc.source === "jam";
		this.names = own ? [doc.tracks[0].name, ...layers.map((t) => t.name)] : null;
		doc.changes ? this.$roll.setAttribute("chords", JSON.stringify(doc.changes)) : this.$roll.removeAttribute("chords");
		this.undos = [];
		this.adopt(Object.assign(clips, { extra: [], bars: clips[0].bars }));
		this.selected = -1;
		this.show(true);
		this.showTracks();
		// "10:46 AM · 1 bar · + Layer 1": which scratch, how long, what plays along
		const bars = clips[0].bars === 1 ? ui("sketch_bars_1") : ui("sketch_bars", { n: clips[0].bars });
		const head = `${doc.title || when(doc.startedAt, true)} · ${bars}`;
		this.say(clips.length > 1 ? "sketch_opened_more" : "sketch_opened_own", { bars: head, others: clips.slice(1).map((_, i) => ui("sketch_layer", { n: i + 1 })).join(", ") });
	},
	fromBuiltIn(q) {
		const num = (k) => Number(q.get(k)) || undefined;
		const p = q.get("song")
			? songProject(q.get("song"), { bars: q.get("bars"), bpm: num("bpm"), feel: q.get("feel") })
			: jamProject({ chords: q.get("jam").split(/[.\s]+/).filter(Boolean), feel: q.get("feel") || "rock", bpm: num("bpm") || 70, voiceLead: q.has("vl") });
		if (!p) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.show(true);
			return this.say("sketch_bad_link");
		}
		// a lesson's "you play": that track muted, so you play it over the rest
		const mute = (q.get("mute") || "").split(/[\s,+]+/).map((m) => (m === "piano" ? p.names[0] : m));
		const clips = p.clips.map((c, i) => tidy({ ...c, muted: mute.includes(p.names[i]) }));
		this.builtin = p;
		this.names = p.names.map((n) => ui("band_part_" + n));
		this.undos = [];
		this.adopt(Object.assign(clips, { extra: [], bars: clips[0].bars }), 0);
		this.$roll.setAttribute("chords", JSON.stringify(p.changes));
		this.selected = -1;
		this.show(true);
		this.showTracks();
		this.say("sketch_opened_more", { bars: p.title, others: this.names.slice(1).join(", ") });
	},
	/* the first change to a built-in song or jam makes it yours: a project in the list, "Gypsy Woman, 11:40 AM" */
	async fork() {
		const p = this.builtin;
		this.builtin = null;
		const list = this.all();
		const at = new Date().toISOString();
		const edited = (c) => ({ at, grid: { bpm: c.bpm, beats: c.beats, steps: c.steps, bars: c.bars, notes: c.notes }, program: c.program, drums: c.drums, muted: !!c.muted });
		const loopId = Date.now().toString(36);
		const c0 = list[0];
		const loop = { id: loopId, kind: "loop", from: null, to: null, play: "grid", free: { len: 0, notes: [] }, grid: edited(c0).grid, edited: edited(c0), use: "edited" };
		const layers = list.slice(1).map((c, i) => {
			const id = "layer-" + loopId + i;
			return { id, name: this.trackName(i + 1), ch: 0, role: "layer", prog: [[0, c.program]], ctl: [], notes: [], clips: [{ id, kind: "layer", of: loopId, from: null, len: null, play: "grid", free: { len: 0, notes: [] }, grid: edited(c).grid, edited: edited(c), use: "edited" }] };
		});
		const id = await createRecording({
			source: p.kind,
			title: `${p.title}, ${when(at, true)}`,
			chords: p.chords,
			changes: p.changes,
			tracks: [{ name: this.trackName(0), ch: 0, role: null, prog: [[0, c0.program]], ctl: [], notes: [], clips: [loop] }, ...layers],
		});
		this.project = { id, loop, cut: null, ids: [loopId, ...layers.map((l) => l.id)] };
		// the address is this project's now: a reload opens it, not the built-in
		const u = new URL(location.href);
		for (const k of ["song", "jam", "bars", "feel", "bpm", "mute", "vl"]) u.searchParams.delete(k);
		u.searchParams.set("r", id);
		history.replaceState(history.state, "", u.pathname + u.search + u.hash);
		this.say("sketch_forked", { name: `${p.title}, ${when(at, true)}` });
	},
	/* edits back into the recording, a moment after the last one */
	saveBack() {
		const p = this.project;
		if (!p) return;
		clearTimeout(this._backTimer);
		this._backTimer = setTimeout(() => {
			const list = this.all();
			const at = new Date().toISOString();
			const edited = (c) => ({ at, grid: { bpm: c.bpm, beats: c.beats, steps: c.steps, bars: c.bars, notes: c.notes }, program: c.program, drums: c.drums, muted: !!c.muted });
			updateDoc(p.id, (doc) => {
				const loops = doc.tracks[0].clips || (doc.tracks[0].clips = []);
				let loop = loops.find((c) => c.id === p.loop.id);
				if (!loop) loops.push((loop = { ...p.loop }));
				loop.edited = edited(list[0]);
				loop.use = "edited";
				// the layers: as they are here now (one added here is drawn, not cut from the take; one removed here goes)
				const keep = new Set();
				list.slice(1).forEach((c, i) => {
					let id = p.ids[i + 1];
					let t = id && doc.tracks.find((x) => x.id === id);
					if (!t) {
						id = p.ids[i + 1] = "layer-" + Date.now().toString(36) + i;
						t = { id, name: ui("layer_name", { n: i + 1 }), ch: 0, role: "layer", prog: [[0, c.program]], ctl: [], notes: [], clips: [{ id, kind: "layer", of: loop.id, from: null, len: null, play: "grid", free: { len: loop.free.len, notes: [] }, grid: { ...edited(c).grid } }] };
						doc.tracks.push(t);
					}
					keep.add(id);
					t.clips[0].edited = edited(c);
					t.clips[0].use = "edited";
				});
				doc.tracks = doc.tracks.filter((x) => x.role !== "layer" || x.clips?.[0]?.of !== loop.id || keep.has(x.id));
			});
		}, 400);
	},
	fromAddress() {
		const h = location.hash;
		if (!h || h.length < 2) return false;
		if (this.hasAttribute("link") && decodeURIComponent(h.slice(1)) === this._written) return true;
		const clips = decode(h);
		this.stopAll();
		if (!clips) {
			this.clip = tidy({ bpm: this.bpm, bars: 2 });
			this.rest = { others: [], extra: [] };
			this.show();
			this.say("sketch_bad_link");
			return true;
		}
		this.undos = [];
		this.adopt(clips);
		this.selected = -1;
		this._written = this.text;
		this.toggleAttribute("fresh", true);
		this.show(true);
		// more clips than this one: they play along, and say so (editing them comes later)
		const more = this.rest.others.length;
		// "1 bar · + Layer 1": the others named as the layers they are (Play says the rest)
		const bars = this.clip.bars === 1 ? ui("sketch_bars_1") : ui("sketch_bars", { n: this.clip.bars });
		const others = this.rest.others.map((_, i) => ui("sketch_layer", { n: i + 1 })).join(", ");
		this.say(more ? "sketch_opened_more" : "sketch_opened", { bars, n: this.clip.notes.length, others });
		return true;
	},
};
