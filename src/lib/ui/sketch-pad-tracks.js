/* <sketch-pad>'s tracks: the clips of a link, picking, adding, removing and muting one, the tracks popover. Methods mixed into SketchPad. */
import { tidy } from "../music/clip.js";
import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";
import { GM_PROGRAMS } from "../piano/synths/gm-names.js";
import { gmSoundId, DRUMS_ID } from "../piano/synths/gm.js";

export const tracks = {
	/* a link came in: this pad edits its first clip and keeps the rest, playing along */
	adopt(clips, active = 0) {
		this.active = Math.min(active, clips.length - 1);
		this.clip = clips[this.active];
		this.rest = { others: clips.filter((_, i) => i !== this.active), extra: clips.extra || [], bars: clips.bars };
	},
	/* the track to edit: it takes the roll; the one before goes on playing, hollow */
	pick(i) {
		const list = this.all();
		if (i === this.active || !list[i]) return;
		this.adopt(Object.assign(list, { extra: this.rest.extra, bars: this.rest.bars }), i);
		this.selected = -1;
		this.show(true);
		this.showTracks();
		this.say("sketch_track_now", { name: this.trackName(i) });
	},
	/* a change to the tracks (add, remove, mute) as one step back for undo */
	snapshot() {
		this.undos.push({ text: this.text, active: this.active, ids: this.project?.ids.slice() });
		if (this.undos.length > 100) this.undos.shift();
	},
	retrack(list, active, say) {
		this.adopt(Object.assign(list, { extra: this.rest.extra, bars: this.rest.bars }), active);
		this.selected = -1;
		this.save();
		this.show(true);
		this.showTracks();
		if (say) this.say(...say);
		if (this.playing) this.play();
	},
	/* + Track: an empty one on the same grid, to record or draw into; it becomes the one edited */
	addTrack() {
		if (this.recording || this.counting) return;
		this.snapshot();
		const c = this.clip;
		const list = [...this.all(), tidy({ bpm: c.bpm, beats: c.beats, steps: c.steps, swing: c.swing, bars: c.bars, program: 0 })];
		this.project?.ids.push(null);
		this.retrack(list, list.length - 1, ["sketch_track_added", { name: this.trackName(list.length - 1) }]);
	},
	removeTrack(i) {
		const list = this.all();
		if (list.length < 2 || this.recording || this.counting) return;
		this.snapshot();
		const name = this.trackName(i);
		list.splice(i, 1);
		this.project?.ids.splice(i, 1);
		this.retrack(list, Math.min(this.active > i ? this.active - 1 : this.active, list.length - 1), ["sketch_track_removed", { name }]);
	},
	/* muted: kept and shown, not heard (the link's m on its clip) */
	muteTrack(i) {
		const list = this.all();
		if (!list[i]) return;
		this.snapshot();
		list[i] = tidy({ ...list[i], muted: !list[i].muted });
		this.retrack(list, this.active);
	},
	trackName(i) {
		if (this.names?.[i]) return this.names[i];
		return i ? ui("sketch_layer", { n: i }) : ui("sketch_track");
	},
	/* "Acoustic Grand Piano", "Drums"; short: the family, "Piano", "Bass" (what you'll hear, on the Track button) */
	soundName(c, short = false) {
		if (c.drums) return ui(short ? "tf_drums_short" : "tf_drums");
		const p = GM_PROGRAMS[c.program ?? 0];
		return short ? ui("tf_" + p.family) : p.name;
	},
	/* the dock plays what the edited track is (the clip is the one truth: the dock's sound is lent from it, never kept beside it) */
	syncDock() {
		const pa = document.querySelector("piano-audio");
		if (!pa?.lend || !this.hasAttribute("link")) return;
		// the simple editor's drums are tapped on the grid: the keys keep the tune's sound
		const simple = this.hasAttribute("simple");
		const c = simple ? this.simpleTune() : this.clip;
		const name = this.trackName(simple ? this.all().indexOf(c) : this.active);
		pa.lend(c.drums ? DRUMS_ID : c.sound || gmSoundId(c.program ?? 0), name);
	},
	/* the dock's sound changed (its picker, a MIDI program change): the edited track follows, saved with the project */
	onDockSound(e) {
		const id = e.detail?.id;
		// the simple editor: the keys play the tune, nothing here follows them
		if (!id || !this.hasAttribute("link") || this.hasAttribute("simple") || this.recording || this.counting) return;
		const c = this.clip;
		const gm = id.match(/^gm-(\d+)$/);
		if (id === DRUMS_ID) return c.drums ? undefined : this.set({ ...c, drums: true, sound: null });
		if (gm) return this.set({ ...c, drums: false, sound: null, program: Number(gm[1]) });
		this.set({ ...c, drums: false, sound: id });
	},
	showTracks() {
		if (!this.$track) return;
		this.syncDock();
		const c = this.clip;
		const label = ui("sketch_track_label", { name: this.trackName(this.active), sound: this.soundName(c) });
		this.$track.setAttribute("aria-label", label);
		this.$track.title = label;
		// a kit shows a drum, the same size as the words on the button
		if (c.drums) this.$track.innerHTML = icon("drum");
		else this.$track.textContent = this.soundName(c, true);
		const esc = (s) => String(s).replace(/[&<>"]/g, (x) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[x]);
		const list = this.all();
		this.$tracks.querySelector('[name="list"]').innerHTML = list
			.map((x, i) => {
				const name = esc(this.trackName(i));
				const mute = esc(ui(x.muted ? "sketch_unmute" : "sketch_mute", { name: this.trackName(i) }));
				const drop = esc(ui("sketch_remove_track", { name: this.trackName(i) }));
				return `<div name="row"><label><input type="radio" name="sketch-track" value="${i}" ${i === this.active ? "checked" : ""}><span><b>${name}</b> <small>${esc(this.soundName(x))}</small></span></label><button type="button" name="mute" value="${i}" aria-pressed="${!!x.muted}" aria-label="${mute}" title="${mute}">${icon(x.muted ? "mute" : "volume")}</button>${list.length > 1 ? `<button type="button" name="remove" value="${i}" aria-label="${drop}" title="${drop}">${icon("close")}</button>` : ""}</div>`;
			})
			.join("");
		this.$sound.value = c.drums ? "drums" : String(c.program ?? 0);
		this.$soundLabel.textContent = ui("sketch_track_sound", { name: this.trackName(this.active) });
	},
};
