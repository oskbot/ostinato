/*
  <note-fall direction="up" live></note-fall>

  Notes as bars over the keys, like the falling-notes piano videos: one
  column per key, lined up with the keyboard at the bottom of the screen,
  a bar as long as the note. A view, like <piano-roll>: it plays nothing
  and stores nothing.

  One input, notes in time: .notes = [{ midi, on, off, vel, source? }] (source "app":
  a sound the app played, drawn hollow and dashed; yours are filled), on and off in
  ms from the start (no off: still held). That is how a performance is
  kept (free time); a clip (on a grid) comes in through timed(clip) from
  src/lib/music/clip.js.

  Attributes:
    direction  "up" (default): a bar grows from its key while held, then drifts
               up and away, what you just played. "down": bars fall onto the keys,
               what's coming (a clip playing back).
    live       the clock is now: performance.now() - .origin. Without it, the
               page sets .time (ms) itself, a player's playhead say.
    seconds    how many seconds the view's height holds (default 5)
    for        the keyboard to line up with: an id or a selector (default "piano-app").
               Its piano-note keys give the columns, measured on resize and as it
               scrolls; when it shows no keys, the notes' own range fills the width.
    notes      the notes as JSON, or a clip in its link form ("1/90/4.4/…", see /docs/clips)
    labels     "names" or "midi": each note's name (or number) over its key, at its start,
               large while it's what you just played, smaller as it drifts away
  Properties: notes, time, origin.
  Reflects: empty (no notes yet).
  Events: note:select { index, note } when a bar is tapped.
  Reduced motion: nothing drifts. The time stands at the last note's end, so
  the view is a still trace that changes only when a note does.
  Screen readers: role="img", labelled with the last notes played.
*/
import { ui } from "../i18n/index.js";
import { noteName } from "../music/names.js";
import { decode, timed } from "../music/clip.js";
import { spell } from "../music/notation.js";


const BLACK = [1, 3, 6, 8, 10];
const isBlack = (m) => BLACK.includes(((m % 12) + 12) % 12);

const STYLE = `
note-fall { display: block; position: relative; overflow: hidden; contain: strict; height: 12rem; min-height: 4rem; }
note-fall > div { position: absolute; left: 0; top: 0; width: 0; height: 0; will-change: transform; }
note-fall note-bar { position: absolute; display: block; box-sizing: border-box; border-radius: 0.3rem; background: var(--color-hint, #f5cf1f); border: 1px solid var(--color-hint-deep, #e9a90f); }
note-fall note-bar[black] { background: var(--color-hint-deep, #e9a90f); border-color: var(--color-note-outline, #4a443b); }
note-fall note-bar[held] { box-shadow: 0 0 0.6rem var(--color-hint, #f5cf1f); }
/* the app's own sounds (source "app"): hollow, an outline with a dashed edge, so they read apart from yours without colour */
note-fall note-bar[app] { background: transparent; border: 2px dashed var(--color-hint-deep, #e9a90f); box-shadow: none; }
/* labels="names|midi": each note's name over its key, at its start; large while it's new */
note-fall note-name { position: absolute; left: 50%; bottom: 100%; padding-bottom: var(--space-1); transform: translateX(-50%) scale(0.6); transform-origin: 50% 100%; font-size: 1.8rem; font-weight: 700; line-height: 1; white-space: nowrap; color: var(--color-text, #222); opacity: 0.55; transition: transform 0.25s, opacity 0.25s; pointer-events: none; }
note-fall note-bar[now] note-name { transform: translateX(-50%) scale(1); opacity: 1; }
note-fall:not([direction="down"]) note-bar note-name { bottom: auto; top: 0; transform: translateX(-50%) translateY(-100%) scale(0.6); }
note-fall:not([direction="down"]) note-bar[now] note-name { transform: translateX(-50%) translateY(-100%) scale(1); }
@media (prefers-reduced-motion: reduce) { note-fall note-name { transition: none; } }
note-fall note-bar[app][black] { border-color: var(--color-note-outline, #4a443b); }
`;

