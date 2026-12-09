import { resolve } from "$app/paths";
import { list, rename, trash, untrash, destroy, summary, order, subscribe, TRASH_DAYS } from "../store/recordings.js";
import { icon } from "./icons.js";
import { BUILT_INS } from "../music/projects.js";
import { ui, pageLang } from "../i18n/index.js";

/*
  <recording-list></recording-list>
  Projects and scratches: everything you played, saved on this device
  (store/recordings.js). Named ones (projects) first, then scratches, newest
  first. A row opens the recording on Home (?r=<id>), where it plays again;
  its sketches open in the Sketchpad. ✎ names one (a project; an empty name
  makes it a scratch again), 🗑 moves it to the trash ("Moved to trash ·
  Undo" for a few seconds). The trash is folded at the bottom: Restore,
  Delete for ever, Empty trash; what sits there 30 days goes on its own.
  Nothing else is ever deleted. No attributes.
*/
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const UNDO_MS = 6000;

/** "3:05", "1:02:09" */
export const duration = (ms) => {
	const s = Math.round(ms / 1000);
	const hms = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
	return (hms[0] ? `${hms[0]}:${String(hms[1]).padStart(2, "0")}` : `${hms[1]}`) + `:${String(hms[2]).padStart(2, "0")}`;
};
// one formatter per language and style: making one costs a few ms on a phone, and home names its scratch on every note
const formats = new Map();
const format = (opts) => {
	const k = pageLang() + JSON.stringify(opts);
	if (!formats.has(k)) formats.set(k, new Intl.DateTimeFormat(pageLang(), opts));
	return formats.get(k);
};
export const when = (iso, short) => {
	const d = new Date(iso);
	const today = short && d.toDateString() === new Date().toDateString();
	return format(today ? { timeStyle: "short" } : { dateStyle: "medium", timeStyle: "short" }).format(d);
};
/** the day, only when it isn't today ("Dec 8, 2026"), else nothing */
const notToday = (iso) => (new Date(iso).toDateString() === new Date().toDateString() ? "" : format({ dateStyle: "medium" }).format(new Date(iso)));
/** its name, or for a scratch "Scratch, 9 Dec 2026, 18:04" (short: today's only "Scratch, 18:04") */
export const recordingName = (doc, short = false) => doc.title || ui("scratch_name", { date: when(doc.startedAt, short) });

