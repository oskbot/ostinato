/*
  <band-intro>Enough drills. Press play, the band counts you in. Yellow keys are the chord, blue is the bass.</band-intro>

  A lesson step's intro paragraph, right before its <jam-band>: on a phone it takes a lot
  of room before the band even shows. This shows it as one line, with a "More" button to
  read the rest. The full text is always in the DOM (not display:none, not a closed
  <details>'s hidden content), so a screen reader reads all of it whether or not it's
  open; only the picture is clipped for sighted readers, and only when it doesn't fit
  on one line.

  Before a <jam-band> that plays one hand on this screen (hand="piano|bass"), it says
  which hand is yours instead, in the interface's language.

  Attribute: open (reflects whether the full text is showing)
  No events.
*/
import { ui, pageLang } from "../i18n/index.js";

const STYLE = `
band-intro { display: flex; flex-wrap: wrap; align-items: baseline; column-gap: var(--space-2); margin: var(--space-1) 0; }
band-intro p { flex: 1 1 6rem; min-width: 0; margin: 0; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; }
band-intro[open] p { flex-basis: 100%; -webkit-line-clamp: unset; }
/* the button reads small (one line, beside the text) but its tap target is still 44px: a
   transparent hit area grows past its own box, not the row's height */
band-intro button[name="more"] { position: relative; flex: none; display: none; align-items: center; min-height: 1.6rem; padding: 0; border: 0; background: none; color: var(--color-accent, teal); font: inherit; font-size: 0.85rem; font-weight: 600; white-space: nowrap; }
band-intro button[name="more"]::before { content: ""; position: absolute; inset: -14px -10px; }
band-intro[data-overflows] button[name="more"], band-intro[open] button[name="more"] { display: inline-flex; }
`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export default class BandIntro extends HTMLElement {
	connectedCallback() {
		if (!document.getElementById("band-intro-style")) {
			const s = document.createElement("style");
			s.id = "band-intro-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		// the markup's own text is the whole intro; render replaces the DOM with its parts
		if (this._text == null) this._text = this.textContent.trim();
		// the band after it plays one hand on this screen (jam-band hand=): say which, instead
		const band = this.nextElementSibling?.localName === "jam-band" ? this.nextElementSibling : null;
		this._band = band;
		this._mo = band && new MutationObserver(() => this.render());
		this._mo?.observe(band, { attributeFilter: ["hand"] });
		this.render();
		this._ro = new ResizeObserver(() => this.measure());
		this._ro.observe(this);
		this._onLang = () => this.updateButton();
		document.addEventListener("lang:change", this._onLang);
		this.measure();
	}
	disconnectedCallback() {
		this._ro?.disconnect();
		this._mo?.disconnect();
		document.removeEventListener("lang:change", this._onLang);
	}
	render() {
		const hand = this._band?.getAttribute("hand");
		this.innerHTML = `<p>${esc(hand ? ui("band_one_hand_" + hand) : this._text)}</p><button type="button" name="more"></button>`;
		this.$p = this.querySelector("p");
		if (hand) this.$p.lang = pageLang();
		this.$button = this.querySelector('button[name="more"]');
		this.$button.addEventListener("click", () => this.toggle());
		this.updateButton();
	}
	/* only shown with a button when the one line actually clips the text (a short intro needs none) */
	measure() {
		if (!this.$p || this.hasAttribute("open")) return;
		this.toggleAttribute("data-overflows", this.$p.scrollHeight > this.$p.clientHeight + 1);
	}
	toggle() {
		this.toggleAttribute("open", !this.hasAttribute("open"));
		this.updateButton();
		if (!this.hasAttribute("open")) this.measure();
	}
	updateButton() {
		const open = this.hasAttribute("open");
		this.$button.textContent = ui(open ? "close" : "more");
		this.$button.setAttribute("aria-expanded", String(open));
	}
}
