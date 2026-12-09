/*
  <piano-app> the instrument dock: thumb sized keys across the full width
  of the screen, a bar to move up and down octaves, see what sounds, pick
  a sound or a MIDI keyboard, and fold it away. The octave, the sound and
  the MIDI keyboard live in the settings (⚙), out of the way of the keys.

  The keyboard holds every key from C1 to B8, and shows as many as fit at
  about 48 px each (8 on a phone held upright, 18 on its side). It moves by
  itself to show keys that a lesson lights or asks to show, never while
  you hold a key.

  Attributes:
  - root-octave: the octave the settings' ‹ › and the computer keys are on
    (default 4, so the computer's Q is MIDI 48); setting it moves the view there
  - transpose: semitones every key plays above (or below) itself, -11 to 11:
    with 2, the C key plays D, so the white keys play D major (default 0)
  - octaves: show exactly this many octaves instead of fitting the screen
  - folded: keys hidden, only the bar shows
  - quiet (reflected): silent keys, set in its settings (kept in store/device.js)
  - chord (reflected): the name of the chord you hold, like "Am"; it shows big in the bar
  - held (reflected): the midi numbers the bar shows, two or more; what you let
    go of stays there 3 s
  - keep: show ☆ while the bar shows two notes or more; kept: ☆ is pressed
  - favourites: the id of a popover with your favourites (a <keep-list>'s panel):
    a door to it starts the bar
  - names: how the keys are labelled: letters (default), german, solfege
  - settings: the sound and MIDI settings are open
  Reflects: from (MIDI number of the first key on screen), keys (how many
  white keys are on screen)

  Children: buttons you put inside start the bar (a menu button, say);
  anything else joins the end of the settings.

  Shortcuts: native accesskeys, so plain keys only ever play the piano:
  h shows or hides the keys, s opens the settings, , and . an octave down / up.
  (The site uses k for search and m for its menu, so leave those free.)
  The settings are a modal <dialog>: Escape or a tap outside closes them.
  Anywhere on the page, unless something else is focused and uses them
  (a field, a select, a range, a radio group, an open dialog/popover, tone-shift,
  a selected piano-roll note, or anything that calls preventDefault itself):
  ← / → move the keys an octave down / up, ⇧↑ / ⇧↓ transpose a half step up / down.
  Plain ↑ / ↓ are left alone, so the page still scrolls.

  Events: noteon / noteoff bubble up from the keyboard, as everywhere;
  notes:keep { midi, keep } when ☆ is tapped (the page keeps them and sets kept).
  Listens on document: notes:play { midi, gap, duration, hidden, loop }, notes:stop (ends a loop),
  notes:play { midi, hold: owner } (holds those keys down until that owner sends
  other notes, by what changed, or midi: [] to let go),
  notes:show { midi, unfold } (unfold: false moves the keys without opening a folded dock), notes:hint { kind, midi, state, label } (lights keys as
  kind-hint="state", the bar says label while nothing sounds), and the computer keys (keydown / keyup) unless
  you're typing in a field.
*/
import { icon } from "../../ui/icons.js";
import { detectChord } from "../../music/notation.js";
import { pretty } from "../../music/chords.js";
import { chordBySlug } from "../../music/library.js";
import { ui, named } from "../../i18n/index.js";
import { settings, setSettings } from "../../store/settings.js";
import { device, setDevice } from "../../store/device.js";
import { VIEWS, notation, setNotation } from "../../store/notation.js";
import { transport } from "../../audio/transport.js";
import { createPhrasePlayer } from "../../audio/phrase-player.js";
const LINGER = 3000; // ms what you let go of stays in the bar
const MIN_OCTAVE = 1;
const MAX_OCTAVE = 8;
const LOW = MIN_OCTAVE * 12; // first key held by the keyboard
const KEY_WIDTH = 48; // px a white key aims for
const isWhite = (m) => ![1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12);
/* white keys counted from the lowest key; a black key counts as the white below it */
const whiteIndex = (m) => {
	let n = 0;
	for (let i = LOW; i < m; i++) if (isWhite(i)) n++;
	return isWhite(m) ? n : n - 1;
};
const whiteAt = (index) => {
	let n = -1;
	for (let m = LOW; ; m++) if (isWhite(m) && ++n === index) return m;
};
const TOTAL_WHITE = (MAX_OCTAVE - MIN_OCTAVE + 1) * 7;
const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
/* notes:play { midi, hold: owner }: the keys that owner holds down, as a whole. Each call
   lets go of what's gone and presses what's new; a note in both sounds on, unstruck.
   The owner is anything with an identity (the element asking, or a string).
   Its keys are its own sources (hold:<n>:<midi>), so your fingers, the computer keys
   and a MIDI keyboard on the same key neither cut it nor get cut by it.
   holds: owner -> Set of midi; answers what that owner holds now */
const holdIds = new Map();
let lastHoldId = 0;
const holdId = (owner) => {
	if (!holdIds.has(owner)) holdIds.set(owner, ++lastHoldId);
	return holdIds.get(owner);
};
/* what a plain or shifted arrow does, if anything: null when something else owns it
   (the focused keyboard, a field, a range, a radio, an open dialog/popover, or anyone
   who already called preventDefault, like tone-shift or a selected piano-roll note) */
