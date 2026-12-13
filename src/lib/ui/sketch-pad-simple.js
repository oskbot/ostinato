/*
  <sketch-pad simple>: the same pad, the same project, fewer things: your tune as one lane you
  see (not edit), one row of drum steps under it (a Kick on the eighths of one bar: tap to put
  one in or take it out), and Play, Undo, Save. More drops `simple`: the whole pad, on the same
  project, nothing reloaded. A link opens it with ?simple. Methods mixed into SketchPad.

  The drum row is a track of the project like any other (drums: true, one bar, looping under the
  tune): made at the first tap, then edited with set(), so undo, saving back into the project and
  studio:do { action: "track", drums: true } are the pad's own. Save writes now and says "Saved"
  only once the store has (save:state, onSave).
*/
import { tidy } from "../music/clip.js";
import { player } from "../audio/player.js";
import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";
import { studio } from "../studio.js";
import "./step-grid.js";

const KICK = 36;
const CELLS = 8; // eighths of one bar of four

export const SIMPLE_STYLE = `
sketch-pad sketch-simple { display: none; }
sketch-pad[simple] sketch-simple { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--space-3); }
sketch-pad[simple] > sketch-bar, sketch-pad[simple] sketch-stage > piano-roll, sketch-pad[simple] sketch-stage > note-fall, sketch-pad[simple] sketch-stage > sketch-list { display: none !important; }
sketch-pad[simple] sketch-stage { flex: none; min-height: 3rem; }
sketch-pad sketch-simple > div[name="bar"] { display: flex; gap: var(--space-2); }
sketch-pad sketch-simple > div[name="bar"] > button { flex: 1 1 0; min-height: 2.9rem; display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-width: 0; padding: 0 var(--space-1); font: inherit; font-weight: 600; white-space: nowrap; overflow: hidden; }
sketch-pad sketch-simple > div[name="bar"] > button:disabled { opacity: 0.35; }
sketch-pad sketch-simple sketch-lane { display: grid; grid-template-columns: 3.4rem repeat(${CELLS}, minmax(0, 1fr)); min-width: 0; gap: var(--space-1); align-items: center; }
sketch-pad sketch-simple sketch-lane > b { font-size: 0.75rem; font-weight: 600; color: var(--color-text-info, gray); }
sketch-pad sketch-simple sketch-lane > i { height: 2.4rem; border-radius: 0.35rem; box-shadow: inset 0 0 0 1px #0001; background: var(--color-bg, #f4f4f4); display: grid; place-items: center; font-style: normal; }
sketch-pad sketch-simple sketch-lane > i[on]::after { content: ""; width: 0.9rem; height: 0.9rem; border-radius: 50%; background: currentColor; }
sketch-pad sketch-simple sketch-lane > i[now] { outline: 3px solid var(--color-hint-deep, orange); outline-offset: -3px; }
sketch-pad sketch-simple step-grid step-cells, sketch-pad sketch-simple step-grid step-row { grid-template-columns: 3.4rem 1fr; }
sketch-pad sketch-simple step-grid step-cells { grid-template-columns: repeat(${CELLS}, minmax(0, 1fr)) !important; }
sketch-pad sketch-simple step-grid button[name="step"] { height: 2.9rem; }
sketch-pad sketch-simple > button[name="more"] { justify-self: start; min-height: 2.75rem; padding: 0 var(--space-4); font: inherit; }
`;

