import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";

/*
  <view-pick views="fall names chord staff midi" value="fall"></view-pick>

  How to show notes, as one button: it shows the current view's picture and
  is named "View: Falling notes"; it opens a popover (like the piano bar's
  tempo) with the choices as a radio group, picture and word. Picking one
  closes it. It stores nothing: the page decides what a choice changes
  (a notation choice is the app-wide setting, store/notation.js).

  Attributes: views (ids, in order: fall, names, chord, staff, midi), value.
  Events: view:change { view } when you pick one.
*/
const STAFF = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2 6h20M2 10h20M2 14h20M2 18h20"/><ellipse cx="10" cy="16" rx="3" ry="2.2" fill="currentColor" transform="rotate(-20 10 16)"/><path d="M12.7 15.2V4" stroke-width="1.8"/></svg>`;
const FACE = { names: "C\u2009E", chord: "C7", midi: "60" };
const face = (id) => (id === "fall" ? icon("fall") : id === "staff" ? STAFF : `<span name="face" aria-hidden="true" translate="no">${FACE[id] || id}</span>`);
const word = (id) => ui(id === "fall" ? "sketch_view_fall" : "view_" + id);
let n = 0;

export default class ViewPick extends HTMLElement {
	static get observedAttributes() {
		return ["value", "views"];
	}
	connectedCallback() {
		if (!this.$b) {
			const id = `view-pick-${++n}`;
			this.innerHTML = `<button type="button" name="view" popovertarget="${id}" aria-expanded="false"></button><section id="${id}" popover><fieldset><legend></legend><span name="choices"></span></fieldset></section>`;
			this.$b = this.querySelector("button");
			this.$pop = this.querySelector("section");
			this.$pop.addEventListener("beforetoggle", (e) => {
				const open = e.newState === "open";
				this.$b.setAttribute("aria-expanded", String(open));
				if (!open) return;
				// under the button, its right edge on the button's
				const r = this.$b.getBoundingClientRect();
				this.$pop.style.setProperty("--pick-top", `${Math.round(r.bottom + 6)}px`);
				this.$pop.style.setProperty("--pick-right", `${Math.max(4, Math.round(innerWidth - r.right))}px`);
			});
			// too wide to hang from the button's right edge: keep it on the screen
			this.$pop.addEventListener("toggle", (e) => {
				if (e.newState !== "open") return;
				const p = this.$pop.getBoundingClientRect();
				if (p.left < 4) this.$pop.style.setProperty("--pick-right", `${Math.max(4, Math.round(innerWidth - p.width - 4))}px`);
			});
			this.$pop.addEventListener("change", (e) => {
				const v = e.target.value;
				this.setAttribute("value", v);
				this.$pop.hidePopover();
				this.$b.focus();
				this.dispatchEvent(new CustomEvent("view:change", { bubbles: true, detail: { view: v } }));
			});
			this._lang = () => this.render();
			document.addEventListener("lang:change", this._lang);
		}
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("lang:change", this._lang);
		this._lang = null;
		this.$b = null;
	}
	attributeChangedCallback() {
		this.$b && this.render();
	}
	get views() {
		return (this.getAttribute("views") || "fall names chord staff midi").split(/\s+/).filter(Boolean);
	}
	get value() {
		return this.getAttribute("value") || this.views[0];
	}
	render() {
		const v = this.value;
		const name = ui("view_name", { view: word(v) });
		this.$b.innerHTML = face(v);
		this.$b.setAttribute("aria-label", name);
		this.$b.title = name;
		this.querySelector("legend").textContent = ui("notes_show_as");
		const group = this.$pop.id + "-r";
		this.querySelector('[name="choices"]').innerHTML = this.views
			.map((id) => `<label><input type="radio" name="${group}" value="${id}" ${id === v ? "checked" : ""}><span name="pic">${face(id)}</span><span>${word(id)}</span></label>`)
			.join("");
	}
}
