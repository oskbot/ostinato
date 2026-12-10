/*
  <note-trail view="chord|staff" live></note-trail>

  What you just played, written down large while you play, and what came
  before trailing off behind it. A view, like <note-fall>: it plays nothing
  and stores nothing.

  One input, notes in time: .notes = [{ midi, on, off? }] (ms; no off: held),
  the same as <note-fall>.

  view="chord": the chord sounding now (or its notes, when they make no chord)
     big and centred; the few before it smaller, to its left, fading.
  view="staff": a staff filling the height, a clef at its left; each note a head
     placed by its time (never closer than a head's width), the newest at the centre,
     earlier ones sliding left as new ones come; a silence holds still. Free time:
     heads only, no note values.

  Attributes:
    view     chord | staff
    live     the clock is now: performance.now() - .origin; without it the page sets .time
    seconds  how much time the staff's width holds (default 3.5)
  Properties: notes, time, origin.
  Reduced motion: nothing scrolls; time stands at the last note.
  Screen readers: role="img", labelled with the last few moments, as <note-fall> is.
*/
import { ui } from "../i18n/index.js";
import { soundingMoments, detectChord, staffNote, spell, clefFor, CLEFS } from "../music/notation.js";
import { pretty } from "../music/chords.js";
import { named } from "../i18n/index.js";

const STYLE = `
note-trail { display: block; position: relative; overflow: hidden; contain: strict; min-height: 6rem; }
note-trail[view="chord"] > div { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
note-trail chord-now { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); font-size: clamp(2.6rem, 12vw, 5rem); font-weight: 700; line-height: 1; white-space: nowrap; font-variant-numeric: tabular-nums; }
note-trail chord-was { position: absolute; top: 50%; right: 50%; transform: translateY(-50%); display: flex; gap: var(--space-5); align-items: baseline; padding-right: clamp(4.5rem, 22vw, 9rem); font-size: clamp(1rem, 4.5vw, 1.6rem); font-weight: 600; white-space: nowrap; color: var(--color-text-info, gray); }
note-trail chord-was > span { opacity: var(--o, 1); }
note-trail svg { position: absolute; left: 0; top: 50%; transform: translateY(-50%); width: 100%; overflow: visible; color: var(--color-text, #222); }
`;

const label = (midis) => {
	if (!midis.length) return "";
	const sym = midis.length >= 3 && detectChord(midis);
	return sym ? named(sym) : midis.map((m) => named(pretty(spell(m)))).join(" ");
};