export function arrowDecision(e, $layout, overlayOpen) {
	if (e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented || overlayOpen) return null;
	const { key, shiftKey } = e;
	if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown") return null;
	if ((key === "ArrowUp" || key === "ArrowDown") && !shiftKey) return null; // left scrolling the page
	if ($layout?.contains(e.target)) return null; // the focused keyboard handles its own arrows
	if (e.target.closest?.("input, textarea, select, [contenteditable]")) return null;
	return key === "ArrowLeft" || key === "ArrowRight" ? { shift: key === "ArrowLeft" ? -1 : 1 } : { transpose: key === "ArrowUp" ? 1 : -1 };
}
export function holdNotes($l, holds, owner, midi = []) {
	const next = new Set(midi.map(Number).filter(Number.isInteger));
	const id = holdId(owner);
	for (const m of holds.get(owner) || []) if (!next.has(m)) $l.release(`hold:${id}:${m}`);
	// a key it still holds is left alone (press skips it); one let go of meanwhile sounds again
	for (const m of next) $l.playNote({ midi: m, source: `hold:${id}:${m}`, demo: true });
	if (!next.size) holdIds.delete(owner);
	next.size ? holds.set(owner, next) : holds.delete(owner);
	return next;
}
/* the interface words, by selector: [selector, key, text too]; words() puts them in again on lang:change */
const WORDS = [
	['menu [name="loop"]', "loop_last"],
	['menu [name="key"]', "transposed_open", false, "title"],
	['menu [name="sound"]', "piano_settings"],
	['section[name="tempo"]', "tempo", false, "aria-label"],
	['section[name="tempo"] [name="click"] > span:last-child', "tempo_click", true, ""],
	['section[name="tempo"] [name="tap"]', "tempo_tap", true, ""],
	['section[name="tempo"] [name="slower-bpm"]', "tempo_slower"],
	['section[name="tempo"] [name="faster-bpm"]', "tempo_faster"],
	['section[name="tempo"] fieldset[name="beats"] legend', "tempo_beats", true, ""],
	["#piano-settings-title", "piano_settings", true, ""],
	['dialog [name="close"]', "close"],
	['fieldset[name="octave"] legend', "octave", true, ""],
	['[name="down"]', "octave_down"],
	['[name="up"]', "octave_up"],
	['fieldset[name="quiet"] span', "silent_keys", true, ""],
	['fieldset[name="quiet"] small', "silent_keys_about", true, ""],
	['fieldset[name="notation"] legend', "band_views", true, ""],
	...VIEWS.map((v) => [`fieldset[name="notation"] button[value="${v.id}"]`, `view_${v.id}`, true, ""]),
	['fieldset[name="speed"] legend', "loop_speed", true, ""],
	['[name="slower"]', "slower"],
	['[name="faster"]', "faster"],
	['fieldset[name="transpose"] legend', "transpose", true, ""],
	['[name="lower"]', "transpose_down"],
	['[name="raise"]', "transpose_up"],
	['[name="keep"]', "keep_notes"],
	['menu [name="favourites"]', "nav_favourites"],
	// the settings' section titles are drawn by CSS (piano-app.css), from data-label
	['form[name="settings"] > piano-audio', "sound", false, "data-label"],
	['form[name="settings"] > piano-midi', "midi_keyboard", false, "data-label"],
];

export default class PianoApp extends HTMLElement {
	get rootOctave() {
		return Number(this.getAttribute("root-octave")) || 4;
	}
	/* white keys on screen */
	get keys() {
		const fixed = Number(this.getAttribute("octaves"));
		if (fixed) return Math.min(TOTAL_WHITE, fixed * 7);
		const w = this.clientWidth || window.innerWidth;
		return Math.max(7, Math.min(36, Math.round(w / KEY_WIDTH)));
	}
	/* kept for older callers: octaves on screen, rounded up */
	get octaves() {
		return Math.ceil(this.keys / 7);
	}