export default class RecordingList extends HTMLElement {
	connectedCallback() {
		if (this._on) return;
		this._on = true;
		this.innerHTML = `<div name="list"></div><p name="said" role="status"></p>`;
		this.$list = this.querySelector('[name="list"]');
		this.$said = this.querySelector('[name="said"]');
		this._click = (e) => this.onClick(e);
		this._submit = (e) => this.onSubmit(e);
		this._key = (e) => e.key === "Escape" && e.target.closest("form") && (e.preventDefault(), this.render());
		this.addEventListener("click", this._click);
		this.addEventListener("submit", this._submit);
		this.addEventListener("keydown", this._key);
		// this tab's recording grows while the page is open: refresh at most every few seconds
		this._unsub = subscribe(() => {
			if (this._soon || this.querySelector("form")) return;
			this._soon = setTimeout(() => ((this._soon = 0), this.render()), this.docs ? 3000 : 0);
		});
	}
	disconnectedCallback() {
		this._unsub?.();
		this._on = false;
		clearTimeout(this._soon);
		clearTimeout(this._undoTimer);
	}
	async render(focus) {
		if (!this._on) return;
		this.docs = order(await list());
		const live = this.docs.filter((d) => !d.trashedAt);
		const binned = this.docs.filter((d) => d.trashedAt);
		const meta = (d) => {
			// a song or jam made yours: what it is and how many tracks, not notes you played
			// its name says the time already: the day only when it isn't today
			if (d.source === "song" || d.source === "jam") return [notToday(d.startedAt), ui("recording_" + d.source), ui("recording_tracks", { n: d.tracks.filter((t) => t.clips?.length).length })].filter(Boolean).join(" · ");
			const { ms, n } = summary(d);
			return [d.title ? when(d.startedAt) : null, duration(ms), ui(n === 1 ? "recording_note" : "recording_notes", { n })].filter(Boolean).join(" · ");
		};
		const row = (d) => {
			const name = recordingName(d);
			const clips = (d.clips || [])
				.map((c, i) => `<a name="sketch" href="${esc(resolve("/tools/sketchpad") + "#" + c)}">${esc(ui("recording_sketch", { n: i + 1 }))}</a>`)
				.join("");
			return `<li data-id="${esc(d.id)}">
				<a name="open" href="${esc(resolve("/") + "?r=" + encodeURIComponent(d.id))}"><strong>${esc(name)}</strong><small>${esc(meta(d))}</small></a>
				${clips ? `<span name="sketches">${clips}</span>` : ""}
				<span name="tools">
					<a name="sketchpad" href="${esc(resolve("/tools/sketchpad") + "?r=" + encodeURIComponent(d.id))}" title="${esc(ui("recording_sketchpad", { name }))}" aria-label="${esc(ui("recording_sketchpad", { name }))}">${icon("roll")}</a>
					<button type="button" name="rename" title="${esc(ui("recording_rename", { name }))}" aria-label="${esc(ui("recording_rename", { name }))}">${icon("edit")}</button>
					<button type="button" name="trash" title="${esc(ui("recording_remove", { name }))}" aria-label="${esc(ui("recording_remove", { name }))}">${icon("trash")}</button>
				</span>
			</li>`;
		};
		const binRow = (d) => {
			const name = recordingName(d);
			return `<li data-id="${esc(d.id)}">
				<span name="open"><strong>${esc(name)}</strong><small>${esc(meta(d))}</small></span>
				<span name="tools">
					<button type="button" name="untrash" title="${esc(ui("recording_restore_name", { name }))}" aria-label="${esc(ui("recording_restore_name", { name }))}">${icon("undo")}</button>
					<button type="button" name="destroy" title="${esc(ui("recording_destroy_name", { name }))}" aria-label="${esc(ui("recording_destroy_name", { name }))}">${icon("close")}</button>
				</span>
			</li>`;
		};
		const part = (key, docs) => (docs.length ? `<h2>${esc(ui(key))}</h2><ul>${docs.map(row).join("")}</ul>` : "");
		const open = this.querySelector('details[name="trash"]')?.open;
		this.$list.innerHTML =
			(live.length ? part("recordings_projects", live.filter((d) => d.title)) + part("recordings_scratches", live.filter((d) => !d.title)) : `<p>${esc(ui("recordings_empty"))}</p>`) +
			this.builtIns() +
			(binned.length
				? `<details name="trash"${open ? " open" : ""}><summary>${esc(ui("trash_count", { n: binned.length }))}</summary>
					<p>${esc(ui("trash_note", { days: TRASH_DAYS }))}</p>
					<ul>${binned.map(binRow).join("")}</ul>
					<button type="button" name="empty">${esc(ui("trash_empty"))}</button>
				</details>`
				: "");
		if (focus) this.querySelector(`li[data-id="${CSS.escape(focus)}"] :is(a[name="open"], button)`)?.focus();
	}
	/* the band's songs and jams, built in: each opens in the Sketchpad as tracks, yours at the first change */
	builtIns() {
		const pad = resolve("/tools/sketchpad");
		const rows = BUILT_INS.map((b) => {
			const meta = b.kind === "song" ? [ui("recording_song"), b.artist, ui("sketch_bars", { n: b.bars })] : [ui("recording_jam"), b.feel[0].toUpperCase() + b.feel.slice(1), `${b.bpm} bpm`];
			return `<li><a name="open" href="${esc(pad + "?" + b.query)}"><strong translate="no">${esc(b.title)}</strong><small>${esc(meta.filter(Boolean).join(" · "))}</small></a></li>`;
		});
		return `<h2>${esc(ui("recordings_built_in"))}</h2><ul name="built-in">${rows.join("")}</ul>`;
	}
	onClick(e) {
		const b = e.target.closest("button");
		if (!b) return;
		if (b.name === "undo") return this.undo();
		if (b.name === "empty") return this.empty();
		const li = b.closest("li");
		if (!li) return;
		const doc = this.docs.find((d) => d.id === li.dataset.id);
		if (!doc) return;
		if (b.name === "trash") return this.toTrash(doc);
		if (b.name === "untrash") return untrash(doc.id).then(() => this.render(doc.id));
		if (b.name === "destroy") return destroy(doc.id).then(() => this.render());
		if (b.name === "rename") {
			const open = li.querySelector('a[name="open"]');
			const form = document.createElement("form");
			form.innerHTML = `<input name="title" value="${esc(doc.title || "")}" placeholder="${esc(recordingName(doc))}" aria-label="${esc(ui("recording_name_label"))}" maxlength="80" autocomplete="off"><button name="save">${esc(ui("recording_save"))}</button>`;
			open.replaceWith(form);
			form.querySelector("input").focus();
		}
	}
	async onSubmit(e) {
		e.preventDefault();
		const id = e.target.closest("li").dataset.id;
		await rename(id, e.target.querySelector("input").value);
		await this.render(id);
	}
	async toTrash(doc) {
		const live = this.docs.filter((d) => !d.trashedAt);
		const next = live[live.indexOf(doc) + 1] || live[live.indexOf(doc) - 1];
		await trash(doc.id);
		this.gone = doc.id;
		await this.render(next?.id);
		this.$said.innerHTML = `${esc(ui("trash_moved"))} <button type="button" name="undo">${esc(ui("sketch_undo"))}</button>`;
		clearTimeout(this._undoTimer);
		this._undoTimer = setTimeout(() => {
			if (this.$said.contains(document.activeElement)) this.querySelector("h2, p")?.focus?.();
			this.$said.textContent = "";
			this.gone = null;
		}, UNDO_MS);
	}
	async undo() {
		if (!this.gone) return;
		const id = this.gone;
		this.gone = null;
		clearTimeout(this._undoTimer);
		this.$said.textContent = "";
		await untrash(id);
		await this.render(id);
	}
	async empty() {
		await destroy(this.docs.filter((d) => d.trashedAt).map((d) => d.id));
		await this.render();
	}
}
