import { resolve } from "$app/paths";
import { list, rename, remove, restore, summary, order, subscribe } from "../store/recordings.js";
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";

/*
  <recording-list></recording-list>
  Projects and scratches: everything you played, saved on this device
  (store/recordings.js). Named ones (projects) first, then scratches, newest
  first. A row opens the recording on Home (?r=<id>), where it plays again;
  its sketches open in the Sketchpad. Name one (that makes it a project;
  an empty name makes it a scratch again) or delete it, with Undo.
  No attributes. Nothing is ever deleted but by you.
*/
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** "3:05", "1:02:09" */
export const duration = (ms) => {
	const s = Math.round(ms / 1000);
	const hms = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
	return (hms[0] ? `${hms[0]}:${String(hms[1]).padStart(2, "0")}` : `${hms[1]}`) + `:${String(hms[2]).padStart(2, "0")}`;
};
const when = (iso, short) => {
	const d = new Date(iso);
	const today = short && d.toDateString() === new Date().toDateString();
	return new Intl.DateTimeFormat(pageLang(), today ? { timeStyle: "short" } : { dateStyle: "medium", timeStyle: "short" }).format(d);
};
/** its name, or for a scratch "Scratch, 9 Dec 2026, 18:04" (short: today's only "Scratch, 18:04") */
export const recordingName = (doc, short = false) => doc.title || ui("scratch_name", { date: when(doc.startedAt, short) });

export default class RecordingList extends HTMLElement {
	connectedCallback() {
		if (this._on) return;
		this._on = true;
		this.lang = pageLang();
		this.innerHTML = `<p name="intro" data-ui>${esc(ui("recordings_intro"))}</p><div name="list"></div><p name="said" role="status"></p>`;
		this.$list = this.querySelector('[name="list"]');
		this.$said = this.querySelector('[name="said"]');
		this.addEventListener("click", (e) => this.onClick(e));
		this.addEventListener("submit", (e) => this.onSubmit(e));
		this.addEventListener("keydown", (e) => e.key === "Escape" && e.target.closest("form") && (e.preventDefault(), this.render()));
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
	}
	async render(focus) {
		this.docs = order(await list());
		const row = (d) => {
			const { ms, n } = summary(d);
			const name = recordingName(d);
			const clips = (d.clips || [])
				.map((c, i) => `<a name="sketch" href="${esc(resolve("/tools/sketchpad") + "#" + c)}">${esc(ui("recording_sketch", { n: i + 1 }))}</a>`)
				.join("");
			return `<li data-id="${esc(d.id)}">
				<a name="open" href="${esc(resolve("/") + "?r=" + encodeURIComponent(d.id))}"><strong>${esc(name)}</strong><small>${esc([d.title ? when(d.startedAt) : null, duration(ms), ui("recording_notes", { n })].filter(Boolean).join(" · "))}</small></a>
				${clips ? `<span name="sketches">${clips}</span>` : ""}
				<span name="tools">
					<button type="button" name="rename" title="${esc(ui("recording_rename", { name }))}" aria-label="${esc(ui("recording_rename", { name }))}">${icon("edit")}</button>
					<button type="button" name="remove" title="${esc(ui("recording_remove", { name }))}" aria-label="${esc(ui("recording_remove", { name }))}">${icon("trash")}</button>
				</span>
			</li>`;
		};
		const projects = this.docs.filter((d) => d.title);
		const scratches = this.docs.filter((d) => !d.title);
		const part = (key, docs) => (docs.length ? `<h2>${esc(ui(key))}</h2><ul>${docs.map(row).join("")}</ul>` : "");
		this.$list.innerHTML = this.docs.length ? part("recordings_projects", projects) + part("recordings_scratches", scratches) : `<p>${esc(ui("recordings_empty"))}</p>`;
		if (focus) this.querySelector(`li[data-id="${CSS.escape(focus)}"] a[name="open"]`)?.focus();
	}
	onClick(e) {
		const b = e.target.closest("button");
		const li = b?.closest("li");
		if (b?.name === "undo") return this.undo();
		if (!li) return;
		const doc = this.docs.find((d) => d.id === li.dataset.id);
		if (b.name === "remove") return this.remove(doc);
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
		const title = e.target.querySelector("input").value;
		await rename(id, title);
		await this.render(id);
		this.$said.textContent = title.trim() ? ui("recording_named", { name: title.trim() }) : "";
	}
	async remove(doc) {
		this.gone = await remove(doc.id);
		await this.render();
		this.$said.innerHTML = `${esc(ui("recording_removed", { name: recordingName(doc) }))} <button type="button" name="undo">${esc(ui("sketch_undo"))}</button>`;
		this.$said.querySelector("button").focus();
	}
	async undo() {
		if (!this.gone) return;
		const id = this.gone.id;
		await restore(this.gone);
		this.gone = null;
		this.$said.textContent = "";
		await this.render(id);
	}
}