export const simple = {
	/* the simple parts, built once beside the full ones */
	buildSimple() {
		const el = document.createElement("sketch-simple");
		el.innerHTML = `<div name="bar"><button type="button" name="s-play"></button><button type="button" name="s-undo">${icon("undo")} ${ui("sketch_undo")}</button><button type="button" name="s-save">${icon("check")} ${ui("save")}</button></div>
<sketch-lane role="img"><b aria-hidden="true">${ui("simple_tune")}</b>${"<i></i>".repeat(CELLS)}</sketch-lane>
<step-grid></step-grid>
<button type="button" name="more">${ui("simple_more")}</button>`;
		this.querySelector("sketch-stage").before(el);
		this.$simple = el;
		this.$sPlay = el.querySelector('[name="s-play"]');
		this.$sGrid = el.querySelector("step-grid");
		this.$sLane = el.querySelector("sketch-lane");
		this.$sPlay.addEventListener("click", () => this.togglePlay());
		el.querySelector('[name="s-undo"]').addEventListener("click", () => this.undo());
		el.querySelector('[name="s-save"]').addEventListener("click", () => this.simpleSave());
		el.querySelector('[name="more"]').addEventListener("click", () => this.simpleMore());
		this.$sGrid.addEventListener("step:toggle", (e) => {
			e.stopPropagation();
			this.simpleToggle(e.detail.step);
		});
	},
	/* the tune: the first track that isn't a kit (the one you came with) */
	simpleTune() {
		return this.all().find((c) => !c.drums) || this.clip;
	},
	showSimple() {
		if (!this.$simple) return;
		const list = this.all();
		const tune = this.simpleTune();
		const per = tune.steps / CELLS;
		const kit = list.find((c) => c.drums);
		const on = (c, i, midi) => c.notes.some((n) => n.step < c.steps && Math.floor(n.step / per) === i && (midi == null || n.midi === midi));
		const row = Array.from({ length: CELLS }, (_, i) => (kit && on(kit, i, KICK) ? "x" : ".")).join("");
		if (this.$sGrid.getAttribute("rows") !== `${KICK}:${row}`) this.$sGrid.setAttribute("rows", `${KICK}:${row}`);
		const cells = [...this.$sLane.querySelectorAll("i")];
		cells.forEach((c, i) => c.toggleAttribute("on", on(tune, i)));
		this.$sLane.setAttribute("aria-label", ui("simple_tune_label", { n: cells.filter((c) => c.hasAttribute("on")).length }));
		this.press(this.$sPlay, !!this.playing, this.playing ? "stop" : "play", this.playing ? "sketch_stop" : "sketch_play");
		this.$sPlay.insertAdjacentText("beforeend", " " + ui(this.playing ? "sketch_stop" : "sketch_play"));
		this.$sPlay.disabled = !this.hasNotes();
		this.$simple.querySelector('[name="s-undo"]').disabled = !this.undos.length;
	},
	/* the step lit as it's heard (frame) */
	simpleStep(step) {
		if (!this.$simple || !this.hasAttribute("simple")) return;
		const tune = this.simpleTune();
		const per = tune.steps / CELLS;
		const i = step < 0 ? -1 : Math.floor((step % tune.steps) / per);
		if (String(i) === this.$sGrid.getAttribute("step")) return;
		this.$sGrid.setAttribute("step", i);
		this.$sLane.querySelectorAll("i").forEach((c, k) => c.toggleAttribute("now", k === i));
	},
	/* a tap on the drum row: a Kick in or out on that eighth (the first one makes the drum track) */
	simpleToggle(cell) {
		if (this.recording || this.counting) return;
		const list = this.all();
		const tune = this.simpleTune();
		const step = cell * (tune.steps / CELLS);
		const k = list.findIndex((c) => c.drums);
		if (k < 0) {
			this.snapshot();
			list.push(tidy({ bpm: tune.bpm, beats: tune.beats, steps: tune.steps, swing: tune.swing, bars: 1, drums: true, notes: [{ midi: KICK, step, len: 1, vel: 100 }] }));
			this.project?.ids.push(null);
			if (this.names) this.names = [...this.names, ui("tf_drums")];
			this.retrack(list, list.length - 1);
			this.simpleAfter();
			// a track with notes in it, a kit: what "add drums" waits for (set() says it for every later tap)
			return void studio("track", { drums: true, notes: 1, tracks: list.length });
		}
		if (this.active !== k) this.adopt(Object.assign(list, { extra: this.rest.extra, bars: this.rest.bars }), k);
		const c = this.clip;
		const has = c.notes.some((n) => n.midi === KICK && n.step === step);
		this.set({ ...c, notes: has ? c.notes.filter((n) => !(n.midi === KICK && n.step === step)) : [...c.notes, { midi: KICK, step, len: 1, vel: 100 }] });
		this.simpleAfter();
	},
	/* what plays follows the row at once, without a restart */
	simpleAfter() {
		if (this.playing) player.update("sketch", this.playable(this.all(), this.clip));
		this.showSimple();
	},
	/* Save: written now; "Saved" comes from the store once it is (onSave) */
	simpleSave() {
		if (this.project) this.saveBack(true);
		else this.save();
	},
	/* the whole pad, on the same project */
	simpleMore() {
		this.removeAttribute("simple");
		if (this.hasAttribute("link")) {
			const u = new URL(location.href);
			u.searchParams.delete("simple");
			history.replaceState(history.state, "", u.pathname + u.search + u.hash);
		}
		this.show(true);
	},
};