	connectedCallback() {
		if (!this.$vst) this.build();
		window.addEventListener("resize", this._onResize);
		document.addEventListener("lang:change", this._onLang);
		document.addEventListener("names:change", this._onLang);
		document.addEventListener("notes:play", this._onPlay);
		document.addEventListener("notes:show", this._onShow);
		document.addEventListener("notes:hint", this._onHint);
		document.addEventListener("keydown", this._onKey);
		document.addEventListener("keyup", this._onKey);
		window.addEventListener("pagehide", this._onPageHide);
		this._follow.observe(this.$layout, { subtree: true, attributeFilter: ["quest-hint", "jam-hint"] });
		this._unsubTransport = transport.subscribe(() => this.showTempo());
		const content = document.getElementById("content") || document.body;
		if (content) this._extWatch.observe(content, { subtree: true, childList: true, attributes: true, attributeFilter: ["playing", "recording", "counting", "bpm"] });
		this.syncExternalClock();
		// piano-vst builds its keyboard on connect
		queueMicrotask(() => this.fit(true));
	}
	disconnectedCallback() {
		window.removeEventListener("resize", this._onResize);
		document.removeEventListener("lang:change", this._onLang);
		document.removeEventListener("names:change", this._onLang);
		document.removeEventListener("notation:change", this._onNotation);
		document.removeEventListener("notes:play", this._onPlay);
		document.removeEventListener("notes:stop", this._onStop);
		clearTimeout(this._loopTimer);
		document.removeEventListener("notes:show", this._onShow);
		document.removeEventListener("notes:hint", this._onHint);
		document.removeEventListener("keydown", this._onKey);
		document.removeEventListener("keyup", this._onKey);
		window.removeEventListener("pagehide", this._onPageHide);
		this._follow.disconnect();
		this._extWatch?.disconnect();
		this._unsubTransport?.();
		this._unsubTransport = null;
		this.stopPulse();
		this._phrase?.stop();
		this._timers?.forEach(clearTimeout);
		this.letGo();
	}
	build() {
		// buttons you put inside join the bar, the rest joins the settings
		const own = [...this.children];
		this.innerHTML = `
			<menu>
				<button name="favourites" type="button" title="${ui("nav_favourites")}" aria-label="${ui("nav_favourites")}" aria-expanded="false" hidden>${icon("favourites")}</button>
				<output name="notes" aria-live="off"></output>
				<button name="keep" type="button" aria-pressed="false" hidden>${icon("star")}</button>
				<button name="loop" type="button" aria-pressed="false" title="${ui("loop_last")}" aria-label="${ui("loop_last")}" hidden>${icon("repeat")}</button>
				<button name="key" type="button" title="${ui("transposed_open")}" hidden></button>
				<button name="tempo" type="button" popovertarget="piano-tempo" aria-expanded="false" accesskey="t"><span name="pulse" aria-hidden="true"></span><span name="bpm"></span></button>
				<button name="fold" type="button" title="${ui("keys_hide")}" aria-label="${ui("keys_hide")}" accesskey="h"></button>
				<button name="sound" type="button" title="${ui("piano_settings")}" aria-label="${ui("piano_settings")}" aria-expanded="false" accesskey="s">${icon("settings")}</button>
			</menu>
			<section id="piano-tempo" popover name="tempo" aria-label="${ui("tempo")}">
				<div name="tempo-top">
					<button name="click" type="button" aria-pressed="false"><span name="pulse" aria-hidden="true"></span><span>${ui("tempo_click")}</span></button>
					<button name="tap" type="button">${ui("tempo_tap")}</button>
				</div>
				<div name="tempo-bpm">
					<button name="slower-bpm" type="button" aria-label="${ui("tempo_slower")}" title="${ui("tempo_slower")}">${icon("minus")}</button>
					<output name="bpm-value"></output>
					<button name="faster-bpm" type="button" aria-label="${ui("tempo_faster")}" title="${ui("tempo_faster")}">${icon("plus")}</button>
				</div>
				<fieldset name="beats" role="group">
					<legend>${ui("tempo_beats")}</legend>
					<button name="beats" type="button" value="3" aria-pressed="false">3/4</button>
					<button name="beats" type="button" value="4" aria-pressed="true">4/4</button>
					<button name="beats" type="button" value="6" aria-pressed="false">6/8</button>
				</fieldset>
				<p name="tempo-status" role="status"></p>
			</section>
			<dialog name="settings" aria-labelledby="piano-settings-title" closedby="any">
			<header><h2 id="piano-settings-title">${ui("piano_settings")}</h2><button name="close" type="button" aria-label="${ui("close")}" title="${ui("close")}">${icon("close")}</button></header>
			<form name="settings" method="dialog">
				<fieldset name="octave">
					<legend>${ui("octave")}</legend>
					<button name="down" type="button" title="${ui("octave_down")}" aria-label="${ui("octave_down")}" accesskey=",">${icon("left")}</button>
					<output name="octave"></output>
					<button name="up" type="button" title="${ui("octave_up")}" aria-label="${ui("octave_up")}" accesskey=".">${icon("right")}</button>
				</fieldset>
				<fieldset name="quiet"><label><input type="checkbox" name="quiet" /> <span>${ui("silent_keys")}</span></label><small>${ui("silent_keys_about")}</small></fieldset>
				<fieldset name="notation" role="group">
					<legend>${ui("band_views")}</legend>
					${VIEWS.map((v) => `<button type="button" name="notation" value="${v.id}" aria-pressed="false">${ui(`view_${v.id}`)}</button>`).join("")}
				</fieldset>
				<fieldset name="speed">
					<legend>${ui("loop_speed")}</legend>
					<button name="slower" type="button" title="${ui("slower")}" aria-label="${ui("slower")}">${icon("minus")}</button>
					<output name="speed"></output>
					<button name="faster" type="button" title="${ui("faster")}" aria-label="${ui("faster")}">${icon("plus")}</button>
				</fieldset>
				<fieldset name="transpose">
					<legend>${ui("transpose")}</legend>
					<button name="lower" type="button" title="${ui("transpose_down")}" aria-label="${ui("transpose_down")}">${icon("minus")}</button>
					<output name="transpose"></output>
					<button name="raise" type="button" title="${ui("transpose_up")}" aria-label="${ui("transpose_up")}">${icon("plus")}</button>
					<button name="reset" type="button">C</button>
				</fieldset>
			</form>
			<footer></footer>
			</dialog>`;
		// on the right, first of the buttons, under the thumb
		this.querySelector("menu > output").after(...own.filter((el) => el.localName === "button"));
		this.$settings = this.querySelector('form[name="settings"]');
		this.$dialog = this.querySelector('dialog[name="settings"]');
		this.$settings.addEventListener("submit", (e) => e.preventDefault());
		// Escape, or a tap on the backdrop (where closedby isn't known yet), closes it
		this.$dialog.addEventListener("close", () => this.removeAttribute("settings"));
		this.$dialog.querySelector('[name="close"]').addEventListener("click", () => this.$dialog.close());
		this.$dialog.addEventListener("click", (e) => {
			if (e.target !== this.$dialog) return;
			const r = this.$dialog.getBoundingClientRect();
			if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) this.$dialog.close();
		});
		this.$octave = this.querySelector('output[name="octave"]');
		this.$transpose = this.querySelector('output[name="transpose"]');
		this.$key = this.querySelector('button[name="key"]');
		this.$key.addEventListener("click", () => this.setAttribute("settings", ""));
		this.querySelector('[name="lower"]').addEventListener("click", () => this.transposeBy(-1));
		this.querySelector('[name="raise"]').addEventListener("click", () => this.transposeBy(1));
		this.querySelector('[name="reset"]').addEventListener("click", () => this.removeAttribute("transpose"));
		this.$extra = own.filter((el) => el.localName !== "button");
		this.$vst = document.createElement("piano-vst");
		const $layout = document.createElement("piano-layout");
		const attrs = { "root-octave": MIN_OCTAVE, octaves: MAX_OCTAVE - MIN_OCTAVE + 1, "keyboard-octave": this.rootOctave, "show-notes": true, "no-center": "", "input-mouse": true, "input-keyboard": true, "input-midi": true, "output-midi": true };
		for (const [k, v] of Object.entries(attrs)) $layout.setAttribute(k, v);
		if (this.hasAttribute("names")) $layout.setAttribute("names", this.getAttribute("names"));
		this.$vst.append($layout);
		this.append(this.$vst);
		// the synth's sound picker and the MIDI picker show in the settings
		const settle = () => {
			// a paragraph you put inside (help links, say) is the footer; the rest are settings
			this.$settings.append(...[this.$vst.$pianoAudio, this.$vst.$pianoMidi].filter(Boolean), ...this.$extra.filter((el) => el.localName !== "p"));
			this.$dialog.querySelector("footer").append(...this.$extra.filter((el) => el.localName === "p"));
			// the section titles of what just moved in (words() keeps them in step after)
			this.$vst.$pianoAudio?.setAttribute("data-label", ui("sound"));
			this.$vst.$pianoMidi?.setAttribute("data-label", ui("midi_keyboard"));
			this.showOctave();
		};
		this.$vst.$pianoAudio ? settle() : customElements.whenDefined("piano-vst").then(() => requestAnimationFrame(settle));
		this.$fold = this.querySelector('[name="fold"]');
		this.$menu = this.querySelector(":scope > menu");
		this.$tempoBtn = this.querySelector('menu [name="tempo"]');
		this.$tempoBpm = this.$tempoBtn.querySelector('[name="bpm"]');
		this.$tempoPop = this.querySelector('section[name="tempo"]');
		this.$clickBtn = this.$tempoPop.querySelector('[name="click"]');
		this.$bpmValue = this.$tempoPop.querySelector('output[name="bpm-value"]');
		this.$tempoStatus = this.$tempoPop.querySelector('[name="tempo-status"]');
		const saved = settings();
		if (saved.bpm) transport.setBpm(saved.bpm);
		if (saved.beats) transport.setBeats(saved.beats);
		this.$tempoBtn.addEventListener("click", (e) => {
			if (!e.shiftKey) return;
			e.preventDefault();
			transport.setClick(!transport.click);
		});
		this.$tempoPop.addEventListener("beforetoggle", (e) => {
			const open = e.newState === "open";
			this.$tempoBtn.setAttribute("aria-expanded", String(open));
			if (open && this.$menu) {
				const r = this.$menu.getBoundingClientRect();
				this.$tempoPop.style.setProperty("--tempo-bottom", `${Math.max(8, Math.round(window.innerHeight - r.top + 8))}px`);
			}
		});
		this.$clickBtn.addEventListener("click", () => transport.setClick(!transport.click));
		this.$tempoPop.querySelector('[name="tap"]').addEventListener("click", () => {
			const v = transport.tap();
			if (v != null) {
				if (settings().bpm !== v) setSettings({ bpm: v });
				this.sayTempo(ui("tempo_now", { bpm: v }));
			} else {
				this.sayTempo(ui("tempo_tap_again"));
			}
		});
		const stepBpm = (delta) => {
			const v = transport.setBpm(transport.bpm + delta);
			if (settings().bpm !== v) setSettings({ bpm: v });
			this.sayTempo(ui("tempo_now", { bpm: v }));
		};
		this.$tempoPop.querySelector('[name="slower-bpm"]').addEventListener("click", (e) => stepBpm(e.shiftKey ? -1 : -5));
		this.$tempoPop.querySelector('[name="faster-bpm"]').addEventListener("click", (e) => stepBpm(e.shiftKey ? 1 : 5));
		this.$tempoPop.querySelector('fieldset[name="beats"]').addEventListener("click", (e) => {
			const b = e.target.closest('button[name="beats"]');
			if (!b) return;
			const v = transport.setBeats(Number(b.value));
			if (settings().beats !== v) setSettings({ beats: v });
		});
		this._onPageHide = () => transport.setClick(false);
		this._extWatch = new MutationObserver(() => this.syncExternalClock());
		this.$notes = this.querySelector('output[name="notes"]');
		this.querySelector('[name="down"]').addEventListener("click", () => this.shift(-1));
		this.querySelector('[name="up"]').addEventListener("click", () => this.shift(1));
		this.$fold.addEventListener("click", () => {
			this.toggleAttribute("folded");
			if (this.hasAttribute("folded")) this.removeAttribute("settings");
		});
		// ☆ asks to keep what the bar shows (or to let it go): notes:keep { midi, keep }
		this.$door = this.querySelector('menu [name="favourites"]');
		this.showDoor();
		this.$keep = this.querySelector('[name="keep"]');
		this.$keep.setAttribute("aria-label", ui("keep_notes"));
		this.$keep.title = ui("keep_notes");
		this.$keep.addEventListener("click", () => {
			const midi = (this.getAttribute("held") || "").split(" ").filter(Boolean).map(Number);
			if (midi.length) this.dispatchEvent(new CustomEvent("notes:keep", { bubbles: true, detail: { midi, keep: !this.hasAttribute("kept") } }));
		});
		// ↻ repeats the last sound a page played, at the loop speed, until pressed again
		this.$loop = this.querySelector('[name="loop"]');
		this.$loop.addEventListener("click", () => (this.hasAttribute("looping") ? this.stopLoop() : this.startLoop()));
		this.$speed = this.querySelector('output[name="speed"]');
		// silent keys: your own playing makes no sound here, kept on this device
		const $quiet = this.querySelector('input[name="quiet"]');
		const quiet = (on) => {
			this.$vst.toggleAttribute("quiet", on);
			this.toggleAttribute("quiet", on);
			$quiet.checked = on;
			if (device().quiet !== on) setDevice({ quiet: on });
		};
		$quiet.addEventListener("change", () => quiet($quiet.checked));
		quiet(!!device().quiet);
		// how notes are written, app-wide: a button each, aria-pressed marks the one in use
		this.$notation = this.querySelector('fieldset[name="notation"]');
		this.$notation.addEventListener("click", (e) => {
			const b = e.target.closest('button[name="notation"]');
			if (b) setNotation(b.value);
		});
		this._onNotation = () => this.showNotation();
		document.addEventListener("notation:change", this._onNotation);
		this.showNotation();
		this.querySelector('[name="slower"]').addEventListener("click", () => this.setSpeed(this.speed - 0.25));
		this.querySelector('[name="faster"]').addEventListener("click", () => this.setSpeed(this.speed + 0.25));
		this.setSpeed(Number(settings().speed) || 1);
		this._onStop = () => this.stopLoop();
		document.addEventListener("notes:stop", this._onStop);
		this.$gear = this.querySelector('[name="sound"]');
		this.$gear.addEventListener("click", () => {
			this.toggleAttribute("settings");
			// asking for the settings of folded keys opens them too
			if (this.hasAttribute("settings")) this.removeAttribute("folded");
		});
		this._onResize = () => this.fit();
		this._onLang = () => this.words();
		this._onPlay = (e) => this.playNotes(e.detail || {});
		this._onShow = (e) => this.show(e.detail?.midi || [], e.detail || {});
		this._onHint = (e) => this.hint(e.detail || {});
		this._hints = {};
		this._onKey = (e) => this.onKey(e);
		this._timers = new Set();
		// what sounds, by name, in the bar: also notes from a MIDI keyboard off screen
		this._sounding = new Map();
		const onNote = (e) => {
			if (e.target !== this.$layout || e.detail?.demo) return;
			e.type === "noteon" ? this._sounding.set(e.detail.midi, e.detail.name) : this._sounding.delete(e.detail.midi);
			this.showSounding(e.type === "noteoff");
		};
		this.$vst.addEventListener("noteon", onNote);
		this.$vst.addEventListener("noteoff", onNote);
		this.$vst.addEventListener("sustainon", () => this.showSounding());
		this.$vst.addEventListener("sustainoff", () => this.showSounding());
		// arrows on the focused keyboard move the dock, not the keyboard's own range
		this.$vst.addEventListener("keydown", (e) => {
			if (!this.$layout?.contains(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
			const by = e.key === "ArrowUp" || e.key === "ArrowRight" ? 1 : e.key === "ArrowDown" || e.key === "ArrowLeft" ? -1 : 0;
			if (!by) return;
			if (e.shiftKey) e.key === "ArrowDown" ? this.removeAttribute("transpose") : this.transposeBy(by);
			else this.shift(by);
			e.preventDefault();
			e.stopPropagation();
		}, true);
		// lessons light keys to play: bring them on screen once your hands are off the keys
		this._follow = new MutationObserver(() => this.queueFollow());
		$layout.addEventListener("pointerup", () => this._followPending && this.queueFollow());
		$layout.addEventListener("pointercancel", () => this._followPending && this.queueFollow());
	}
	/* the interface words again, in the page's language */
	words() {
		for (const [sel, key, text, attrs = "aria-label title"] of WORDS) {
			const $el = this.querySelector(sel);
			if (!$el) continue;
			const s = ui(key);
			if (text) $el.textContent = s;
			for (const a of attrs.split(" ").filter(Boolean)) $el.setAttribute(a, s);
		}
		this.$fold?.setAttribute("aria-label", ui(this.hasAttribute("folded") ? "keys_show" : "keys_hide"));
		this.$fold.title = this.$fold.getAttribute("aria-label");
		this.showOctave();
		this.showTempo();
		if (this._sounding) this.showSounding();
	}
	sayTempo(text) {
		if (!this.$tempoStatus) return;
		this.$tempoStatus.textContent = "";
		requestAnimationFrame(() => (this.$tempoStatus.textContent = text));
	}
	/* until landing 3, jam-band and sketch-pad keep their own clocks: quiet our click while either plays */
	syncExternalClock() {
		const active = document.querySelector("jam-band[playing], sketch-pad[playing], sketch-pad[recording], sketch-pad[counting]");
		this._extBpm = active ? Number(active.getAttribute("bpm") || active.clip?.bpm) || null : null;
		transport.setMuted(!!active);
		this.showTempo();
	}
	showTempo() {
		if (!this.$tempoBtn) return;
		const shownBpm = this._extBpm || transport.bpm;
		const on = transport.click;
		const paused = on && transport.muted;
		this.$tempoBpm.textContent = String(shownBpm);
		this.$tempoBtn.toggleAttribute("clicking", on && !paused);
		this.$tempoBtn.toggleAttribute("paused", paused);
		const label = ui(paused ? "tempo_bar_paused" : on ? "tempo_bar_on" : "tempo_bar_off", { bpm: shownBpm });
		this.$tempoBtn.setAttribute("aria-label", label);
		this.$tempoBtn.title = label;
		this.$clickBtn.setAttribute("aria-pressed", String(on));
		this.$bpmValue.innerHTML = `${transport.bpm} <small>bpm</small>`;
		this.$tempoPop.querySelectorAll('button[name="beats"]').forEach((b) => b.setAttribute("aria-pressed", String(Number(b.value) === transport.beats)));
		if (on && transport.running && !transport.muted) this.startPulse();
		else this.stopPulse();
	}
	startPulse() {
		if (this._pulseRaf) return;
		const step = () => {
			if (!transport.click || !transport.running || transport.muted) return this.stopPulse();
			const pos = transport.audibleStep();
			const beat = pos && pos.phase < 0.28 ? (pos.beat === 0 ? "1" : "other") : "";
			if (beat !== this._lastBeat) {
				this._lastBeat = beat;
				for (const el of [this.$tempoBtn, this.$clickBtn]) {
					if (!el) continue;
					beat ? el.setAttribute("beat", beat) : el.removeAttribute("beat");
				}
			}
			this._pulseRaf = requestAnimationFrame(step);
		};
		this._pulseRaf = requestAnimationFrame(step);
	}
	stopPulse() {
		if (this._pulseRaf) cancelAnimationFrame(this._pulseRaf);
		this._pulseRaf = 0;
		this._lastBeat = "";
		this.$tempoBtn?.removeAttribute("beat");
		this.$clickBtn?.removeAttribute("beat");
	}
	get transpose() {
		return Math.max(-11, Math.min(11, Math.round(Number(this.getAttribute("transpose")) || 0)));
	}
	transposeBy(by) {
		const t = Math.max(-11, Math.min(11, this.transpose + by));
		t ? this.setAttribute("transpose", t) : this.removeAttribute("transpose");
	}
	showNotation() {
		const v = notation();
		this.$notation?.querySelectorAll('button[name="notation"]').forEach((b) => b.setAttribute("aria-pressed", String(b.value === v)));
	}
	showOctave() {
		// note names as the page names them (C, do); the octave number stays
		const c = named("C");
		if (this.$octave) this.$octave.value = c + this.rootOctave;
		if (!this.$transpose) return;
		const t = this.transpose;
		const name = named(NAMES[((t % 12) + 12) % 12]);
		const $reset = this.querySelector('[name="reset"]');
		$reset.textContent = c;
		$reset.title = ui("transpose_reset", { c });
		$reset.setAttribute("aria-label", $reset.title);
		// what the C key plays now
		this.$transpose.value = t ? `${ui("c_plays", { c, note: name })} (${t > 0 ? "+" : "−"}${Math.abs(t)})` : ui("off");
		this.$key.hidden = !t;
		this.$key.textContent = t ? ui("in_key", { note: name }) : "";
		this.querySelector('[name="reset"]').hidden = !t;
		this.$layout?.setAttribute("modal-shift", t);
	}
	/* the settings attribute and the dialog go together */
	showSettings() {
		const open = this.hasAttribute("settings");
		this.$gear.setAttribute("aria-expanded", String(open));
		if (open && !this.$dialog.open && this.isConnected) this.$dialog.showModal();
		if (!open && this.$dialog.open) this.$dialog.close();
	}
	showSounding(releasing = false) {
		const held = [...this._sounding.entries()].sort((a, b) => a[0] - b[0]);
		const last = this._shown || [];
		clearTimeout(this._lingerTimer);
		// letting go of two notes or more: they stay in the bar a moment, to read, open or keep
		const fewer = releasing && last.length >= 2 && held.length < last.length && held.every(([m]) => last.some(([n]) => n === m));
		if (fewer) {
			this._lingerTimer = setTimeout(() => ((this._shown = null), this.showSounding()), LINGER);
			return;
		}
		this._shown = held;
		const names = held.map(([, n]) => named(n));
		const pedal = this.$layout?.hasAttribute("sustain");
		const text = names.join(" ") + (pedal ? (names.length ? " · " : "") + ui("pedal") : "");
		const midi = held.map(([m]) => Number(m));
		// three notes or more that make a chord: its name, big
		const chord = held.length >= 3 && detectChord(midi);
		const span = document.createElement("span");
		span.textContent = text;
		if (chord) {
			const label = pretty(chord);
			const shown = named(chord);
			const entry = chordBySlug(chord.replace("#", "sharp"));
			const name = document.createElement(entry ? "a" : "strong");
			if (entry) name.href = `${this.getAttribute("chord-library") || "/library/chords"}/${entry.slug}`;
			name.textContent = shown;
			this.$notes.replaceChildren(name, span);
			this.setAttribute("chord", label);
		} else {
			this.removeAttribute("chord");
			// nothing sounding: what a hint asks you to play, if one does
			const ask = Object.values(this._hints || {}).find(Boolean);
			if (!text && ask) span.textContent = ask;
			this.$notes.replaceChildren(...(span.textContent ? [span] : []));
			if (held.length >= 3) {
				const hint = document.createElement("small");
				hint.textContent = ui("fav_no_name");
				this.$notes.append(hint);
			}
		}
		// two notes or more can be kept, as they are
		midi.length >= 2 ? this.setAttribute("held", midi.join(" ")) : this.removeAttribute("held");
		this.showKeep();
	}
	/* notes:hint { kind, midi, state, label }: light these keys as the dock's own state,
	   kind-hint="state" on each (keep-hint, say); an empty midi clears that kind.
	   label is what the bar says while nothing sounds ("Play C/E: E G C") */
	hint({ kind = "keep", midi = [], state = "", label = "" } = {}) {
		if (!/^[a-z]+$/.test(kind) || !this.$layout) return;
		const attr = `${kind}-hint`;
		this.$layout.querySelectorAll(`piano-note[${attr}]`).forEach((n) => n.removeAttribute(attr));
		for (const m of midi) this.$layout.querySelector(`piano-note[midi="${Number(m)}"]`)?.setAttribute(attr, state);
		this._hints[kind] = midi.length ? label : "";
		this.showSounding();
	}
	/* the door to your favourites (favourites="<popover id>"): there when asked for */
	showDoor() {
		const id = this.getAttribute("favourites");
		this.$door.hidden = !id;
		id ? this.$door.setAttribute("popovertarget", id) : this.$door.removeAttribute("popovertarget");
	}
	/* ☆ shows when asked for (keep) and there's something to keep; kept says it is already */
	showKeep() {
		if (!this.$keep) return;
		this.$keep.hidden = !this.hasAttribute("keep") || !this.hasAttribute("held");
		this.$keep.setAttribute("aria-pressed", String(this.hasAttribute("kept")));
	}

	/* a demo: played on the keys so you see and hear it; quests ignore notes marked demo */
	setSpeed(v) {
		this.speed = Math.min(2, Math.max(0.5, v));
		if (settings().speed !== this.speed) setSettings({ speed: this.speed });
		this.$speed.textContent = `${this.speed}×`;
	}
	/** play the last sound again and again, locked to the shared transport */
	startLoop() {
		if (!this._last) return;
		this.setAttribute("looping", "");
		this.$loop.setAttribute("aria-pressed", "true");
		this.dispatchEvent(new CustomEvent("loop:start", { bubbles: true, detail: this._last }));
		this.playNotes({ ...this._last, loop: true, again: true });
	}
	stopLoop() {
		clearTimeout(this._loopTimer);
		this._phrase?.stop();
		if (!this.hasAttribute("looping")) return;
		this.removeAttribute("looping");
		this.$loop?.setAttribute("aria-pressed", "false");
		this.dispatchEvent(new CustomEvent("loop:stop", { bubbles: true }));
	}
	/* notes:play with hold: owner, see holdNotes */
	hold(owner, midi = []) {
		if (!this.$layout) return;
		this._holds ??= new Map();
		// a page that holds notes is its own keyboard: the dock stays as it is, folded or where it was
		holdNotes(this.$layout, this._holds, owner, midi);
	}
	/* let go of every hold (folded, gone) */
	letGo() {
		this.$layout?.releaseAll((s) => s.startsWith("hold:"));
		for (const owner of this._holds?.keys() || []) holdIds.delete(owner);
		this._holds?.clear();
	}
	playNotes({ midi = [], gap = 0, duration = 1400, hidden = false, loop = false, again = false, hold } = {}) {
		const $l = this.$layout;
		if (hold != null) return this.hold(hold, midi);
		if (!$l || !midi.length) return;
		// a new sound is the one ↻ repeats; asking for a loop starts it, a loop going on takes it over
		if (!again && !hidden) {
			this._last = { midi, gap, duration };
			this.$loop.hidden = false;
			if (loop || this.hasAttribute("looping")) return this.startLoop();
		}
		this._phrase ??= createPhrasePlayer(transport);
		// hidden: for ear training, sound only, no keys lit
		if (hidden) {
			const send = (type, m) => $l.dispatchEvent(new CustomEvent(type, { bubbles: true, detail: { ...$l.getMidiNoteInfo(m), velocity: 100, channel: 0, source: "api", demo: true } }));
			this._phrase.play(
				{ midi, gap, duration, loop: !!loop },
				{
					onNoteOn: (m) => send("noteon", m),
					onNoteOff: (m) => send("noteoff", m),
				},
			);
			return;
		}
		this.show(midi);
		const run = (this._demoRun = (this._demoRun || 0) + 1);
		this._phrase.play(
			{ midi, gap, duration, loop: !!loop },
			{
				onNoteOn: (m, i) => $l.playNote({ midi: m, source: `demo:${run}:${i}`, demo: true }),
				onNoteOff: (m, i) => $l.stopNote({ midi: m, source: `demo:${run}:${i}` }),
			},
		);
	}
	/* open the dock and move it so these notes are on screen; unfold: false leaves it folded,
	   the keys moved there for when it opens */
	show(midi, { unfold = true } = {}) {
		if (!midi.length) return;
		const folded = this.hasAttribute("folded");
		if (folded && !unfold) return this.view(midi);
		this.removeAttribute("folded");
		// unfolding fits the keys on the next frame: move after that, or it moves us back
		folded ? requestAnimationFrame(() => this.view(midi, true)) : this.view(midi, true);
	}
	/* move the view so these notes are on screen, the fewest keys away */
	view(midi, smooth) {
		const n = this.keys;
		const lo = whiteIndex(Math.min(...midi));
		const hi = whiteIndex(Math.max(...midi));
		const from = this.fromIndex;
		if (lo >= from && hi < from + n) return;
		const span = hi - lo + 1;
		const start = span >= n ? lo : lo - Math.floor((n - span) / 2);
		this.scrollToIndex(start, smooth);
	}
	queueFollow() {
		if (this._followQueued) return;
		this._followQueued = true;
		requestAnimationFrame(() => {
			this._followQueued = false;
			if (this.$layout?._pointers?.size) return void (this._followPending = true);
			this._followPending = false;
			const lit = (sel) => [...this.$layout.querySelectorAll(sel)].map((n) => Number(n.getAttribute("midi")));
			// a band playing leads: its keys come round again and again, a quest's wait
			const jam = lit("piano-note[jam-hint]");
			const now = lit('piano-note[quest-hint], piano-note[jam-hint="now"]');
			const midi = jam.length ? jam : now;
			if (midi.length) this.view(midi, true);
		});
	}
	onKey(e) {
		if (e.type === "keydown" && this.onArrow(e)) return;
		const $l = this.$layout;
		if (!$l?.keyIsPianoKey || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
		if ($l.contains(e.target)) return; // focused: it listens itself
		if (e.target.closest?.("input, textarea, select, [contenteditable]")) return;
		if (e.type === "keyup") return $l.onKeyup(e); // lets go of whatever that key started
		if ($l.keyIsPianoKey(e.key)) $l.onKeydown(e);
	}
	/* ← / → anywhere: an octave down / up. ⇧↑ / ⇧↓: transpose a half step. Plain ↑ / ↓ keep scrolling. */
	onArrow(e) {
		const d = arrowDecision(e, this.$layout, !!document.querySelector("dialog[open], :popover-open"));
		if (!d) return false;
		d.shift !== undefined ? this.shift(d.shift) : this.transposeBy(d.transpose);
		e.preventDefault();
		return true;
	}
	get $layout() {
		return this.$vst?.querySelector("piano-layout");
	}
	/* ‹ ›: an octave down or up, for the view and the computer keys */
	shift(by) {
		const root = Math.max(MIN_OCTAVE, Math.min(MAX_OCTAVE, this.rootOctave + by));
		this.setAttribute("root-octave", root);
	}
	get fromIndex() {
		return this._fromIndex ?? 0;
	}
	scrollToIndex(index, smooth = false) {
		const $l = this.$layout;
		if (!$l) return;
		index = Math.max(0, Math.min(TOTAL_WHITE - this.keys, Math.round(index)));
		this._fromIndex = index;
		const from = whiteAt(index);
		this.setAttribute("from", from);
		const $first = $l.querySelector(`piano-note[midi="${LOW}"]`);
		const $note = $l.querySelector(`piano-note[midi="${from}"]`);
		if (!$first || !$note) return;
		const left = $note.offsetLeft - $first.offsetLeft;
		if (Math.abs($l.scrollLeft - left) < 1) return;
		smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? $l.scrollTo({ left, behavior: "smooth" }) : ($l.scrollLeft = left);
	}
	fit(first = false) {
		const $l = this.$layout;
		if (!$l) return;
		const n = this.keys;
		const center = this._fromIndex === undefined ? null : this.fromIndex + this._keys / 2;
		this._keys = n;
		this.style.setProperty("--white-keys", n);
		// in px from our own width (container query units cost a layout per touch on phones)
		const width = this.clientWidth || window.innerWidth;
		const margin = parseFloat(getComputedStyle($l).marginLeft) * 2 || 8;
		$l.style.setProperty("--note-width", `${Math.floor(((width - margin) / n) * 100) / 100}px`);
		this.setAttribute("keys", n);
		this.$fold.innerHTML = icon(this.hasAttribute("folded") ? "up" : "down");
		this.$fold?.setAttribute("aria-label", ui(this.hasAttribute("folded") ? "keys_show" : "keys_hide"));
		this.$fold.title = this.$fold.getAttribute("aria-label");
		if ($l.getAttribute("keyboard-octave") != this.rootOctave) $l.setAttribute("keyboard-octave", this.rootOctave);
		let index;
		if (first) {
			// an explicit root-octave starts there; else middle C in the middle
			index = this.hasAttribute("root-octave") || this.hasAttribute("octaves") ? whiteIndex(this.rootOctave * 12) : whiteIndex(60) - Math.floor(n / 2);
		} else {
			index = center === null ? whiteIndex(this.rootOctave * 12) : Math.round(center - n / 2);
		}
		// sizes settle on the next frame
		requestAnimationFrame(() => this.scrollToIndex(index));
	}
	static get observedAttributes() {
		return ["folded", "root-octave", "octaves", "settings", "transpose", "names", "keep", "kept", "favourites"];
	}
	attributeChangedCallback(name, oldVal, newVal) {
		if (!this.$fold || oldVal === newVal) return;
		if (name === "favourites") return this.showDoor();
		if (name === "keep" || name === "kept") return this.showKeep();
		if (name === "transpose") return this.showOctave();
		if (name === "names") return newVal ? this.$layout?.setAttribute("names", newVal) : this.$layout?.removeAttribute("names");
		if (name === "settings") return this.showSettings();
		if (name === "folded") {
			if (newVal !== null) (this.stopLoop(), this.letGo(), this.$vst.panic?.());
			return this.fit();
		}
		if (name === "root-octave") {
			this.$layout?.setAttribute("keyboard-octave", this.rootOctave);
			this.showOctave();
			return this.scrollToIndex(whiteIndex(this.rootOctave * 12), true);
		}
		this.fit();
	}
}