let styled = false;
export default class NoteTrail extends HTMLElement {
	static get observedAttributes() {
		return ["view", "seconds", "live"];
	}
	constructor() {
		super();
		// set before this element was defined (a page that drew it first): those values are kept, through the setters
		const early = { notes: this.notes, time: this.time, origin: this.origin };
		for (const p of ["notes", "time"]) delete this[p];
		this._notes = [];
		this._time = 0;
		this.origin = early.origin ?? 0;
		if (early.notes) this.notes = early.notes;
		if (early.time != null) this.time = early.time;
	}
	get notes() {
		return this._notes;
	}
	set notes(list) {
		this._notes = Array.isArray(list) ? list : [];
		this.wake();
	}
	get time() {
		return this._time;
	}
	set time(ms) {
		this._time = Number(ms) || 0;
		this.wake();
	}
	get still() {
		return matchMedia("(prefers-reduced-motion: reduce)").matches;
	}
	connectedCallback() {
		if (!styled) {
			const s = document.createElement("style");
			s.textContent = STYLE;
			document.head.append(s);
			styled = true;
		}
		this.setAttribute("role", "img");
		this._ro ??= new ResizeObserver(() => ((this._w = 0), this.wake()));
		this._ro.observe(this);
		this._key = null;
		this.wake();
	}
	disconnectedCallback() {
		this._ro?.disconnect();
		cancelAnimationFrame(this._raf);
		this._raf = 0;
	}
	attributeChangedCallback() {
		this._key = null;
		this.isConnected && this.wake();
	}
	now() {
		const end = this._notes.reduce((e, n) => Math.max(e, n.off ?? n.on), 0);
		if (this.hasAttribute("live")) return this.still ? end : performance.now() - this.origin;
		return this.still && this._time >= end ? end : this._time;
	}
	wake() {
		// hidden (home's other view): nothing to draw on every note; showing it resizes it, and that wakes it
		if (!this.isConnected || this._raf || this.hidden) return;
		this._raf = requestAnimationFrame(() => {
			this._raf = 0;
			if (this.draw() && this.hasAttribute("live") && !this.still) this.wake();
		});
	}
	/* returns whether it should keep drawing (the staff scrolls while there's something on it) */
	draw() {
		const now = this.now();
		const moments = soundingMoments(this._notes, now);
		// a chord built up note by note (an arpeggio held) is one chord, not each step on the way
		const grown = [];
		for (const m of moments) {
			const last = grown.at(-1);
			if (last && m.midi.length > last.midi.length && last.midi.every((x) => m.midi.includes(x))) grown[grown.length - 1] = m;
			else grown.push(m);
		}
		const words = grown.slice(-6).map((m) => label(m.midi));
		this.setAttribute("aria-label", words.length ? ui("fall_label", { notes: words.slice(-4).join(", ") }) : ui("fall_empty"));
		return this.getAttribute("view") === "staff" ? this.staff(now) : this.chords(words);
	}
	/* the chord now, big; the ones before it trailing off to the left. Redrawn only when it changes,
	   and as new elements: nothing already there moves */
	chords(words) {
		const key = words.join("|");
		if (key === this._key) return false;
		this._key = key;
		const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
		const before = words.slice(0, -1).slice(-4);
		this.innerHTML = `<div>${words.length ? `<chord-was>${before.map((w, i) => `<span style="--o: ${((i + 1) / (before.length + 1)).toFixed(2)}">${esc(w)}</span>`).join("")}</chord-was><chord-now translate="no">${esc(words.at(-1))}</chord-now>` : ""}</div>`;
		return false;
	}
	/* the staff: lines and clef still, the notes on one group that slides (a transform: no layout) */
	staff(now) {
		if (!this._w) {
			const box = this.getBoundingClientRect();
			this._w = box.width || 320;
			this._h = box.height || 300;
		}
		const w = this._w;
		// the staff fills the free height: five lines and four ledger lines above and below
		// (the dock's range) make about 13 spaces; capped so it stays a staff on a tall screen
		const G = Math.max(10, Math.min(this._h / 13, 40)); // px between staff lines
		const r = G / 10; // heads, ledgers, signs and clef grow with it
		const span = (Number(this.getAttribute("seconds")) || 3.5) * 1000;
		// px per ms: the width holds a few seconds, so what you just played stays readable a while
		const k = Math.max(w / span, 0.09);
		// what's been heard by now (a replay's playhead hides what's still to come)
		const own = this._notes.filter((n) => n.on <= now);
		const clef = clefFor(own.slice(-12).map((n) => n.midi));
		const bottom = CLEFS[clef];
		const H = G * 14.4, top = H / 2 - 2 * G; // the five lines centred
		const y = (pos) => top + (8 - pos) * (G / 2);
		const key = `${w}|${G}|${clef}|${own.length}|${own.at(-1)?.off ?? ""}`;
		if (key !== this._key) {
			this._key = key;
			// quick notes don't pile up: each head at least a head's width after the one before
			let last = -Infinity, lastOn = -Infinity;
			const heads = own
				.map((n) => {
					const together = n.on - lastOn < 60;
					const x = last === -Infinity ? n.on * k : together ? last : Math.max(n.on * k, last + 13 * r + (n.on - lastOn) * k * 0.25);
					last = x;
					lastOn = n.on;
					const name = spell(n.midi);
					const s = staffNote(n.midi, name);
					const pos = s.diatonic - bottom;
					const ledgers = [];
					for (let p = -2; p >= pos; p -= 2) ledgers.push(p);
					for (let p = 10; p <= pos; p += 2) ledgers.push(p);
					const acc = s.acc ? `<text x="${(x - 13 * r).toFixed(1)}" y="${(y(pos) + 5 * r).toFixed(1)}" font-size="${15 * r}" text-anchor="middle" fill="currentColor">${s.acc === "#" ? "♯" : s.acc === "b" ? "♭" : ""}</text>` : "";
					const app = n.source === "app";
					return `${ledgers.map((p) => `<line x1="${(x - 9 * r).toFixed(1)}" x2="${(x + 9 * r).toFixed(1)}" y1="${y(p)}" y2="${y(p)}" stroke="currentColor" stroke-width="1.2"/>`).join("")}${acc}<ellipse cx="${x.toFixed(1)}" cy="${y(pos)}" rx="${6.2 * r}" ry="${4.6 * r}" transform="rotate(-20 ${x.toFixed(1)} ${y(pos)})" ${app ? 'fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"' : 'fill="currentColor"'}/>`;
				})
				.join("");
			const lines = [0, 2, 4, 6, 8].map((p) => `<line x1="0" x2="${w}" y1="${y(p)}" y2="${y(p)}" stroke="currentColor" stroke-width="1" opacity="0.6"/>`).join("");
			const clefMark = `<text x="8" y="${y(clef === "treble" ? 2 : 6) + 8 * r}" font-size="${(clef === "treble" ? 46 : 30) * r}" fill="currentColor">${clef === "treble" ? "𝄞" : "𝄢"}</text>`;
			this.innerHTML = `<svg viewBox="0 0 ${w} ${H}" width="${w}" height="${H}" aria-hidden="true">${lines}<g name="notes">${heads}</g><rect x="0" y="0" width="${32 * r}" height="${H}" fill="var(--color-bg, #f4f4f4)"/>${clefMark}</svg>`;
			this.$g = this.querySelector('g[name="notes"]');
			this._lastX = last;
		}
		// the newest note sits at the centre; earlier ones slide off to the left as new ones come
		// (a silence holds still, so what you played can be read); it glides there, or jumps with reduced motion
		const target = w / 2 - (Number.isFinite(this._lastX) ? this._lastX : 0);
		this._x = this.still || this._x == null ? target : this._x + (target - this._x) * 0.25;
		if (Math.abs(target - this._x) < 0.5) this._x = target;
		this.$g?.setAttribute("transform", `translate(${this._x.toFixed(1)} 0)`);
		return this._x !== target || this._notes.some((n) => n.on > now);
	}
}
