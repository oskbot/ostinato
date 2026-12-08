import { resolve } from "$app/paths";
import { subscribe as progressOf } from "../store/progress.js";
import { subscribe as recordingOf, phrase } from "../store/recordings.js";
import { continueStep, tidyTitle } from "../content.js";
import { quantise } from "../music/clip.js";
import { appendToSketch } from "../favourite.js";
import { ui, pageLang } from "../i18n/index.js";

/*
  <note-scratch data-slot="tool"></note-scratch>
  Home's workspace: the piano open, what you play rising above the keys
  (this session's recording) as falling... rising notes, one quiet line into
  learning (pick up your lesson, or start one), and + Sketch to keep the
  last phrase you played. No attributes; it reads the progress and
  recording stores itself.
*/
export default class NoteScratch extends HTMLElement {
	connectedCallback() {
		if (this.$fall) return;
		const lang = pageLang();
		this.innerHTML = `
			<div name="line" lang="${lang}">
				<nav aria-label="${ui("nav_lessons")}" data-ui>
					<a name="continue"></a>
					<a name="all" href="${resolve("/ex")}">${ui("all_steps")}</a>
				</nav>
				<button type="button" name="keep" data-ui="box" disabled>+ ${ui("keep_sketch_short")}</button>
			</div>
			<output aria-live="polite" lang="${lang}"></output>
			<note-fall live direction="up"></note-fall>`;
		this.$continue = this.querySelector('[name="continue"]');
		this.$keep = this.querySelector('[name="keep"]');
		this.$output = this.querySelector("output");
		this.$fall = this.querySelector("note-fall");
		this.$keep.addEventListener("click", () => this.keep());

		this._unsubs = [
			progressOf((s) => {
				const next = continueStep(s);
				if (next) {
					this.$continue.href = resolve(`/${next.path}`);
					this.$continue.title = tidyTitle(next.title);
					this.$continue.textContent = `${ui("pick_up")} ›`;
				} else {
					this.$continue.href = resolve("/ex/intro/001-make-a-sound");
					this.$continue.removeAttribute("title");
					this.$continue.textContent = `${ui("start_learning")} ›`;
				}
			}),
			recordingOf((rec) => {
				if (!rec) return;
				this.$fall.origin = rec.origin;
				this.$fall.notes = rec.tracks[0].notes;
				if (rec.tracks[0].notes.at(-1)?.off == null) {
					this.kept = false;
					this.$output.textContent = "";
				}
				this.$keep.disabled = false;
			}),
		];
	}
	disconnectedCallback() {
		this._unsubs?.forEach((u) => u());
		this._unsubs = null;
	}
	// + Sketch: the last phrase, on the sketch's grid (90 bpm sixteenths), after what's in the sketch
	keep() {
		if (this.kept) return void (location.href = resolve("/tools/sketchpad"));
		const notes = phrase();
		if (!notes.length) return void (this.$output.textContent = ui("scratch_nothing"));
		const t0 = notes[0].on;
		const grid = quantise(
			notes.map((n) => ({ ...n, on: n.on - t0, off: n.off - t0 })),
			{ bpm: 90, steps: 16, beats: 4 },
		);
		// a long phrase: its last 8 bars
		const last = Math.max(...grid.map((n) => n.step));
		const cut = Math.max(0, Math.floor(last / 16) - 7) * 16;
		const moved = grid.filter((n) => n.step >= cut).map((n) => ({ ...n, step: n.step - cut }));
		let text = null;
		try {
			text = appendToSketch(localStorage.getItem("ostinato:sketch"), moved);
			if (text) localStorage.setItem("ostinato:sketch", text);
		} catch {
			text = null;
		}
		this.kept = !!text;
		if (this.kept) {
			this.$keep.remove();
			const open = Object.assign(document.createElement("a"), { textContent: ui("keep_added_short") });
			open.setAttribute("name", "open");
			open.href = resolve("/tools/sketchpad");
			this.querySelector('[name="line"]').append(open);
		}
		this.$output.textContent = text ? ui("scratch_kept", { n: moved.length }) : ui("sketch_full", { max: 8 });
	}
}
