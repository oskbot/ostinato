/*
  <beat-tap notes="60 60 60 60" rest="3" bpm="80" move after="That silence is a rest."></beat-tap>

  A tune to copy, one bar long: a note on each beat but the rests. Mixed into <beat-tap> (beat-tap.js)
  when it has notes. One thing at a time, shown by a picture as well as words:
    watch  ▶ the tune plays, a bar counted in, each beat lit as it sounds (on the keys too)
    turn   ☝ a bar counted in, then you tap it: any key, or the pad (it plays the tune's note).
           The hand and an outline sit on the beat to tap now, and on the key; a rest shows an
           open hand, nothing lit.
    heard  👂 your taps played back as they came, each beat marked: tapped (✓), a rest kept
           silent (✓), a rest you filled, a note you missed. A wrong beat shakes and ▶ shows it again.
  ▶ Watch stays one tap away the whole time. Your delay (speakers, Bluetooth) is taken out before
  anything is judged (tuneJudge in jam-judge.js), so a late sound is never a mistake.

  Attributes:
    notes   the tune's pitch on each beat (MIDI), one per beat; one number is the same note on every beat
    rest    the beats left silent, 1-based ("3"; "2 4")
    bpm     the tempo it sets (unless the bar's tempo was changed here)
    move    tap a beat to make it the rest: the tune is played again with the gap there
    after   words shown once it has been played right (the name of what you just did); with move,
            only once the rest is somewhere new and played there
    keep    a concept ("rest"): played right, the tune is kept as your own project (store/mine.js),
            "Saved" said only once it is stored, "Not saved" with Try again when it couldn't be
    bare    no help: nothing lit on the keys, no hand (the day after: you know where it goes)
  Events: jam:end { passed, plan, states, offset } after each turn (a page's step is done on passed);
          tune:change { notes, rest } when move puts the rest somewhere else;
          tune:kept { concept, id } once keep has stored your version.
  Reflects: phase (watch, turn, heard), playing.
*/
import { transport } from "../audio/transport.js";
import { player } from "../audio/player.js";
import { tuneJudge } from "./jam-judge.js";
import { icon } from "./icons.js";
import { ui } from "../i18n/index.js";
import { resolve } from "$app/paths";
import { keep } from "../store/mine.js";
import { tuneBar } from "../music/rhythm.js";

