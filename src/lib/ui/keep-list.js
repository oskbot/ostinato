/*
  <keep-list panel="favourites" base="/"></keep-list>

  Your favourites, from the dock: a native popover (id = panel) that the
  dock's door opens (<piano-app favourites="favourites">). Newest first,
  one row each:
  - ▶ practise it: the list closes, the dock shows the notes, plays them
    once and lights them; when you play them yourself (any octave, the kept
    bass lowest) the keys say so for a beat and go out. No counting.
    Pressed while practising; press again to stop.
  - its name: a link to its library page, when it has one
  - + Sketch: adds it to the sketch. With a <sketch-pad> on the page, through
    clip:add; anywhere else onto the end of your stored sketch (ostinato:sketch),
    staying where you are; the row then says so, with the Sketchpad a tap away
  Practice ends quietly when you leave the page or a lesson's quests start.

  Attributes: panel (the popover's id), base (the site's root, for links). Reflects practising (the name you're practising).
  Events out, on document: notes:show, notes:play, notes:hint { kind: "keep",
  midi, state, label }; clip:add { midi } or { notes } from + Sketch.
*/
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";
import { subscribe, list } from "../store/favourites.js";
import { describe, sketchNotes, appendToSketch } from "../favourite.js";

import { MAX_BARS } from "../music/clip.js";
const SKETCH = "ostinato:sketch";
import { listen, hear, named, playedVoicing, BEAT_MS } from "./quest-match.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hint = (detail) => document.dispatchEvent(new CustomEvent("notes:hint", { detail: { kind: "keep", ...detail } }));

export default class KeepList extends HTMLElement {
	connectedCallback() {
		if (!this.$panel) this.build();
		this._stop = subscribe((s) => ((this._items = list(s).map(describe)), this.render()));
		this._onLang = () => ((this._items = list().map(describe)), this.render());
		document.addEventListener("lang:change", this._onLang);
		document.addEventListener("names:change", this._onLang);
	}
	disconnectedCallback() {
		this._stop?.();
		document.removeEventListener("lang:change", this._onLang);
		document.removeEventListener("names:change", this._onLang);
		this.end();
	}
	build() {
		const id = this.getAttribute("panel") || "favourites";
		this.$panel = document.createElement("section");
		this.$panel.id = id;
		this.$panel.popover = "auto";
		this.$panel.setAttribute("aria-labelledby", `${id}-title`);
		this.$panel.innerHTML = `<header><h2 id="${id}-title"></h2><button type="button" name="close" popovertarget="${id}" popovertargetaction="hide">${icon("close")}</button></header><ul></ul><p name="empty"></p>`;
		// heard, not seen: "Yes, that's C/E", once
		this.$say = Object.assign(document.createElement("p"), { role: "status" });
		this.$say.setAttribute("name", "say");
		this.$say.setAttribute("role", "status");
		this.append(this.$panel, this.$say);
		this.$list = this.$panel.querySelector("ul");
		// the door says whether it's open; above the dock, wherever the dock is now
		this.$panel.addEventListener("beforetoggle", (e) => {
			if (e.newState === "open") this.place();
		});
		this.$panel.addEventListener("toggle", (e) =>
			document.querySelectorAll(`[popovertarget="${id}"]:not([name="close"])`).forEach((b) => b.setAttribute("aria-expanded", String(e.newState === "open"))),
		);
		this.$list.addEventListener("click", (e) => {
			// a link goes to its page: the list closes behind you (a site's own navigation keeps it open otherwise)
			if (e.target.closest("a")) return this.$panel.hidePopover();
			const b = e.target.closest("button");
			const f = b && this._items?.find((x) => x.id === b.value);
			if (!f) return;
			if (b.name === "practise") this._practice?.f.id === f.id ? this.end() : this.practise(f);
			if (b.name === "sketch") this.sketch(f);
		});
		this._onNote = (e) => this.hearNote(e);
		this._onQuests = () => this.end();
	}
	place() {
		const dock = document.querySelector("piano-app");
		const top = dock ? dock.getBoundingClientRect().top : innerHeight;
		this.$panel.style.bottom = `${Math.max(0, innerHeight - top) + 6}px`;
	}
	render() {
		if (!this.$panel) return;
		const lang = pageLang();
		const base = (this.getAttribute("base") || "/").replace(/\/$/, "");
		this.$panel.lang = lang;
		this.$panel.querySelector("h2").textContent = ui("nav_favourites");
		const close = this.$panel.querySelector('[name="close"]');
		close.setAttribute("aria-label", ui("close"));
		close.title = ui("close");
		const items = this._items || [];
		this.$panel.querySelector('[name="empty"]').textContent = items.length ? "" : ui("fav_empty_dock");
		this.$list.innerHTML = items
			.map((f) => {
				const on = this._practice?.f.id === f.id;
				const name = `<b>${esc(f.title)}</b><small>${esc(f.sub)}</small>`;
				return `<li${on ? " practising" : ""}>
					<button type="button" name="practise" value="${esc(f.id)}" aria-pressed="${on}" aria-label="${esc(ui("keep_practise", { name: f.label }))}" title="${esc(ui("keep_practise", { name: f.title }))}">${icon("play")}</button>
					${f.href ? `<a href="${esc(base + f.href + (f.query || ""))}">${name}</a>` : `<span>${name}</span>`}
					<button type="button" name="sketch" value="${esc(f.id)}" aria-label="${esc(ui("keep_sketch", { name: f.label }))}">${icon("plus")}<small>${esc(ui("keep_sketch_short"))}</small></button>
					${this._added?.has(f.id) ? `<p name="added">${esc(ui("keep_in_sketch"))} · <a href="${esc(base)}/tools/sketchpad">${esc(ui("keep_added_short"))}</a></p>` : ""}
				</li>`;
			})
			.join("");
	}

