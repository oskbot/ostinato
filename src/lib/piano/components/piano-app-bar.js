/* <piano-app>'s bar: the tempo and its pulse, transpose and octave, the settings and devices, what sounds now, hints, the door, ☆ and the loop. Methods mixed into PianoApp. */
import { detectChord } from "../../music/notation.js";
import { pretty } from "../../music/chords.js";
import { chordBySlug } from "../../music/library.js";
import { ui, named } from "../../i18n/index.js";
import { GM_PROGRAMS, GM_FAMILIES } from "../synths/gm-names.js";
import { icon } from "../../ui/icons.js";
import { settings } from "../../store/settings.js";
import { transport } from "../../audio/transport.js";
import { player } from "../../audio/player.js";
import { dockStop } from "../../audio/player-state.js";
import { LINGER, MIN_OCTAVE, MAX_OCTAVE, NAMES } from "./piano-app-keys.js";

export const bar = {
	sayTempo(text) {
		if (!this.$tempoStatus) return;
		this.$tempoStatus.textContent = "";
		requestAnimationFrame(() => (this.$tempoStatus.textContent = text));
	},
	showTempo() {
		if (!this.$tempoBtn) return;
		const shownBpm = transport.bpm;
		const on = transport.click;
		this.$tempoBpm.textContent = String(shownBpm);
		this.$tempoBtn.toggleAttribute("clicking", on);
		this.$tempoBtn.removeAttribute("paused");
		const label = ui(on ? "tempo_bar_on" : "tempo_bar_off", { bpm: shownBpm });
		this.$tempoBtn.setAttribute("aria-label", label);
		this.$tempoBtn.title = label;
		this.$clickBtn.setAttribute("aria-pressed", String(on));
		this.$bpmValue.innerHTML = `${transport.bpm} <small>bpm</small>`;
		this.$tempoPop.querySelectorAll('button[name="beats"]').forEach((b) => b.setAttribute("aria-pressed", String(Number(b.value) === transport.beats)));
		if (on && transport.running) this.startPulse();
		else this.stopPulse();
	},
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
	},
	stopPulse() {
		if (this._pulseRaf) cancelAnimationFrame(this._pulseRaf);
		this._pulseRaf = 0;
		this._lastBeat = "";
		this.$tempoBtn?.removeAttribute("beat");
		this.$clickBtn?.removeAttribute("beat");
	},
	get transpose() {
		return Math.max(-11, Math.min(11, Math.round(Number(this.getAttribute("transpose")) || 0)));
	},
	transposeBy(by) {
		const t = Math.max(-11, Math.min(11, this.transpose + by));
		t ? this.setAttribute("transpose", t) : this.removeAttribute("transpose");
	},
	showOctave() {
		// note names as the page names them (C, do); the octave number stays
		const c = named("C");
		if (this.$down) this.$down.disabled = this.rootOctave <= MIN_OCTAVE;
		if (this.$up) this.$up.disabled = this.rootOctave >= MAX_OCTAVE;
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
	},
	/* the settings attribute and the device row go together; closing it with focus inside puts focus on ⚙ */
	showSettings() {
		const open = this.hasAttribute("settings");
		this.$gear.setAttribute("aria-expanded", String(open));
		this.$instrument?.setAttribute("aria-expanded", String(open));
		if (!open && this.$row.contains(document.activeElement)) this.$gear.focus();
		const was = !this.$row.hidden;
		this.$row.hidden = !open;
		if (open && (!was || this._shownDevice !== this.getAttribute("settings"))) this.showDevice(this.getAttribute("settings"));
	},
	/* the row opens on one device, always the same: the one named by settings="…"
	   (input, note-fx, audio-fx), else the Instrument, the thing you hear, in the
	   middle with its neighbours peeking in. Only the row scrolls (scrollIntoView
	   would nudge the page's clipped body sideways too) */
	showDevice(name) {
		this._shownDevice = name;
		const f = this.$settings;
		const $d = f.querySelector(`:scope > section[name="${name}"]`) || f.querySelector(':scope > section[name="instrument"]');
		if (!$d) return;
		const fr = f.getBoundingClientRect();
		const dr = $d.getBoundingClientRect();
		f.scrollTo({ left: f.scrollLeft + dr.left - fr.left - (f.clientWidth - dr.width) / 2, behavior: "instant" });
	},
	/* the sound the keys play, by name ("Piano", "Marimba", "Electric Bass (finger)"; the button shrinks and ellipses it only when the bar can't hold it), as a button that opens the picker */
	showInstrument() {
		const pa = this.querySelector("piano-audio");
		const $n = this.$instrument?.querySelector('[name="instrument-name"]');
		if (!pa || !$n) return;
		const id = pa.selectedSoundId || "";
		const p = pa.soundInfo?.(id);
		const name = p?.label || id;
		const full = name.replace(/\s*\(.*\)$/, ""); // "Electric Bass (finger)" reads "Electric Bass"; the label keeps the whole
		// too long for the bar: its family's word ("Acoustic Grand Piano" reads "Piano"), else a picture, never "Aco…"
		const gm = GM_PROGRAMS.find((g) => g.id === id);
		const family = gm && GM_FAMILIES.find((g) => g.id === gm.family)?.name;
		const word = (family || full).split(/\s+/).at(-1);
		this._names = [full, word.charAt(0).toUpperCase() + word.slice(1)];
		this.fitInstrument();
		if (!this._fitObserver && typeof ResizeObserver !== "undefined") {
			let w = 0;
			this._fitObserver = new ResizeObserver(([e]) => Math.round(e.contentRect.width) !== w && ((w = Math.round(e.contentRect.width)), this.fitInstrument()));
			this._fitObserver.observe(this.$instrument.parentElement);
		}
		const label = ui("bar_sound", { name });
		this.$instrument.setAttribute("aria-label", label);
		this.$instrument.title = label;
	},
	/* the longest name that fits whole: the full one, the family's word, or the piano picture alone */
	fitInstrument() {
		const $n = this.$instrument?.querySelector('[name="instrument-name"]');
		if (!$n || !this._names) return;
		for (const name of this._names) {
			$n.textContent = name;
			$n.removeAttribute("icon");
			if ($n.scrollWidth <= $n.clientWidth + 1) return;
		}
		$n.setAttribute("icon", "");
		$n.innerHTML = icon("piano");
	},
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
	},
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
	},
	/* the door to your favourites (favourites="<popover id>"): there when asked for */
	showDoor() {
		const id = this.getAttribute("favourites");
		this.$door.hidden = !id;
		id ? this.$door.setAttribute("popovertarget", id) : this.$door.removeAttribute("popovertarget");
	},
	/* ☆ shows when asked for (keep) and there's something to keep; kept says it is already */
	showKeep() {
		if (!this.$keep) return;
		this.$keep.hidden = !this.hasAttribute("keep") || !this.hasAttribute("held");
		this.$keep.setAttribute("aria-pressed", String(this.hasAttribute("kept")));
	},

	/* a demo: played on the keys so you see and hear it; quests ignore notes marked demo */
	/** play the last sound again and again, locked to the shared transport */
	startLoop() {
		if (!this._last) return;
		this.setAttribute("looping", "");
		this.showLoop();
		this.playNotes({ ...this._last, loop: true, again: true });
	},
	stopLoop() {
		clearTimeout(this._loopTimer);
		player.stopPhrase();
		if (!this.hasAttribute("looping")) return;
		this.removeAttribute("looping");
		this.showLoop();
	},
	/* ↻ shows only while a loop runs, as its stop: "Stop loop: C major" when the page named it */
	showLoop() {
		if (!this.$loop) return;
		const name = dockStop(this._loops);
		this.$loop.hidden = name == null;
		const s = name ? ui("loop_stop_name", { name }) : ui("loop_stop");
		this.$loop.setAttribute("aria-label", s);
		this.$loop.title = s;
	},
};