export const TUNE_STYLE = `
beat-tap[phase] { gap: var(--space-2); }
beat-tap beat-say { gap: var(--space-2); }
beat-tap beat-say > b { flex: none; display: grid; place-items: center; width: 2.4rem; height: 2.4rem; border-radius: 50%; background: var(--color-bg, #f4f4f4); font-size: 1.2rem; }
beat-tap[phase="turn"] beat-say > b { background: var(--color-hint, gold); }
beat-tap tune-beats { display: grid; grid-template-columns: repeat(var(--beats, 4), minmax(0, 1fr)); gap: var(--space-2); }
beat-tap tune-beats > * { position: relative; display: grid; place-items: center; min-height: 3.2rem; padding: 0; border-radius: 0.6rem; border: 2px solid var(--color-text-info, gray); background: var(--color-bg, #f4f4f4); color: var(--color-text, #222); font: inherit; }
beat-tap tune-beats > * > i { width: 1.4rem; height: 1.4rem; border-radius: 50%; background: currentColor; }
beat-tap tune-beats > [rest] { border-style: dashed; background: transparent; color: var(--color-text-info, gray); }
beat-tap tune-beats > [rest] > i { background: none; width: auto; height: auto; font-style: normal; font-size: 1.3rem; }
beat-tap tune-beats > * > small { position: absolute; top: 0.15rem; left: 0.35rem; font-size: 0.7rem; color: var(--color-text-info, gray); }
beat-tap tune-beats > [now] { border: 4px solid var(--color-hint-deep, orange); background: var(--color-hint, gold); }
beat-tap tune-beats > [rest][now] { background: transparent; }
beat-tap tune-beats > * > [name="hand"] { position: absolute; bottom: -0.55rem; right: -0.2rem; font-size: 1.4rem; line-height: 1; filter: drop-shadow(0 0 2px var(--color-bg, #fff)); }
beat-tap tune-beats > [state] > [name="mark"] { position: absolute; top: 0.1rem; right: 0.25rem; font-size: 1rem; }
beat-tap tune-beats > [state="ok"], beat-tap tune-beats > [state="hush"] { border-color: var(--color-done, green); }
beat-tap tune-beats > [state="ok"] > [name="mark"], beat-tap tune-beats > [state="hush"] > [name="mark"] { color: var(--color-done, green); }
beat-tap tune-beats > [state="filled"], beat-tap tune-beats > [state="missed"] { border: 4px solid var(--color-error, #c0392b); }
beat-tap tune-beats > [state="missed"] > i { background: none; box-shadow: inset 0 0 0 3px currentColor; }
beat-tap tune-beats > [wrong] { animation: tune-shake 0.5s 2; }
@keyframes tune-shake { 25% { translate: -4px 0; } 75% { translate: 4px 0; } }
@media (prefers-reduced-motion: reduce) { beat-tap tune-beats > [wrong] { animation: none; } }
beat-tap button[name="beat"] { cursor: pointer; touch-action: manipulation; }
beat-tap button[name="go"] { flex: 3 1 0; white-space: nowrap; padding: 0 var(--space-2); display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); }
beat-tap button[name="watch"] { flex: none; padding: 0; width: 2.75rem; display: grid; place-items: center; }
beat-tap[phase] button[name="pad"] { flex: 2 1 0; min-height: 2.75rem; padding: 0 var(--space-2); }
beat-tap beat-note:empty { display: none; }
/* before anything plays the Watch button says it all: no line under the beats, so it all fits above the keys at 320x568 */
beat-tap[phase="watch"]:not([playing]) beat-say { display: none; }
beat-tap beat-saved { display: flex; align-items: center; gap: var(--space-2); min-height: 2.75rem; font-weight: 600; }
beat-tap beat-saved:empty { display: none; }
beat-tap beat-saved[state="saved"] { color: var(--color-done, green); }
beat-tap beat-saved a { margin-left: auto; min-height: 2.75rem; display: inline-flex; align-items: center; }
beat-tap beat-saved button { min-height: 2.75rem; padding: 0 var(--space-3); font: inherit; }
`;

const PHASE = { watch: "eye", turn: "point", heard: "ear" };