let styled = false;
let reduced = null; // the reduced-motion query, asked once (it was asked every frame)
export default class NoteFall extends HTMLElement {
	static get observedAttributes() {
		return ["direction", "seconds", "for", "live", "notes", "labels"];
	}
	constructor() {
		super();
		this._notes = [];
		this._time = 0;
		this.origin = 0;
		this.bars = new Map(); // note -> <note-bar>
		this.lanes = new Map(); // midi -> { x, w }
	}
	get notes() {
		return this._notes;
	}
	set notes(list) {
		this._notes = Array.isArray(list) ? list : [];
		this.toggleAttribute("empty", !this._notes.length);
		this.label();
		this.wake();
	}
	get time() {
		return this._time;
	}
	set time(ms) {
		this._time = Number(ms) || 0;
		this.wake();
	}
	get up() {
		return this.getAttribute("direction") !== "down";
	}
	get still() {
		return (reduced ||= matchMedia("(prefers-reduced-motion: reduce)")).matches;
	}
	connectedCallback() {
		if (!styled) {
			const s = document.createElement("style");
			s.textContent = STYLE;
			document.head.append(s);
			styled = true;
		}
		if (!this.$track) {
			this.$track = document.createElement("div");
			this.append(this.$track);
			this.setAttribute("role", "img");
			this.addEventListener("click", (e) => {
				const bar = e.target.closest("note-bar");
				const note = bar && [...this.bars].find(([, b]) => b === bar)?.[0];
				if (note) this.dispatchEvent(new CustomEvent("note:select", { bubbles: true, detail: { index: this._notes.indexOf(note), note } }));
			});
		}
		this.toggleAttribute("empty", !this._notes.length);
		this.label();
		this._measure = () => ((this._lanesFor = null), this.wake());
		this._ro = new ResizeObserver(this._measure);
		this._ro.observe(this);
		this._lang = () => this.label();
		document.addEventListener("lang:change", this._lang);
		this.follow();
		this.wake();
	}
	disconnectedCallback() {
		this._ro?.disconnect();
		this._mo?.disconnect();
		this._keys?.removeEventListener("scroll", this._onScroll);
		document.removeEventListener("lang:change", this._lang);
		cancelAnimationFrame(this._raf);
		this._raf = 0;
	}
	attributeChangedCallback(name, before, after) {
		if (before === after) return;
		if (name === "notes") {
			let list = null;
			try {
				list = JSON.parse(after);
			} catch (e) {
				const clips = decode(after);
				list = clips ? timed(clips[0]) : [];
			}
			return void (this.notes = list);
		}
		if (name === "labels") {
			// drawn again with (or without) their names
			for (const bar of this.bars.values()) bar.remove();
			this.bars.clear();
		}
		if (!this.isConnected) return;
		if (name === "for") this.follow();
		this._lanesFor = null;
		this.wake();
	}
	/* the keyboard we line up with: watch it move and change size */
	follow() {
		this._mo?.disconnect();
		this._keys?.removeEventListener("scroll", this._onScroll);
		const sel = this.getAttribute("for") || "piano-app";
		const kb = document.getElementById(sel) || document.querySelector(sel);
		this._kb = kb;
		if (!kb) return;
		this._ro.observe(kb);
		this._mo = new MutationObserver(this._measure);
		this._mo.observe(kb, { attributes: true, attributeFilter: ["from", "keys", "folded", "octaves"] });
		this._onScroll = () => this.wake();
		// the keys scroll inside <piano-layout>; the bars follow it there
		this._keys = kb.querySelector("piano-layout") || kb;
		this._keys.addEventListener("scroll", this._onScroll, { passive: true });
	}
	/* columns: each key's x and width, in the keyboard's own scrolled space, and where that space starts on us */
	measure() {
		const kb = this._kb;
		const mine = this.getBoundingClientRect();
		const keys = kb && !this._lanesFor ? kb.querySelectorAll("piano-note[midi]") : [];
		const box = this._keys?.getBoundingClientRect();
		if (keys.length && box && box.width && !this._lanesFor) {
			const scroll = this._keys.scrollLeft;
			this.lanes = new Map();
			for (const k of keys) {
				const r = (k.querySelector("piano-note-key") || k).getBoundingClientRect();
				if (r.width) this.lanes.set(Number(k.getAttribute("midi")), { x: r.left - box.left + scroll, w: r.width });
			}
			this._lanesFor = this.lanes.size ? "keys" : null;
		}
		if (this._lanesFor === "keys") return { dx: box.left - this._keys.scrollLeft - mine.left, h: mine.height };
		// no keyboard on screen: spread the notes' own range across our width, white keys as columns
		const ms = this._notes.map((n) => n.midi);
		const lo = ms.length ? Math.min(...ms) : 60;
		const hi = Math.max(ms.length ? Math.max(...ms) : 72, lo + 11);
		const whites = [];
		for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
		const w = mine.width / Math.max(1, whites.length + (isBlack(lo) ? 1 : 0));
		this.lanes = new Map();
		let i = isBlack(lo) ? 1 : 0;
		for (let m = lo; m <= hi; m++) {
			if (isBlack(m)) this.lanes.set(m, { x: i * w - w * 0.3, w: w * 0.6 });
			else this.lanes.set(m, { x: i++ * w, w });
		}
		return { dx: 0, h: mine.height };
	}
	/* draw on the next frame; keep drawing while something moves */
	wake() {
		// hidden (home's other view): no frames; showing it resizes it, and that wakes it
		if (!this.isConnected || this._raf || this.hidden) return;
		this._raf = requestAnimationFrame(() => {
			this._raf = 0;
			if (this.draw() && this.hasAttribute("live") && !this.still) this.wake();
		});
	}
	now() {
		if (this.still) {
			if (this.up) return this._notes.reduce((end, n) => Math.max(end, n.off ?? n.on), 0);
			const page = (Number(this.getAttribute("seconds")) || 5) * 1000;
			return Math.floor(this._time / page) * page; // playback: one still page at a time
		}
		return this.hasAttribute("live") ? performance.now() - this.origin : this._time;
	}
	/* returns whether anything is still on its way (so a live view keeps moving) */
	draw() {
		const { dx, h } = this.measure();
		const now = this.now();
		const span = (Number(this.getAttribute("seconds")) || 5) * 1000;
		const k = h / span; // px per ms
		const up = this.up;
		const s = up ? 1 : -1;
		const seen = new Set();
		let moving = false;
		for (const n of this._notes) {
			const off = n.off ?? now;
			// on screen: up shows [now - span, now], down shows [now, now + span]
			const shown = up ? off >= now - span && n.on <= now : off >= now && n.on <= now + span;
			if (!shown) continue;
			moving = true;
			const lane = this.lanes.get(n.midi);
			if (!lane) continue;
			seen.add(n);
			let bar = this.bars.get(n);
			if (!bar) {
				bar = document.createElement("note-bar");
				if (isBlack(n.midi)) bar.setAttribute("black", "");
				if (n.source === "app") bar.setAttribute("app", "");
				bar.style.opacity = String(0.55 + (0.45 * (n.vel ?? 100)) / 127);
				const labels = this.getAttribute("labels");
				if (labels) {
					const tag = document.createElement("note-name");
					tag.setAttribute("aria-hidden", "true");
					tag.textContent = labels === "midi" ? String(n.midi) : noteName(spell(n.midi), document.documentElement.dataset.names || "letters"); // spelled as the other views spell it
					bar.append(tag);
				}
				this.$track.append(bar);
				this.bars.set(n, bar);
			}
			// in the track, time t sits at s·t·k: a bar spans its start to its end
			// only what changed: a finished bar stays put in the track, so most frames write nothing but the transform below
			const height = Math.max(3, (off - n.on) * k);
			const place = [lane.x + 1, Math.max(2, lane.w - 2), up ? off * k - height : -off * k, height].join();
			if (bar._place !== place) {
				bar._place = place;
				const [left, width, top] = place.split(",");
				Object.assign(bar.style, { left: `${left}px`, width: `${width}px`, top: `${top}px`, height: `${height}px` });
			}
			const held = n.off == null;
			if (bar.hasAttribute("held") !== held) bar.toggleAttribute("held", held);
			// its name, large while it's what you just played, then smaller as it drifts away
			const big = !!bar.firstChild && (held || now - n.on < 1200);
			if (bar.firstChild && bar.hasAttribute("now") !== big) bar.toggleAttribute("now", big);
		}
		for (const [n, bar] of this.bars) if (!seen.has(n)) (bar.remove(), this.bars.delete(n));
		// one transform moves every bar: the track's time 'now' sits on our bottom edge
		this.$track.style.transform = `translate(${dx}px, ${h - s * now * k}px)`;
		return moving;
	}
	/* what screen readers get: the last few notes, by name */
	label() {
		const system = document.documentElement.dataset.names || "letters";
		// spelled as every view spells them (sharps going up, with no key to say otherwise)
		const last = this._notes.slice(-6).map((n) => noteName(spell(n.midi), system));
		this.setAttribute("aria-label", last.length ? ui("fall_label", { notes: last.join(" ") }) : ui("fall_empty"));
	}
}