	/* + Sketch: to the Sketchpad on this page, else onto the end of your stored sketch, staying here */
	sketch(f) {
		const notes = sketchNotes(f);
		if (document.querySelector("sketch-pad")) {
			document.dispatchEvent(new CustomEvent("clip:add", { detail: f.gap ? { notes } : { midi: f.notes } }));
		} else {
			let text = null;
			try {
				text = appendToSketch(localStorage.getItem(SKETCH), notes);
				if (text) localStorage.setItem(SKETCH, text);
			} catch (e) {}
			if (!text) return this.say(ui("sketch_full", { max: MAX_BARS }));
		}
		(this._added ||= new Set()).add(f.id);
		this.say(ui("keep_added", { name: f.label }));
		this.render();
		this.$list.querySelector(`button[name="sketch"][value="${CSS.escape(f.id)}"]`)?.focus();
	}
	/* show it, hear it, light it, and listen for it */
	practise(f) {
		this.end();
		this.$panel.hidePopover();
		const midi = f.notes || [];
		if (!midi.length) return;
		this._practice = { f, midi, path: location.pathname, hands: listen() };
		this.setAttribute("practising", f.title);
		document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi } }));
		// heard once; the keys stay lit by the hint (hidden: no ↻, the loop stays whatever it was)
		document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap: f.gap || 0, duration: 1400, hidden: true } }));
		hint({ midi, label: ui("keep_play", { name: f.title, notes: f.text }) });
		document.addEventListener("noteon", this._onNote, true);
		document.addEventListener("noteoff", this._onNote, true);
		document.addEventListener("quest:add", this._onQuests);
		// leaving the page ends it, quietly
		this._watch = setInterval(() => location.pathname !== this._practice?.path && this.end(), 500);
		this.render();
	}
	hearNote(e) {
		const p = this._practice;
		const d = e.detail;
		if (!p || !d || d.demo || typeof d.midi !== "number") return;
		if (location.pathname !== p.path) return this.end();
		const now = performance.now();
		hear(p.hands, e.type, named(d.midi), now);
		if (e.type !== "noteon" || !playedVoicing(p.midi, p.hands, now)) return;
		// yes: the keys say so for a beat, the reader hears it once, then the lights go out
		const { f, midi } = p;
		this.end(false);
		hint({ midi, state: "done", label: ui("keep_played", { name: f.title }) });
		this.say(ui("keep_played_say", { name: f.label }));
		this._beat = setTimeout(() => hint({ midi: [] }), BEAT_MS);
	}
	end(clear = true) {
		if (!this._practice) return;
		this._practice = null;
		this.removeAttribute("practising");
		clearInterval(this._watch);
		document.removeEventListener("noteon", this._onNote, true);
		document.removeEventListener("noteoff", this._onNote, true);
		document.removeEventListener("quest:add", this._onQuests);
		if (clear) (clearTimeout(this._beat), hint({ midi: [] }));
		this.render();
	}
	say(text) {
		this.$say.textContent = "";
		requestAnimationFrame(() => (this.$say.textContent = text));
	}
}
