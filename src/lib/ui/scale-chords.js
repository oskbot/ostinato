/*
  <scale-chords scale="tizita-minor" root="G" base="/"></scale-chords>

  The chords a scale makes on each degree: triads first, sevenths behind a
  switch when the scale has them. Each degree can be seen on a shared
  <key-map>, heard on the dock, played on the dock (via notes:hint +
  quest-match.js), and opened on its chord page when the library has it.
  Derived purely from ../music/scales.js; stacks matching no kind show their
  notes honestly, naming nothing falsely.

  Attributes: scale (id), root (key, default C), base (site root for links).
  Reflects: empty (when the scale has no chords, e.g. chromatic), practising.
  Events out, on document: notes:play { midi, gap, duration }, notes:show { midi },
  notes:hint { kind: "scale", midi, state, label }.
*/
import { scaleById, chordsOf } from "../music/scales.js";
import { chordBySlug } from "../music/library.js";
import { ui, named, pageLang } from "../i18n/index.js";
import { listen, hear, check, named as sharpOf, BEAT_MS } from "./quest-match.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const hint = (detail) => document.dispatchEvent(new CustomEvent("notes:hint", { detail: { kind: "scale", ...detail } }));
const chordLabel = (sym) => named(sym).replace("#5", "♯5");

export default class ScaleChords extends HTMLElement {
	static get observedAttributes() {
		return ["scale", "root", "base"];
	}
	constructor() {
		super();
		this._mode = "triads";
		this._selected = 0;
		this._practising = false;
		this._hands = listen();
		this._onNote = (e) => this.hearNote(e);
		this._onLang = () => this.render();
		this._onRoot = (e) => {
			if (e.detail?.root && e.detail.root !== this.getAttribute("root")) this.setAttribute("root", e.detail.root);
		};
	}
	connectedCallback() {
		document.addEventListener("lang:change", this._onLang);
		document.addEventListener("names:change", this._onLang);
		document.addEventListener("scale:root", this._onRoot);
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("lang:change", this._onLang);
		document.removeEventListener("names:change", this._onLang);
		document.removeEventListener("scale:root", this._onRoot);
		this.stopPractice();
	}
	attributeChangedCallback(name, oldVal, newVal) {
		if (!this.isConnected || oldVal === newVal) return;
		if (name === "scale") {
			this._selected = 0;
			this._mode = "triads";
		}
		this.render();
		if (this._practising) this.lightCurrent();
	}
	get chords() {
		const scale = scaleById(this.getAttribute("scale") || "major");
		if (!scale) return { list: [], hasSevenths: false };
		const root = this.getAttribute("root") || "C";
		const sevenths = chordsOf(scale.steps, root, true);
		const hasSevenths = scale.steps.length === 7 || sevenths.some((c) => c.symbol);
		if (!hasSevenths && this._mode === "sevenths") this._mode = "triads";
		const list = this._mode === "sevenths" ? sevenths : chordsOf(scale.steps, root, false);
		return { list, hasSevenths };
	}
	get current() {
		const { list } = this.chords;
		if (!list.length) return null;
		if (this._selected >= list.length) this._selected = 0;
		return list[this._selected];
	}
	chordHref(symbol) {
		if (!symbol) return null;
		const c = chordBySlug(symbol.replace("#", "sharp"));
		if (!c) return null;
		const base = (this.getAttribute("base") || "/").replace(/\/$/, "");
		return `${base}/library/chords/${c.slug}`;
	}
	titleOf(c) {
		return c.symbol ? chordLabel(c.symbol) : ui("scale_degree", { n: c.degree });
	}
	notesText(c) {
		return c.notes.map((n) => named(n)).join(" ");
	}
	build() {
		this.innerHTML = `<header><h2></h2><div role="group" name="mode">
			<button type="button" name="mode" value="triads"></button>
			<button type="button" name="mode" value="sevenths"></button>
		</div></header>
		<ol name="degrees"></ol>
		<section name="stage">
			<div name="head"><strong></strong><span name="notes"></span><a name="chord"></a></div>
			<key-map octaves="2" play="chord"></key-map>
			<menu>
				<button type="button" name="hear"></button>
				<button type="button" name="practise"></button>
			</menu>
		</section>
		<p name="say" role="status"></p>`;
		this.$title = this.querySelector("header h2");
		this.$modes = this.querySelector('div[name="mode"]');
		this.$degrees = this.querySelector('ol[name="degrees"]');
		this.$strong = this.querySelector('[name="head"] strong');
		this.$notes = this.querySelector('[name="head"] [name="notes"]');
		this.$link = this.querySelector('[name="head"] a[name="chord"]');
		this.$map = this.querySelector("key-map");
		this.$hear = this.querySelector('button[name="hear"]');
		this.$practise = this.querySelector('button[name="practise"]');
		this.$say = this.querySelector('p[name="say"]');
		this.$modes.addEventListener("click", (e) => {
			const b = e.target.closest('button[name="mode"]');
			if (!b || b.value === this._mode) return;
			this._mode = b.value;
			this.render();
			if (this._practising) this.lightCurrent();
		});
		this.$degrees.addEventListener("click", (e) => {
			const b = e.target.closest('button[name="degree"]');
			if (!b) return;
			this._selected = Number(b.value);
			this.renderStage();
			this.renderDegreesPressed();
			const c = this.current;
			if (c) {
				this.hear(c);
				if (this._practising) this.lightCurrent();
			}
		});
		this.$hear.addEventListener("click", () => this.current && this.hear(this.current));
		this.$practise.addEventListener("click", () => (this._practising ? this.stopPractice() : this.startPractice()));
	}
	render() {
		const { list, hasSevenths } = this.chords;
		this.toggleAttribute("empty", !list.length);
		if (!list.length) {
			this.stopPractice();
			return;
		}
		if (!this.$degrees) this.build();
		this.lang = pageLang();
		this.$title.textContent = ui("its_chords");
		this.$modes.hidden = !hasSevenths;
		const [bTri, bSev] = this.$modes.querySelectorAll('button[name="mode"]');
		bTri.textContent = ui("chords_triads");
		bTri.setAttribute("aria-pressed", String(this._mode === "triads"));
		bSev.textContent = ui("chords_sevenths");
		bSev.setAttribute("aria-pressed", String(this._mode === "sevenths"));
		this.$degrees.innerHTML = list
			.map((c, i) => {
				const on = i === this._selected;
				const body = c.symbol ? `<b>${esc(chordLabel(c.symbol))}</b>` : `<span name="unnamed">${esc(this.notesText(c))}</span>`;
				return `<li><button type="button" name="degree" value="${i}" aria-pressed="${on}"><small>${c.degree}</small>${body}</button></li>`;
			})
			.join("");
		this.renderStage();
	}
	renderDegreesPressed() {
		this.$degrees?.querySelectorAll('button[name="degree"]').forEach((b) => {
			b.setAttribute("aria-pressed", String(Number(b.value) === this._selected));
		});
	}
	renderStage() {
		const c = this.current;
		if (!c || !this.$map) return;
		this.$strong.textContent = this.titleOf(c);
		this.$notes.textContent = c.notes.map((n) => named(n)).join(" – ");
		const href = this.chordHref(c.symbol);
		if (href) {
			this.$link.href = href;
			this.$link.textContent = `${ui("scale_chord_page")} ›`;
			this.$link.hidden = false;
		} else {
			this.$link.removeAttribute("href");
			this.$link.textContent = "";
			this.$link.hidden = true;
		}
		this.$map.setAttribute("notes", c.notes.join(" "));
		this.$hear.textContent = ui("hear_it_play");
		this.$practise.textContent = this._practising ? ui("scale_chord_stop") : ui("scale_chord_play");
		this.$practise.setAttribute("aria-pressed", String(this._practising));
	}
	hear(c) {
		document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: c.midi, gap: 0, duration: 1400 } }));
	}
	startPractice() {
		const c = this.current;
		if (!c) return;
		this._practising = true;
		this._hands = listen();
		this.setAttribute("practising", "");
		document.addEventListener("noteon", this._onNote, true);
		document.addEventListener("noteoff", this._onNote, true);
		this.hear(c);
		this.lightCurrent();
		this.renderStage();
	}
	lightCurrent() {
		const c = this.current;
		if (!c) return;
		clearTimeout(this._beat);
		this._hands = listen();
		document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: c.midi } }));
		hint({ midi: c.midi, label: ui("keep_play", { name: this.titleOf(c), notes: this.notesText(c) }) });
	}
	stopPractice(clear = true) {
		if (!this._practising && !clear) return;
		this._practising = false;
		this.removeAttribute("practising");
		document.removeEventListener("noteon", this._onNote, true);
		document.removeEventListener("noteoff", this._onNote, true);
		clearTimeout(this._beat);
		if (clear) hint({ midi: [] });
		this.renderStage();
	}
	hearNote(e) {
		const c = this.current;
		const d = e.detail;
		if (!this._practising || !c || !d || d.demo || typeof d.midi !== "number") return;
		const now = performance.now();
		const note = sharpOf(d.midi);
		hear(this._hands, e.type, note, now);
		if (e.type !== "noteon") return;
		const tokens = [...new Set(c.sharps)].map((value) => ({ kind: "name", value }));
		if (!check({ type: "chord", tokens, windowMs: 1200 }, {}, note, this._hands, now).done) return;
		const title = this.titleOf(c);
		hint({ midi: c.midi, state: "done", label: ui("keep_played", { name: title }) });
		this.say(ui("keep_played_say", { name: title }));
		clearTimeout(this._beat);
		this._beat = setTimeout(() => {
			if (this._practising) this.lightCurrent();
		}, BEAT_MS);
	}
	say(text) {
		if (!this.$say) return;
		this.$say.textContent = "";
		requestAnimationFrame(() => (this.$say.textContent = text));
	}
}
