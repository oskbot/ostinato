/*
	<beat-tap bpm="80" bars="4" on="1 2 3 4" rows="36:X.......X......." you="38"></beat-tap>

	Keep time: a pulse plays (a click, or drums), shown as a drum machine's step grid
	(<step-grid readonly>), and you tap along on any key of the keyboard or on the pad.
	Under the grid, one lane per bar: each tap drawn where it was heard, its beat's line
	right under that beat's first step (early left of it, late right). When the bars are over it says
	whether you stayed with the pulse, rushed (earlier and earlier) or dragged
	(later and later). A constant delay (speakers, keys) is never called late.

	Attributes:
	  bpm    the tempo it sets on Play, unless the bar's tempo was changed here; one tempo, the bar's
	  beats  beats in a bar (4)
	  bars   how many bars you play (4), after a bar counted in
	  on     the beats you tap, 1-based (default every beat): "1" for the ones, "2 4" for a backbeat
	  rows   drums instead of the click: a pattern id from patterns.js ("rock") or rows as
	         <step-grid> takes them ("36:X.......X......."); left out, a woodblock click, high on one
	  you    a GM drum key the pad sounds (38: a snare); left out, the pad is silent
	Events: jam:end { bars, full, passed, verdict, dropped } when it stops: passed when at least
	three of every four beats you were to tap got a tap; dropped counts the taps that didn't count,
	by why: early (in the count-in), late (after the last bar), off (not on a beat of yours), twice
	(a second tap on one beat). The last reason is said on screen as it happens.
	State: playing, done (a run finished; its strips stay until the next Play).
*/
import { transport } from "../audio/transport.js";
import { engine } from "../band/sounds.js";
import { DRUMS, hitsAt, parseRows } from "../music/patterns.js";
import { tempoJudge } from "./jam-judge.js";
import { ui } from "../i18n/index.js";

const STYLE = `
beat-tap { display: grid; gap: var(--space-2); scroll-margin-top: 0.5rem; }
/* what it says on top, the grid, why a tap didn't count, then Play and the pad side by side: it all fits above the keys on a 320x640 phone */
beat-tap beat-foot { display: flex; gap: var(--space-2); }
beat-tap button { min-height: 2.75rem; min-width: 2.75rem; padding: 0 var(--space-4); font: inherit; font-weight: 600; touch-action: manipulation; }
beat-tap button[name="play"] { flex: none; min-width: 6.6rem; }
beat-tap beat-say { min-height: 2.6em; font-size: 0.95rem; display: flex; align-items: center; line-height: 1.3; }
/* the kit, as a drum machine: one row of 16 steps per sound; the lanes below line up with its beats */
beat-tap beat-grid { display: grid; gap: 1px; container-type: inline-size; }
beat-tap step-grid step-cells { grid-template-columns: repeat(16, minmax(0, 1fr)); gap: var(--space-1); }
beat-tap step-grid step-row { padding: 0; }
beat-tap step-grid button[name="step"] { height: 1.25rem; min-height: 0; min-width: 0; padding: 0; border-radius: 0.2rem; }
beat-tap step-grid button[name="step"][disabled] { opacity: 1; cursor: default; }
beat-tap beat-ruler, beat-tap beat-lane { display: grid; grid-template-columns: 3.4rem 1fr; gap: var(--space-1); align-items: center; }
beat-tap beat-ruler > span { display: grid; grid-template-columns: repeat(var(--beats, 4), 1fr); font-size: 0.7rem; line-height: 1.2; color: var(--color-text-info, gray); font-variant-numeric: tabular-nums; }
beat-tap beat-ruler > span > i { font-style: normal; }
beat-tap beat-ruler > span > i[target] { color: var(--color-text, #222); font-weight: 700; }
beat-tap beat-lane { padding: 0; border-top: 1px solid #0001; }
beat-tap beat-lane > b { font-size: 0.75rem; font-weight: 600; line-height: 1.1; color: var(--color-link, blue); }
beat-tap beat-lane > span { position: relative; height: 1.15rem; border-radius: 0.2rem; background: var(--color-bg, #f4f4f4); box-shadow: inset 0 0 0 1px #0001; }
beat-tap beat-lane[now] > span { background: color-mix(in srgb, var(--color-hint, gold) 35%, var(--color-bg, #f4f4f4)); }
/* beat k's line at k * (lane + one gap) / beats: exactly the left edge of its first step above */
beat-tap beat-line { position: absolute; top: 0; bottom: 0; width: 2px; left: calc(var(--at) * (100% + var(--space-1)) / var(--beats, 4)); background: var(--color-text, #222); opacity: 0.18; }
beat-tap beat-line[target] { opacity: 0.55; }
beat-tap beat-mark { position: absolute; z-index: 1; top: 18%; bottom: 18%; width: 5px; translate: -2px 0; left: calc(var(--at) * (100% + var(--space-1)) / var(--beats, 4)); border-radius: 2px; background: var(--color-link, blue); pointer-events: none; }
beat-tap beat-mark[stray] { background: var(--color-text-info, gray); top: 35%; bottom: 35%; }
beat-tap beat-note { min-height: 2.6em; font-size: 0.85rem; line-height: 1.3; color: var(--color-text-info, gray); }
@container (min-width: 36rem) { beat-tap beat-ruler, beat-tap beat-lane { grid-template-columns: 5rem 1fr; } }
beat-tap button[name="pad"] { flex: 1 1 0; min-height: 3.25rem; font-size: 1.1rem; border-radius: 0.6rem; }
beat-tap button[name="pad"][struck] { background: var(--color-hint, gold); }
`;

