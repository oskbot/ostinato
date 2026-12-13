import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";
import { player } from "../audio/player.js";
import { tuneBar } from "../music/rhythm.js";

/*
  <entry-card notes="57 60 64" gap="0" label="A minor">
    <a href="/library/chords/Am">…</a>
  </entry-card>
  A library card: the link inside opens it, and it gets quick actions of its own.
  With no link inside (a sound with no page), its menu has no Open or Copy link.
  ▶ plays it right there; ⋯ (or a right click / long press) opens its menu:
  Play, One by one, Loop, Show on the keys, Open, Copy link, and Open in the
  sketchpad when it has a sketch link.
  Attributes: notes (midi numbers), gap (ms between notes for ▶, 0 = together),
  sketch (a link to the sketchpad with these notes),
  label (what the buttons say it is), found (reflected by the page: collected),
  rest (a rhythm: the silent beats, 1-based; ▶ plays the notes one a beat over a click, nothing on
  those beats, so you hear the silence; bpm its tempo; no One by one or Loop then).
  Events: card:play { midi, gap } bubbles before it plays.
*/
export default class EntryCard extends HTMLElement {
	static get observedAttributes() {
		return ["notes"];
	}
	/* other notes while its loop runs: the loop goes on with them, at its next pass */
	attributeChangedCallback() {
		if (this._looped != null) this.send(this._looped, true);
	}
	connectedCallback() {
		if (this.$menu) return;
		const label = this.getAttribute("label") || this.querySelector("a")?.textContent.trim() || "";
		const id = `card-menu-${Math.random().toString(36).slice(2, 8)}`;
		const bar = document.createElement("div");
		bar.setAttribute("name", "actions");
		bar.innerHTML = `
			<button type="button" name="play" aria-label="${ui("play_name", { name: label })}" title="${ui("play")}">${icon("play")}</button>
			<button type="button" name="more" aria-label="${ui("more_for", { name: label })}" title="${ui("more")}" popovertarget="${id}">${icon("more")}</button>
			<menu popover id="${id}" aria-label="${label}">
				<li><button type="button" name="play">${icon("play")} ${ui("play")}</button></li>
				<li><button type="button" name="arpeggio">${icon("arpeggio")} ${ui("one_by_one")}</button></li>
				<li><button type="button" name="loop">${icon("repeat")} ${ui("loop")}</button></li>
				<li><button type="button" name="show">${icon("piano")} ${ui("show_on_keys")}</button></li>
				<li><button type="button" name="open">${icon("right")} ${ui("open")}</button></li>
				<li><button type="button" name="copy">${icon("link")} ${ui("copy_link")}</button></li>
				${this.getAttribute("sketch") ? `<li><button type="button" name="sketch">${icon("edit")} ${ui("sketch_open")}</button></li>` : ""}
			</menu>`;
		this.append(bar);
		this.$menu = bar.querySelector("menu");
		// with no page to open, no Open or Copy link
		if (!this.querySelector("a")) this.$menu.querySelectorAll('[name="open"], [name="copy"]').forEach((b) => b.parentElement.remove());
		if (this.hasAttribute("rest")) this.$menu.querySelectorAll('[name="arpeggio"], [name="loop"]').forEach((b) => b.parentElement.remove());
		bar.addEventListener("click", (e) => this.act(e.target.closest("button")?.name));
		// the menu opens under its button, or where you right-clicked
		this.$menu.addEventListener("beforetoggle", (e) => e.newState === "open" && this.place(this._at));
		this.$menu.addEventListener("toggle", (e) => e.newState === "closed" && (this._at = null));
		this.addEventListener("contextmenu", (e) => {
			e.preventDefault();
			this._at = { x: e.clientX, y: e.clientY };
			this.$menu.showPopover();
		});
	}
	get midi() {
		return (this.getAttribute("notes") || "").split(/[\s,]+/).map(Number).filter(Number.isFinite);
	}
	act(name) {
		if (!name || name === "more") return;
		const midi = this.midi;
		if (this.$menu.matches(":popover-open")) this.$menu.hidePopover();
		if (name === "play" && this.hasAttribute("rest")) {
			// a rhythm: one bar over a click, its rests silent (the GM engine; the dock isn't a clock)
			const rests = this.getAttribute("rest").split(/\s+/).map(Number).filter(Boolean).map((b) => b - 1);
			this.dispatchEvent(new CustomEvent("card:play", { bubbles: true, detail: { midi, gap: 0 } }));
			return void player.play(tuneBar({ notes: midi, rests, bpm: Number(this.getAttribute("bpm")) || 90 }), { owner: "card", lead: 0.1 });
		}
		if (name === "play" || name === "arpeggio" || name === "loop") {
			const gap = name === "arpeggio" ? 350 : Number(this.getAttribute("gap") || 0);
			const loop = name === "loop";
			this.dispatchEvent(new CustomEvent("card:play", { bubbles: true, detail: { midi, gap } }));
			this._looped = loop ? gap : null;
			this.send(gap, false, loop);
		}
		if (name === "sketch") {
			// a real link, so the page's router takes it; outside the text, so no preview takes it first
			const a = Object.assign(document.createElement("a"), { href: this.getAttribute("sketch") });
			document.body.append(a);
			a.click();
			setTimeout(() => a.remove());
		}
		if (name === "show") document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi } }));
		if (name === "open") this.querySelector("a")?.click();
		if (name === "copy") {
			const href = this.querySelector("a")?.href;
			if (href) navigator.clipboard?.writeText(href).catch(() => {});
		}
	}
	send(gap, follow = false, loop = false) {
		const label = this.getAttribute("label") || this.querySelector("a")?.textContent.trim() || undefined;
		document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: this.midi, gap, duration: 1600, loop, label, by: this, follow } }));
	}
	/* keep the menu on screen: below its button, or at the pointer */
	place(at) {
		const m = this.$menu;
		const b = this.querySelector('[name="actions"] > [name="more"]').getBoundingClientRect();
		m.style.position = "fixed";
		m.style.margin = "0";
		requestAnimationFrame(() => {
			const w = m.offsetWidth, h = m.offsetHeight;
			let x = at ? at.x : b.right - w;
			let y = at ? at.y : b.bottom + 4;
			if (y + h > innerHeight - 8) y = (at ? at.y : b.top - 4) - h;
			m.style.left = `${Math.max(8, Math.min(x, innerWidth - w - 8))}px`;
			m.style.top = `${Math.max(8, y)}px`;
		});
	}
}