export const tune = {
	get tuneMode() {
		return this.hasAttribute("notes");
	},
	get tuneNotes() {
		const n = (this.getAttribute("notes") || "").split(/[\s,]+/).map(Number).filter((m) => m > 0 && m < 128);
		return n.length === 1 ? Array(this.beats).fill(n[0]) : n.length ? n : [60, 60, 60, 60];
	},
	get rests() {
		return (this.getAttribute("rest") || "").split(/\s+/).map(Number).filter((b) => b >= 1 && b <= this.tuneNotes.length).map((b) => b - 1);
	},
	get plan() {
		const r = this.rests;
		return this.tuneNotes.map((_, i) => !r.includes(i));
	},
	tuneRender() {
		const n = this.tuneNotes.length;
		this.style.setProperty("--beats", n);
		const move = this.hasAttribute("move");
		this.innerHTML = `<beat-foot><button type="button" name="go"></button><button type="button" name="watch" aria-label="${ui("tune_watch_again")}" title="${ui("tune_watch_again")}">${icon("eye")}</button><button type="button" name="pad">${ui("tap_pad")}</button></beat-foot>
<tune-beats role="group" aria-label="${ui("tune_beats")}">${Array.from({ length: n }, (_, i) => (move ? `<button type="button" name="beat" data-i="${i}"></button>` : `<tune-beat role="img" data-i="${i}"></tune-beat>`)).join("")}</tune-beats>
<beat-say aria-live="polite"><b aria-hidden="true"></b><span></span></beat-say>
<beat-note aria-live="polite"></beat-note>`;
		this.$say = this.querySelector("beat-say > span");
		this.$phase = this.querySelector("beat-say > b");
		this.$cells = [...this.querySelectorAll("tune-beats > *")];
		this.$go = this.querySelector('[name="go"]');
		this.$watch = this.querySelector('[name="watch"]');
		this.$pad = this.querySelector('[name="pad"]');
		this.$note = this.querySelector("beat-note");
		this.$go.addEventListener("click", () => this.tuneGo());
		this.$watch.addEventListener("click", () => this.tunePlay("demo"));
		this.$pad.addEventListener("pointerdown", (e) => (e.preventDefault(), this.tunePad(performance.now())));
		this.$pad.addEventListener("click", (e) => e.detail === 0 && this.tunePad(performance.now()));
		this.querySelector("tune-beats").addEventListener("click", (e) => {
			const b = e.target.closest('button[name="beat"]');
			if (b) this.tuneMove(Number(b.dataset.i));
		});
		this.tuneCells();
		this.tunePhase("watch");
	},
	/* the beats as they are: a note (a dot) or a rest (an open hand, a dashed box) */
	tuneCells() {
		const plan = this.plan;
		this.$cells.forEach((c, i) => {
			c.removeAttribute("state");
			c.removeAttribute("wrong");
			c.removeAttribute("now");
			c.toggleAttribute("rest", !plan[i]);
			c.innerHTML = `<small aria-hidden="true">${i + 1}</small>${plan[i] ? "<i></i>" : `<i aria-hidden="true">${icon("hush")}</i>`}<span name="mark" aria-hidden="true"></span>`;
			this.tuneLabel(c, i);
		});
	},
	tuneLabel(c, i) {
		const what = ui(this.plan[i] ? "tune_beat_note" : "tune_beat_rest", { n: i + 1 });
		const state = c.getAttribute("state");
		c.setAttribute("aria-label", state ? `${what}: ${ui(`tune_state_${state}`)}` : what);
		if (c.tagName === "BUTTON") c.setAttribute("aria-pressed", String(!this.plan[i]));
	},
	/* one action at a time: what the big button does now, said with a picture and a word */
	tunePhase(phase, words) {
		this.setAttribute("phase", phase);
		this.$phase.innerHTML = icon(PHASE[phase]);
		this.tuneGoLabel();
		this.$say.innerText = words || ui(`tune_say_${phase}`);
	},
	/* the big button: Watch, Your turn or Again; Stop while something plays */
	tuneGoLabel() {
		const phase = this.getAttribute("phase");
		if (this.playing) {
			this.$go.innerHTML = `${icon("stop")} ${ui("tune_go_stop")}`;
			this.$watch.hidden = true;
			return;
		}
		const go = phase === "watch" ? ["play", "tune_go_watch"] : phase === "turn" ? ["point", "tune_go_turn"] : this._passed ? ["repeat", "tune_go_again"] : ["play", "tune_go_watch"];
		this.$go.innerHTML = `${icon(go[0])} ${ui(go[1])}`;
		this.$go.dataset.go = go[1];
		this.$watch.hidden = phase === "watch" || go[1] === "tune_go_watch";
	},
	tuneGo() {
		if (this.playing) return this.tuneStop(true), this.tunePhase(this.getAttribute("phase"));
		this.$go.dataset.go === "tune_go_turn" || this.$go.dataset.go === "tune_go_again" ? this.tunePlay("turn") : this.tunePlay("demo");
	},
	/* move: the rest goes to the beat you tapped, and you hear it so */
	tuneMove(i) {
		if (this.playing) this.tuneStop(true);
		if (this.rests.length === 1 && this.rests[0] === i) return this.tunePlay("demo");
		this._moved = true;
		this.setAttribute("rest", String(i + 1));
		this.tuneCells();
		this.dispatchEvent(new CustomEvent("tune:change", { bubbles: true, detail: { notes: this.tuneNotes, rest: [i + 1] } }));
		// bare: no demo of it; your turn at once (▶ Watch still plays it, if you want to hear it)
		this.hasAttribute("bare") ? this.tunePhase("turn") : this.tunePlay("demo");
	},
	/* the bar: a click on each beat, and the tune (demo), your taps (back) or nothing (your turn) */
	tuneProject(kind) {
		const bar = tuneBar({ notes: this.tuneNotes, rests: kind === "demo" ? this.rests : this.tuneNotes.map((_, i) => i) });
		if (kind === "back") bar.tracks[1].clips[0].notes = this._taps.map((t) => ({ step: Math.max(0, (t.pos - this._offset) * 4), len: 3, midi: t.midi, vel: 100 }));
		return bar;
	},
	tunePlay(kind) {
		this.tuneStop(true);
		this.$cells.forEach((c) => c.removeAttribute("now"));
		if (kind !== "back") {
			if (kind === "turn") this.tuneCells();
			this.$note.innerText = "";
		}
		if (kind === "turn") this._taps = [];
		this._kind = kind;
		this.playing = true;
		this.toggleAttribute("playing", true);
		this._pushing = true;
		if (this._defaultBpm && !this._userTempo) transport.setBpm(this._defaultBpm);
		this.bpm = transport.bpm;
		transport.setBeats(this.tuneNotes.length);
		transport.setStepsPerBeat(4);
		transport.setSwing(0.5);
		this._pushing = false;
		this.cues = [];
		if (kind === "demo") this.tunePhase("watch", ui("tune_say_watching"));
		if (kind === "turn") this.tunePhase("turn", ui("tune_say_listen"));
		this.tuneGoLabel();
		this.reveal();
		const count = kind !== "back";
		this._unStep = player.play(this.tuneProject(kind), {
			owner: "tap",
			countIn: count ? this.tuneNotes.length : 0,
			countInClick: false,
			lead: 0.1,
			quiet: true,
			fade: false,
			onCount: (beat, t) => this.cue(t, () => kind === "turn" && (this.$say.innerText = ui("tap_count", { n: beat + 1 }))),
			onNote: (note, track, t, dur) => {
				if (track.drums) return;
				const i = Math.round(note.step / 4);
				this.cue(t, () => this.tuneLight(i, note.midi));
				this.cue(t + Math.min(dur, (60 / this.bpm) * 0.8), () => this.tuneLight(-1));
			},
		});
		const frame = () => {
			if (!this.playing) return;
			this.tuneFrame();
			this.raf = requestAnimationFrame(frame);
		};
		this.raf = requestAnimationFrame(frame);
	},
	/* a beat lit as it sounds, and its key */
	tuneLight(i, midi) {
		this.$cells.forEach((c, k) => c.toggleAttribute("now", k === i));
		if (!this.hasAttribute("bare")) document.dispatchEvent(new CustomEvent("notes:hint", { detail: { kind: "tune", midi: i >= 0 && midi ? [midi] : [], state: "sound" } }));
	},
	tuneFrame() {
		const now = performance.now();
		const heard = transport.audibleAt(now);
		while (this.cues.length && this.cues[0].t <= heard) this.cues.shift().fn();
		const pos = this.beatAt(now);
		const n = this.tuneNotes.length;
		if (this._kind === "turn") {
			// the beat to tap now: from half a beat before it; on the last count, beat 1
			const i = pos < -0.5 ? -1 : Math.round(pos);
			if (i !== this._now) {
				this._now = i;
				const on = i >= 0 && i < n;
				if (on && i === 0) this.$say.innerText = ui(this.hasAttribute("bare") ? "tune_say_turn_bare" : "tune_say_turn");
				this.$cells.forEach((c, k) => {
					c.toggleAttribute("now", k === i);
					c.querySelector('[name="hand"]')?.remove();
					if (k === i && this.plan[k] && !this.hasAttribute("bare")) c.insertAdjacentHTML("beforeend", `<span name="hand" aria-hidden="true">${icon("point")}</span>`);
				});
				if (!this.hasAttribute("bare")) document.dispatchEvent(new CustomEvent("notes:hint", { detail: { kind: "tune", midi: on && this.plan[i] ? [this.tuneNotes[i]] : [], state: "now" } }));
			}
			// the last beat's window is over (a late tap still counts): what was heard
			if (pos > n - 0.5 + 0.35) this.tuneHeard();
		} else if (pos > n - 0.2 && !this.cues.length) this.tuneStop(true), this.tuneDone();
	},
	/* a tap: any key (its own note) or the pad (the tune's note on that beat) */
	tuneHit(at, midi) {
		if (!this.playing || this._kind !== "turn") return;
		this._taps.push({ pos: this.beatAt(at), midi: midi || this.tuneNotes[0] });
	},
	tunePad(at) {
		const pos = this.playing ? this.beatAt(at) : 0;
		const i = Math.max(0, Math.min(this.tuneNotes.length - 1, Math.round(pos)));
		const midi = this.tuneNotes[i];
		player.hit("tap", { note: [0, midi], level: 0.8, dur: 0.4 });
		this.$pad.setAttribute("struck", "");
		clearTimeout(this._struck);
		this._struck = setTimeout(() => this.$pad?.removeAttribute("struck"), 120);
		this.tuneHit(at, midi);
	},
	/* your turn is over: each beat marked, your taps played back as they came */
	tuneHeard() {
		const r = tuneJudge(
			this.plan,
			this._taps.map((t) => t.pos),
		);
		// move: played right, but the rest hasn't moved yet: that's the next thing to do
		const unmoved = r.passed && this.hasAttribute("move") && !this._moved;
		if (unmoved) r.passed = false;
		this._offset = r.offset;
		this._passed = r.passed;
		this._now = null;
		this.tuneStop(true);
		this.$cells.forEach((c, i) => {
			c.removeAttribute("now");
			c.querySelector('[name="hand"]')?.remove();
			c.setAttribute("state", r.beats[i].state);
			c.toggleAttribute("wrong", i === r.wrong);
			c.querySelector('[name="mark"]').innerHTML = r.beats[i].state === "ok" || r.beats[i].state === "hush" ? icon("check") : "";
			this.tuneLabel(c, i);
		});
		const none = !this._taps.some((t) => t.pos > -0.5);
		const w = r.wrong >= 0 ? r.beats[r.wrong] : null;
		const words = unmoved ? ui("tune_say_move") : r.passed ? ui("tune_say_passed") : none ? ui("tune_say_none") : ui(w.state === "filled" ? "tune_say_filled" : "tune_say_missed", { n: r.wrong + 1 });
		if (none) this.tunePhase("turn", words);
		else this.tunePhase("heard", words);
		if (r.passed && this.getAttribute("after")) this.$note.innerText = this.getAttribute("after");
		if (r.passed && this.getAttribute("keep")) this.tuneKeep();
		this.dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: { passed: r.passed, plan: this.plan, states: r.beats.map((b) => b.state), offset: Math.round(r.offset * (60000 / this.bpm)), notes: this.tuneNotes, rest: this.rests.map((i) => i + 1) } }));
		if (!none) this.tunePlay("back");
	},
	/* your version, kept as a project: "Saved" only once it is */
	async tuneKeep() {
		const n = this.tuneNotes.length;
		const notes = this.plan.flatMap((on, i) => (on ? [{ midi: this.tuneNotes[i], step: i * 4, len: 3 }] : []));
		let $s = this.querySelector("beat-saved");
		if (!$s) this.append(($s = document.createElement("beat-saved")));
		$s.setAttribute("role", "status");
		$s.removeAttribute("state");
		$s.textContent = "";
		try {
			this.kept = await keep(this.getAttribute("keep"), { title: ui(`tune_mine_${this.getAttribute("keep")}`), bpm: this.bpm, beats: n, notes });
			$s.setAttribute("state", "saved");
			// and where it lives on: its page in the library, which opens it in the studio
			$s.innerHTML = `${icon("check")} ${ui("tune_saved")} <a href="${resolve(`/library/rhythm/${this.getAttribute("keep")}`)}">${ui("tune_find_it")} ›</a>`;
			this.dispatchEvent(new CustomEvent("tune:kept", { bubbles: true, detail: { concept: this.getAttribute("keep"), id: this.kept } }));
		} catch (e) {
			$s.setAttribute("state", "failed");
			$s.innerHTML = `<span>${ui("tune_not_saved")}</span> <button type="button" name="retry">${ui("tune_try_again")}</button>`;
			$s.querySelector("button").addEventListener("click", () => this.tuneKeep());
		}
	},
	/* a demo or a playback has played through */
	tuneDone() {
		this.$cells.forEach((c) => c.removeAttribute("now"));
		this._kind === "demo" ? this.tunePhase("turn") : this.tuneGoLabel();
	},
	tuneStop(quiet) {
		if (!this.playing) return;
		this.playing = false;
		this._unStep?.();
		this._unStep = null;
		cancelAnimationFrame(this.raf);
		this.toggleAttribute("playing", false);
		this._now = null;
		this.$cells?.forEach((c) => (c.removeAttribute("now"), c.querySelector('[name="hand"]')?.remove()));
		document.dispatchEvent(new CustomEvent("notes:hint", { detail: { kind: "tune", midi: [] } }));
		if (!quiet) this.tunePhase(this.getAttribute("phase") || "watch");
	},
};
