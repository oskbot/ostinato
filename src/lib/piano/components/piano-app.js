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

  Shortcuts: its buttons name their action (shortcut="keys-fold" and so on); the
  actual keys live once, in src/lib/ui/shortcuts.js, which <key-shortcuts> reads
  to set accesskey (h hides/shows the keys, s opens the settings, , and . an
  octave down / up: plain keys still only ever play the piano) and to dispatch
  the rest — ← / → an octave down / up, ⇧↑ / ⇧↓ a half step, from anywhere on
  the page unless a field, a select, an open dialog/popover, or anyone who
  already handled the key (tone-shift, a selected piano-roll note) owns it
  instead; plain ↑ / ↓ are left alone, so the page still scrolls (a slider
  in the row is a field, so its arrows are its own). The settings are a
  device row, not a dialog: a region above the bar, the devices side by side
  in signal order (Input → Note effect → Instrument → Audio effect), scrolling
  sideways inside it, the keys playable under it. ⚙ or Escape closes it.

  Events: noteon / noteoff bubble up from the keyboard, as everywhere;
  notes:keep { midi, keep } when ☆ is tapped (the page keeps them and sets kept).
  Listens on document: notes:play { midi, gap, duration, hidden, loop, label }, notes:stop (ends a loop),
  notes:play { midi, hold: owner } (holds those keys down until that owner sends
  other notes, by what changed, or midi: [] to let go),
  notes:show { midi, unfold } (unfold: false moves the keys without opening a folded dock), notes:hint { kind, midi, state, label } (lights keys as
  kind-hint="state", the bar says label while nothing sounds), and the computer keys (keydown / keyup) unless
  you're typing in a field.
*/
import { icon } from "../../ui/icons.js";
import { ui } from "../../i18n/index.js";
import { settings, setSettings } from "../../store/settings.js";
import { device, setDevice } from "../../store/device.js";
import { transport } from "../../audio/transport.js";
import { player } from "../../audio/player.js";
import { listDevices } from "../../audio/devices.js";
import { mixin } from "../../mixin.js";
import { MIN_OCTAVE, MAX_OCTAVE, KEY_WIDTH, whiteIndex, TOTAL_WHITE } from "./piano-app-keys.js";
import { bar } from "./piano-app-bar.js";
import { play } from "./piano-app-play.js";
export { holdNotes } from "./piano-app-hold.js";

/* the interface words, by selector: [selector, key, text too]; words() puts them in again on lang:change */
const WORDS = [
	['menu [name="key"]', "transposed_open", false, "title"],
	['menu [name="sound"]', "piano_settings"],
	['section[name="tempo"]', "tempo", false, "aria-label"],
	['section[name="tempo"] [name="click"] > span:last-child', "tempo_click", true, ""],
	['section[name="tempo"] [name="tap"]', "tempo_tap", true, ""],
	['section[name="tempo"] [name="slower-bpm"]', "tempo_slower"],
	['section[name="tempo"] [name="faster-bpm"]', "tempo_faster"],
	['section[name="tempo"] fieldset[name="beats"] legend', "tempo_beats", true, ""],
	['section[name="devices"]', "piano_settings", false, "aria-label"],
	['section[name="input"] > h3', "chain_input", true, ""],
	['section[name="note-fx"] > h3', "chain_note_fx", true, ""],
	['section[name="instrument"] > h3', "chain_instrument", true, ""],
	['section[name="audio-fx"] > h3', "chain_audio_fx", true, ""],
	['piano-keys [name="down"]', "octave_down"],
	['piano-keys [name="up"]', "octave_up"],
	['fieldset[name="quiet"] span', "silent_keys", true, ""],
	['fieldset[name="quiet"] small', "silent_keys_about", true, ""],
	['fieldset[name="transpose"] legend', "transpose", true, ""],
	['[name="lower"]', "transpose_down"],
	['[name="raise"]', "transpose_up"],
	['[name="keep"]', "keep_notes"],
	['menu [name="favourites"]', "nav_favourites"],
	// the settings' section titles are drawn by CSS (piano-app.css), from data-label
	['form[name="settings"] piano-audio', "sound", false, "data-label"],
	['form[name="settings"] piano-midi[mode="in"]', "midi_keyboard", false, "data-label"],
];

