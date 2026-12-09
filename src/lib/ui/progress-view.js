import { resolve } from "$app/paths";
import { subscribe as progressOf, read as progressRead, reset as resetProgress, restore as restoreProgress } from "../store/progress.js";
import { subscribe as foundOf, history, snapshot as foundSnapshot, reset as resetFound, restore as restoreFound } from "../store/found.js";
import { chordBySlug } from "../music/library.js";
import { intervalById } from "../music/intervals.js";
import { scaleById } from "../music/scales.js";
import { ui, pageLang, named } from "../i18n/index.js";
import { icon } from "./icons.js";

/*
  <progress-view data-total="14"></progress-view>
  Steps done (the meter; total is the lesson count, baked in at build time so
  it shows at once) and what you've found, kept on this device, by day.
  Starts in the fresh state (0 done, nothing found yet) and fills itself in.

  A "Start over" at the bottom (and a small clear on each section) opens a
  <dialog> saying what it clears (lesson progress, your last step, what
  you've found) and what stays (scratches, projects, favourites, settings),
  then shows an Undo toast until you leave the page.
*/
const NAME = {
	chord: (id) => chordBySlug(id) && named(chordBySlug(id).symbol),
	interval: (id) => intervalById(id)?.name,
	scale: (id) => scaleById(id)?.name,
};
const nameOf = (x) => NAME[x.kind]?.(x.id);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// what each scope does, as i18n keys: button label, dialog body, toast
const SCOPE = {
	all: { button: "start_over", body: "start_over_clears", done: "start_over_done" },
	lessons: { button: "clear_lessons", body: "clear_lessons_clears", done: "start_over_done" },
	found: { button: "clear_found", body: "clear_found_clears", done: "start_over_done" },
};

export default class ProgressView extends HTMLElement {
	connectedCallback() {
		if (this._unsub) return;
		const lang = pageLang();
		const total = Number(this.getAttribute("data-total") || 0);
		this.innerHTML = `
			<p lang="${lang}" data-ui><meter min="0" max="${total}" value="0"></meter> ${esc(ui("progress_done", { n: 0, of: total }))}</p>
			<p name="clear-lessons-wrap" lang="${lang}" data-ui hidden><button name="clear-lessons" type="button">${esc(ui("clear_lessons"))}</button></p>
			<h2 lang="${lang}" data-ui>${esc(ui("found_title"))}</h2>
			<div name="found" lang="${lang}" data-ui><p>${esc(ui("found_empty"))}</p></div>
			<p name="clear-found-wrap" lang="${lang}" data-ui hidden><button name="clear-found" type="button">${esc(ui("clear_found"))}</button></p>
			<p name="over" lang="${lang}" data-ui hidden><button name="start-over" type="button">${esc(ui("start_over"))}</button></p>
			<dialog name="confirm" aria-labelledby="start-over-title" closedby="any">
				<header><h2 id="start-over-title" lang="${lang}"></h2><button name="close" type="button" aria-label="${esc(ui("close"))}" title="${esc(ui("close"))}">${icon("close")}</button></header>
				<p name="body" lang="${lang}"></p>
				<p lang="${lang}">${esc(ui("start_over_keeps"))}</p>
				<footer><button name="cancel" type="button" lang="${lang}">${esc(ui("cancel"))}</button><button name="go" type="button" lang="${lang}"></button></footer>
			</dialog>
			<p name="toast" role="status" lang="${lang}" hidden></p>`;
		this.$meter = this.querySelector("meter");
		this.$text = this.$meter.nextSibling;
		this.$dialog = this.querySelector('dialog[name="confirm"]');
		this.$toast = this.querySelector('[name="toast"]');
		this.querySelector('[name="start-over"]').addEventListener("click", () => this.openConfirm("all"));
		this.querySelector('[name="clear-lessons"]').addEventListener("click", () => this.openConfirm("lessons"));
		this.querySelector('[name="clear-found"]').addEventListener("click", () => this.openConfirm("found"));
		this.$dialog.querySelector('[name="cancel"]').addEventListener("click", () => this.$dialog.close());
		this.$dialog.querySelector('[name="close"]').addEventListener("click", () => this.$dialog.close());
		this.$dialog.addEventListener("click", (e) => e.target === this.$dialog && this.$dialog.close());
		this.$dialog.querySelector('[name="go"]').addEventListener("click", () => this.confirmReset());
		this._done = 0;
		this._foundCount = 0;
		this._unsubs = [progressOf((s) => this.renderProgress(s, total)), foundOf((s) => this.renderFound(history(s)))];
	}
	disconnectedCallback() {
		this._unsubs?.forEach((u) => u());
		this._unsubs = null;
	}
	openConfirm(scope) {
		this._scope = scope;
		const s = SCOPE[scope];
		this.$dialog.querySelector("h2").textContent = ui(s.button);
		this.$dialog.querySelector('[name="body"]').textContent = ui(s.body);
		this.$dialog.querySelector('[name="go"]').textContent = ui(s.button);
		this.$dialog.showModal();
	}
	confirmReset() {
		const scope = this._scope;
		this.$dialog.close();
		const beforeProgress = scope !== "found" ? progressRead() : null;
		const beforeFound = scope !== "lessons" ? foundSnapshot() : null;
		if (scope !== "found") resetProgress();
		if (scope !== "lessons") resetFound();
		this.showToast(SCOPE[scope].done, () => {
			if (beforeProgress) restoreProgress(beforeProgress);
			if (beforeFound) restoreFound(beforeFound);
		});
	}
	showToast(key, undo) {
		this.$toast.textContent = "";
		this.$toast.append(document.createTextNode(ui(key) + " "));
		const btn = Object.assign(document.createElement("button"), { type: "button", textContent: ui("undo") });
		btn.addEventListener("click", () => {
			undo();
			this.$toast.hidden = true;
		});
		this.$toast.append(btn);
		this.$toast.hidden = false;
	}
	renderProgress(progress, total) {
		const done = Object.values(progress.steps || {}).filter((s) => s?.done).length;
		this.$meter.value = done;
		this.$text.textContent = " " + ui("progress_done", { n: done, of: total });
		this._done = done;
		this.querySelector('[name="clear-lessons-wrap"]').hidden = !done;
		this.updateOver();
	}
	renderFound(days) {
		const lang = pageLang();
		const $found = this.querySelector('[name="found"]');
		if (!$found) return;
		this._foundCount = days.reduce((n, d) => n + d.items.length, 0);
		this.querySelector('[name="clear-found-wrap"]').hidden = !this._foundCount;
		this.updateOver();
		if (!days.length) {
			$found.innerHTML = `<p>${esc(ui("found_empty"))}</p>`;
			return;
		}
		$found.innerHTML = days
			.map(
				(d) => `
			<h3 lang="${lang}" data-ui><time datetime="${d.day}">${esc(this.dayName(d.day))}</time></h3>
			<ul lang="${lang}" data-ui>${d.items
				.filter(nameOf)
				.map((x) => `<li><a href="${esc(resolve(`/library/${x.kind}s/${x.id}`))}">${esc(nameOf(x))}</a> <small>${esc(ui(`kind_${x.kind}`))}</small></li>`)
				.join("")}</ul>`,
			)
			.join("");
	}
	updateOver() {
		this.querySelector('[name="over"]').hidden = !this._done && !this._foundCount;
	}
	dayName(day) {
		return new Date(`${day}T12:00:00`).toLocaleDateString(pageLang(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
	}
}