export default class BeatTap extends HTMLElement {
	get beats() {
		return Math.max(2, Number(this.getAttribute("beats")) || 4);
	}
	get bars() {
		return Math.max(1, Number(this.getAttribute("bars")) || 4);
	}
	/* the beats you tap, 0-based */
	get targets() {
		const on = (this.getAttribute("on") || "").split(/\s+/).map(Number).filter((b) => b >= 1 && b <= this.beats);
		return on.length ? on.map((b) => b - 1) : [...Array(this.beats).keys()];
	}
	get rows() {
		const r = this.getAttribute("rows");
		if (!r) return null;
		const known = DRUMS.find((d) => d.id === r);
		return known ? known.rows : parseRows(r);
	}
	/* what the grid shows: the drums, or the click as one row (high on one) */
	get shown() {
		return this.rows || { 76: "X..." + "x...".repeat(this.beats - 1) };
	}
	connectedCallback() {
		if (!document.getElementById("beat-tap-style")) {
			const s = document.createElement("style");
			s.id = "beat-tap-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this._defaultBpm = Number(this.getAttribute("bpm")) || 0;
		this._userTempo = false;
		this.bpm = transport.bpm;
		this.playing = false;
		this._unTempo = transport.subscribe((s) => {
			if (this.playing && !this._pushing && s.running && s.owner !== "tap") (this.stop(), (this.$note.innerText = ui("tap_taken")));
			if (s.bpm !== this.bpm) {
				if (!this._pushing && !this.playing) this._userTempo = true;
				this.bpm = s.bpm;
			}
		});
		this._onNote = (e) => {
			if (!e.detail?.demo) this.hit(performance.now());
		};
		document.addEventListener("noteon", this._onNote, true);
		this.render();
	}
	disconnectedCallback() {
		this.stop(true);
		this._unTempo?.();
		document.removeEventListener("noteon", this._onNote, true);
	}
	render() {
		const you = this.getAttribute("you");
		const pad = you ? (ui(`drum_${you}`) === `drum_${you}` ? you : ui(`drum_${you}`)) : ui("tap_pad");
		const t = this.targets;
		this.style.setProperty("--beats", this.beats);
		this.innerHTML = `<beat-say aria-live="polite">${ui("tap_ready")}</beat-say>
<beat-grid><beat-ruler aria-hidden="true"><b></b><span>${Array.from({ length: this.beats }, (_, i) => `<i${t.includes(i) ? " target" : ""}>${i + 1}</i>`).join("")}</span></beat-ruler>
<step-grid readonly></step-grid>
${Array.from({ length: this.bars }, (_, b) => `<beat-lane role="img" aria-label="${ui("tap_bar", { n: b + 1, taps: 0 })}"><b aria-hidden="true">${ui("tap_you", { n: b + 1 })}</b><span>${Array.from({ length: this.beats }, (_, i) => `<beat-line style="--at: ${i}"${t.includes(i) ? " target" : ""}></beat-line>`).join("")}</span></beat-lane>`).join("")}</beat-grid>
<beat-foot><button name="play">${ui("tap_play")}</button><button name="pad">${pad}</button></beat-foot>
<beat-note aria-live="polite"></beat-note>`;
		this.$say = this.querySelector("beat-say");
		this.$play = this.querySelector('[name="play"]');
		this.$pad = this.querySelector('[name="pad"]');
		this.$bars = [...this.querySelectorAll("beat-lane")];
		this.$lanes = this.$bars.map((l) => l.querySelector("span"));
		this.$grid = this.querySelector("step-grid");
		this.$grid.rows = this.shown;
		this.$note = this.querySelector("beat-note");
		this.$play.addEventListener("click", () => (this.playing ? this.stop() : this.start()));
		// a finger: as it lands, not on lift; a keyboard: its click
		this.$pad.addEventListener("pointerdown", (e) => (e.preventDefault(), this.pad(performance.now())));
		this.$pad.addEventListener("click", (e) => e.detail === 0 && this.pad(performance.now()));
	}
	audio() {
		const pa = document.querySelector("piano-audio");
		const ctx = pa?.audioContext || (this.ownCtx ||= new (window.AudioContext || window.webkitAudioContext)({ latencyHint: "interactive" }));
		if (ctx !== this.ctx) {
			this.ctx = ctx;
			const out = ctx.createGain();
			if (pa?.mainGainNode) out.connect(pa.mainGainNode);
			else {
				const master = ctx.createGain();
				master.gain.value = 0.3;
				out.connect(master).connect(ctx.destination);
			}
			this.sound = engine(ctx, out);
		}
		ctx.resume();
		return ctx;
	}
	pad(now) {
		const you = Number(this.getAttribute("you"));
		if (you) {
			this.audio();
			this.sound.drum(you, this.ctx.currentTime, 0.9);
		}
		this.$pad.setAttribute("struck", "");
		clearTimeout(this._struck);
		this._struck = setTimeout(() => this.$pad?.removeAttribute("struck"), 120);
		this.hit(now);
	}
	start() {
		this.audio();
		this.clear();
		this.taps = [];
		this.dropped = {};
		this._held = 0;
		this.playing = true;
		this.toggleAttribute("playing", true);
		this.removeAttribute("done");
		this.$play.innerText = ui("tap_stop");
		this.reveal();
		this._pushing = true;
		if (this._defaultBpm && !this._userTempo) transport.setBpm(this._defaultBpm);
		this.bpm = transport.bpm;
		transport.setBeats(this.beats);
		transport.setStepsPerBeat(4);
		transport.setSwing(0.5);
		this._pushing = false;
		const rows = this.rows;
		const S = this.beats * 4;
		this._unStep = transport.onStep((n, t) => {
			if (n < 0) {
				// count-in: a bar of clicks, its beats counted out
				if ((n + S) % 4) return;
				const beat = (n + S) / 4;
				this.sound.drum(beat ? 77 : 76, t, beat ? 0.55 : 0.85);
				this.cue(t, () => performance.now() > this._held && (this.$say.innerText = ui("tap_count", { n: beat + 1 })));
				return;
			}
			if (n >= this.bars * S) return;
			const inBar = n % S;
			if (rows) for (const h of hitsAt(rows, inBar)) this.sound.drum(h.key, t, h.level);
			else if (inBar % 4 === 0) this.sound.drum(inBar ? 77 : 76, t, inBar ? 0.55 : 0.85);
			if (n === 0) this.cue(t, () => (this.$say.innerText = ui("tap_go")));
		});
		this.cues = [];
		transport.start({ owner: "tap", countIn: this.beats, lead: 0.1, countInClick: false });
		const frame = () => {
			if (!this.playing) return;
			this.frame();
			this.raf = requestAnimationFrame(frame);
		};
		this.raf = requestAnimationFrame(frame);
	}
	/* the bars and the pad in sight, above the keys, the play button kept on screen */
	reveal() {
		const dock = document.querySelector("piano-app:not([folded])");
		const limit = dock ? dock.getBoundingClientRect().top : innerHeight;
		if (this.querySelector("beat-foot").getBoundingClientRect().bottom + 8 > limit)
			this.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
	}
	cue(t, fn) {
		this.cues.push({ t, fn });
	}
	/* where the pulse is, in beats from the first downbeat, as heard at perf time `at` */
	beatAt(at) {
		return (transport.audibleAt(at) - transport.t0) / (60 / this.bpm);
	}
	frame() {
		const now = performance.now();
		const heard = transport.audibleAt(now);
		while (this.cues.length && this.cues[0].t <= heard) this.cues.shift().fn();
		const pos = this.beatAt(now);
		const beat = Math.round(pos);
		const bar = Math.floor(beat / this.beats);
		const S = this.beats * 4;
		const step = Math.floor(pos * 4);
		this.$grid.setAttribute("step", step >= 0 && step < this.bars * S ? step % S : -1);
		const lane = Math.floor(Math.max(0, pos) / this.beats);
		this.$bars.forEach((l, i) => l.toggleAttribute("now", pos >= 0 && i === lane));
		// the last beat's window is over: done
		if (pos > this.bars * this.beats - 0.5) this.stop();
	}
	/* a tap, heard at perf time `at`: drawn in its bar, aimed at the nearest beat */
	hit(at) {
		if (!this.playing) return;
		const pos = this.beatAt(at);
		const beat = Math.round(pos);
		const bar = Math.floor(beat / this.beats);
		if (pos < -0.5) return this.drop("early");
		if (bar >= this.bars) return this.drop("late");
		const inBar = beat - bar * this.beats;
		const off = !this.targets.includes(inBar) || Math.abs(pos - beat) > 0.4;
		const twice = !off && this.taps.some((t) => t.beat === beat);
		if (off) this.drop("off");
		else if (twice) this.drop("twice");
		else this.taps.push({ beat, off: (pos - beat) * (60000 / this.bpm) });
		const mark = document.createElement("beat-mark");
		if (off || twice) mark.setAttribute("stray", "");
		mark.style.setProperty("--at", (pos - bar * this.beats).toFixed(3));
		this.$lanes[bar].append(mark);
		const taps = this.taps.filter((t) => Math.floor(t.beat / this.beats) === bar).length;
		this.$bars[bar].setAttribute("aria-label", ui("tap_bar", { n: bar + 1, taps }));
	}
	/* a tap that doesn't count: why, said at once in plain words, and counted for jam:end */
	drop(why) {
		this.dropped[why] = (this.dropped[why] || 0) + 1;
		this.$say.innerText = ui(`tap_drop_${why}`);
		this._held = performance.now() + 1500; // the count-in doesn't talk over it
		clearTimeout(this._noteOff);
		this._noteOff = setTimeout(() => this.$say && this.playing && (this.$say.innerText = ui("tap_go")), 2500);
	}
	clear() {
		this.querySelectorAll("beat-mark").forEach((m) => m.remove());
		this.$bars.forEach((l) => l.removeAttribute("now"));
		this.$grid.setAttribute("step", -1);
		this.$note.innerText = "";
		this.$bars.forEach((b, i) => b.setAttribute("aria-label", ui("tap_bar", { n: i + 1, taps: 0 })));
	}
	stop(quiet = false) {
		if (!this.playing) return;
		this.playing = false;
		this._unStep?.();
		this._unStep = null;
		cancelAnimationFrame(this.raf);
		transport.stop("tap");
		this.toggleAttribute("playing", false);
		if (quiet) return;
		this.$bars.forEach((l) => l.removeAttribute("now"));
		this.$grid.setAttribute("step", -1);
		this.$play.innerText = ui("tap_again");
		const want = this.bars * this.targets.length;
		const got = this.taps.length;
		const { verdict } = tempoJudge(this.taps, 60000 / this.bpm);
		const passed = got * 4 >= want * 3;
		this.$say.innerText = ui(`tap_${verdict}`);
		this.toggleAttribute("done", true);
		this.result = { bars: this.bars, full: got, passed, verdict, dropped: { ...this.dropped } };
		// what didn't count, said once more in a line, when it was most of a beat's worth
		const most = Object.entries(this.dropped).sort((a, b) => b[1] - a[1])[0];
		this.$note.innerText = most ? ui("tap_dropped", { n: Object.values(this.dropped).reduce((a, b) => a + b, 0), why: ui(`tap_why_${most[0]}`) }) : "";
		this.dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: this.result }));
	}
}
