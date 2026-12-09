import { resolve } from "$app/paths";
import { subscribe as progressOf, read as progressSnapshot, reset as resetProgress, restore as restoreProgress } from "../store/progress.js";
import { subscribe as foundOf, history, snapshot as foundSnapshot, reset as resetFound, restore as restoreFound } from "../store/found.js";
import { describe } from "../favourite.js";
import { chordBySlug } from "../music/library.js";
import { intervalById, intervalNotes } from "../music/intervals.js";
import { scaleById, midiOf } from "../music/scales.js";
import { ui, pageLang } from "../i18n/index.js";
import { icon } from "./icons.js";

/*
  <progress-view></progress-view>
  Goes right after /progress's <lesson-list> (the same one /ex has, so it
  already shows done marks and counts: no bare meter here). This adds what
  you've found, as the same rows <favourites-list> uses (an <entry-card>
  each, ▶ and its own ⋯), and the clears: a small trash icon under the
  lessons and found it clears (hidden until there's something to clear),
  and Start over at the bottom for both. Each is immediate, with the same
  "moved to trash" wording and Undo as the scratches on /recordings (no
  confirm dialog: that's the pattern already here, reused, not a new one).
*/
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const UNDO_MS = 6000;
// what each clear does, as an entry's { ref, kind } the library already finds notes for
const notesFor = (x) => {
	if (x.kind === "chord") return chordBySlug(x.id)?.voicing;
	if (x.kind === "interval") {
		const iv = intervalById(x.id);
		return iv && intervalNotes(iv).midi;
	}
	if (x.kind === "scale") {
		const s = scaleById(x.id);
		return s && midiOf(s.steps, x.root || "C");
	}
};
const row = (f) => `
	<li>
		<entry-card notes="${f.notes.join(" ")}" gap="${f.gap}" label="${esc(f.title)}">
			${f.href ? `<a href="${esc(resolve(f.href) + (f.query || ""))}"><strong>${esc(f.title)}</strong><small>${esc(f.sub)}</small></a>` : `<div><strong>${esc(f.title)}</strong><small>${esc(f.sub)}</small></div>`}
		</entry-card>
	</li>`;

export default class ProgressView extends HTMLElement {
	connectedCallback() {
		if (this._unsub) return;
		const lang = pageLang();
		this.innerHTML = `
			<p name="clear-lessons-wrap" lang="${lang}" data-ui hidden><button name="clear-lessons" type="button">${icon("trash")} ${esc(ui("clear_lessons"))}</button></p>
			<h2 lang="${lang}" data-ui>${esc(ui("found_title"))}</h2>
			<div name="found" lang="${lang}" data-ui><p>${esc(ui("found_empty"))}</p></div>
			<p name="clear-found-wrap" lang="${lang}" data-ui hidden><button name="clear-found" type="button">${icon("trash")} ${esc(ui("clear_found"))}</button></p>
			<p name="over" lang="${lang}" data-ui hidden><button name="start-over" type="button">${icon("trash")} ${esc(ui("start_over"))}</button></p>
			<p name="said" role="status" lang="${lang}"></p>`;
		this.querySelector('[name="clear-lessons"]').addEventListener("click", () => this.clear("lessons"));
		this.querySelector('[name="clear-found"]').addEventListener("click", () => this.clear("found"));
		this.querySelector('[name="start-over"]').addEventListener("click", () => this.clear("all"));
		this.$said = this.querySelector('[name="said"]');
		this._done = 0;
		this._foundCount = 0;
		this._unsubs = [progressOf((s) => this.renderProgress(s)), foundOf((s) => this.renderFound(history(s)))];
	}
	disconnectedCallback() {
		this._unsubs?.forEach((u) => u());
		this._unsubs = null;
		clearTimeout(this._undoTimer);
	}
	renderProgress(progress) {
		this._done = Object.values(progress.steps || {}).filter((s) => s?.done).length;
		this.querySelector('[name="clear-lessons-wrap"]').hidden = !this._done;
		this.updateOver();
	}
	renderFound(days) {
		const $found = this.querySelector('[name="found"]');
		if (!$found) return;
		this._foundCount = days.reduce((n, d) => n + d.items.length, 0);
		this.querySelector('[name="clear-found-wrap"]').hidden = !this._foundCount;
		this.updateOver();
		const lang = pageLang();
		$found.innerHTML = !days.length
			? `<p>${esc(ui("found_empty"))}</p>`
			: days
					.map(
						(d) => `
			<h3 lang="${lang}" data-ui><time datetime="${d.day}">${esc(this.dayName(d.day))}</time></h3>
			<ul lang="${lang}" data-ui>${d.items
				.map((x) => describe({ kind: x.kind, ref: x.id, root: x.root, notes: notesFor(x) }))
				.filter((f) => f.notes.length)
				.map(row)
				.join("")}</ul>`,
					)
					.join("");
	}
	updateOver() {
		this.querySelector('[name="over"]').hidden = !this._done && !this._foundCount;
	}
	clear(scope) {
		const beforeProgress = scope !== "found" ? progressSnapshot() : null;
		const beforeFound = scope !== "lessons" ? foundSnapshot() : null;
		if (scope !== "found") resetProgress();
		if (scope !== "lessons") resetFound();
		this.$said.innerHTML = `${esc(ui("progress_cleared"))} <button type="button" name="undo">${esc(ui("undo"))}</button>`;
		this.$said.querySelector('[name="undo"]').addEventListener("click", () => {
			clearTimeout(this._undoTimer);
			this.$said.textContent = "";
			if (beforeProgress) restoreProgress(beforeProgress);
			if (beforeFound) restoreFound(beforeFound);
		});
		clearTimeout(this._undoTimer);
		this._undoTimer = setTimeout(() => (this.$said.textContent = ""), UNDO_MS);
	}
	dayName(day) {
		return new Date(`${day}T12:00:00`).toLocaleDateString(pageLang(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
	}
}