export default class PianoApp extends HTMLElement {
	get rootOctave() {
		return Number(this.getAttribute("root-octave")) || 4;
	}
	/* white keys on screen */
	get keys() {
		const fixed = Number(this.getAttribute("octaves"));
		if (fixed) return Math.min(TOTAL_WHITE, fixed * 7);
		const w = this.$vst?.clientWidth || this.clientWidth || window.innerWidth;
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
		this._onLent ??= (e) => {
			this._lent = e.detail?.label || "";
			this._lent ? this.showLent() : this.words();
		};
		document.addEventListener("sound:lend", this._onLent);
		document.addEventListener("notes:play", this._onPlay);
		document.addEventListener("notes:show", this._onShow);
		document.addEventListener("notes:hint", this._onHint);
		document.addEventListener("keydown", this._onKey);
		document.addEventListener("keyup", this._onKey);
		window.addEventListener("pagehide", this._onPageHide);
		this._follow.observe(this.$layout, { subtree: true, attributeFilter: ["quest-hint", "jam-hint"] });
		this._unsubTransport = transport.subscribe(() => this.showTempo());
		// piano-vst builds its keyboard on connect
		queueMicrotask(() => this.fit(true));
	}
	disconnectedCallback() {
		window.removeEventListener("resize", this._onResize);
		document.removeEventListener("lang:change", this._onLang);
		document.removeEventListener("names:change", this._onLang);
		document.removeEventListener("sound:lend", this._onLent);
		document.removeEventListener("notes:play", this._onPlay);
		document.removeEventListener("notes:stop", this._onStop);
		document.removeEventListener("loop:on", this._onLoopOn);
		document.removeEventListener("loop:off", this._onLoopOff);
		clearTimeout(this._loopTimer);
		document.removeEventListener("notes:show", this._onShow);
		document.removeEventListener("notes:hint", this._onHint);
		document.removeEventListener("keydown", this._onKey);
		document.removeEventListener("keyup", this._onKey);
		window.removeEventListener("pagehide", this._onPageHide);
		this._follow.disconnect();
		this._unsubTransport?.();
		this._unsubTransport = null;
		this.stopPulse();
		player.stopPhrase();
		this._timers?.forEach(clearTimeout);
		this.letGo();
	}
	build() {
		// buttons you put inside join the bar, the rest joins the settings
		const own = [...this.children];
		this.innerHTML = `
			<menu>
				<button name="favourites" type="button" title="${ui("nav_favourites")}" aria-label="${ui("nav_favourites")}" aria-expanded="false" hidden>${icon("favourites")}</button>
				<button name="instrument" type="button" aria-expanded="false" aria-controls="piano-devices"><span name="instrument-name"></span>${icon("down")}</button>
				<output name="notes" aria-live="off"></output>
				<button name="keep" type="button" aria-pressed="false" hidden>${icon("star")}</button>
				<button name="loop" type="button" hidden>${icon("stop")}</button>
				<button name="key" type="button" title="${ui("transposed_open")}" hidden></button>
				<button name="tempo" type="button" popovertarget="piano-tempo" aria-expanded="false" shortcut="tempo-open"><span name="pulse" aria-hidden="true"></span><span name="bpm"></span></button>
				<button name="fold" type="button" title="${ui("keys_hide")}" aria-label="${ui("keys_hide")}" shortcut="keys-fold"></button>
				<button name="sound" type="button" title="${ui("piano_settings")}" aria-label="${ui("piano_settings")}" aria-expanded="false" aria-controls="piano-devices" shortcut="settings-open">${icon("settings")}</button>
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
			<section name="devices" id="piano-devices" aria-label="${ui("piano_settings")}" hidden>
			<form name="settings">
				<section name="input" role="group" aria-labelledby="piano-device-input">
					<h3 id="piano-device-input">${ui("chain_input")}</h3>
				</section>
				<section name="note-fx" role="group" aria-labelledby="piano-device-note-fx">
					<h3 id="piano-device-note-fx">${ui("chain_note_fx")}</h3>
					<fieldset name="transpose">
						<legend>${ui("transpose")}</legend>
						<button name="lower" type="button" shortcut="transpose-down" title="${ui("transpose_down")}" aria-label="${ui("transpose_down")}">${icon("minus")}</button>
						<output name="transpose"></output>
						<button name="raise" type="button" shortcut="transpose-up" title="${ui("transpose_up")}" aria-label="${ui("transpose_up")}">${icon("plus")}</button>
						<button name="reset" type="button">C</button>
					</fieldset>
				</section>
				<section name="instrument" role="group" aria-labelledby="piano-device-instrument">
					<h3 id="piano-device-instrument">${ui("chain_instrument")}</h3>
					<fieldset name="quiet"><label><input type="checkbox" name="quiet" aria-describedby="piano-quiet-about" /> <span>${ui("silent_keys")}</span></label><small id="piano-quiet-about">${ui("silent_keys_about")}</small></fieldset>
					<piano-midi mode="out"></piano-midi>
				</section>
				${listDevices("audio-fx").length ? `<section name="audio-fx" role="group" aria-labelledby="piano-device-audio-fx"><h3 id="piano-device-audio-fx">${ui("chain_audio_fx")}</h3>${listDevices("audio-fx").map((d) => `<device-panel device="${d.id}"></device-panel>`).join("")}</section>` : ""}
			</form>
			</section>
			<piano-keys>
				<button name="down" type="button" shortcut="octave-down" title="${ui("octave_down")}" aria-label="${ui("octave_down")}">${icon("left")}</button>
				<button name="up" type="button" shortcut="octave-up" title="${ui("octave_up")}" aria-label="${ui("octave_up")}">${icon("right")}</button>
			</piano-keys>`;
		// on the right, first of the buttons, under the thumb
		this.querySelector("menu > output").after(...own.filter((el) => el.localName === "button"));
		this.$settings = this.querySelector('form[name="settings"]');
		this.$row = this.querySelector('section[name="devices"]');
		this.$settings.addEventListener("submit", (e) => e.preventDefault());

		this.$down = this.querySelector('piano-keys [name="down"]');
		this.$up = this.querySelector('piano-keys [name="up"]');
		this.$transpose = this.querySelector('output[name="transpose"]');
		this.$key = this.querySelector('button[name="key"]');
		// the transposed badge opens the row at its note effect
		this.$key.addEventListener("click", () => {
			this.setAttribute("settings", "note-fx");
			this.removeAttribute("folded");
		});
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
		this.$up.before(this.$vst);
		// wire the chain: MIDI In in Input, Sound in Instrument, any extra children after
		const settle = () => {
			const $in = this.$settings.querySelector('section[name="input"]');
			const $inst = this.$settings.querySelector('section[name="instrument"]');
			const $quiet = $inst?.querySelector('fieldset[name="quiet"]');
			if (this.$vst.$pianoMidi) {
				this.$vst.$pianoMidi.setAttribute("mode", "in");
				this.$vst.$pianoMidi.setAttribute("data-label", ui("midi_keyboard"));
				$in?.append(this.$vst.$pianoMidi);
			}
			if (this.$vst.$pianoAudio) {
				this.$vst.$pianoAudio.setAttribute("data-label", ui("sound"));
				$quiet ? $quiet.before(this.$vst.$pianoAudio) : $inst?.append(this.$vst.$pianoAudio);
			}
			if (this.$extra.length) this.$settings.append(...this.$extra);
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
		// ↻ shows while a loop runs (started on the thing that loops) and stops it
		this.$loop = this.querySelector('[name="loop"]');
		// the bar only stops a loop; starting one is on the thing that loops (a card's ⋯, a page's own Loop)
		// a loop someone else runs (home's scratch loop, on the transport) shows the same stop: loop:on { label } / loop:off
		this.$loop.addEventListener("click", () => document.dispatchEvent(new CustomEvent("notes:stop")));
		this._onLoopOn = (e) => ((this._other = e.detail?.label || ""), this.showLoop());
		this._onLoopOff = () => ((this._other = null), this.showLoop());
		document.addEventListener("loop:on", this._onLoopOn);
		document.addEventListener("loop:off", this._onLoopOff);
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
		this._onStop = () => this.stopLoop();
		document.addEventListener("notes:stop", this._onStop);
		this.$gear = this.querySelector('[name="sound"]');
		this.$gear.addEventListener("click", () => {
			this.toggleAttribute("settings");
			// asking for the settings of folded keys opens them too
			if (this.hasAttribute("settings")) this.removeAttribute("folded");
		});
		// the sound the keys play, named on the bar; tapping it opens the settings at the picker
		this.$instrument = this.querySelector('[name="instrument"]');
		this.$instrument.addEventListener("click", () => {
			this.$gear.click();
			if (this.hasAttribute("settings")) this.showDevice("instrument");
		});
		this._onSoundChange = () => this.showInstrument();
		this.addEventListener("sound:change", this._onSoundChange);
		this.showSettings();
		this.showInstrument();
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
		this.showLoop();
		this.showOctave();
		this.showTempo();
		this.showLent();
		this.showInstrument();
		if (this._sounding) this.showSounding();
	}
	/* a page lends the dock's sound to something (a Sketchpad track): the Instrument says whose it is */
	showLent() {
		const $h = this.querySelector('section[name="instrument"] > h3');
		if ($h && this._lent) $h.textContent = `${ui("chain_instrument")}: ${this._lent}`;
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

mixin(PianoApp, bar, play);
