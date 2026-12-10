/*
	<beat-tap bpm="80" bars="4" on="1 2 3 4" rows="36:X.......X......." you="38"></beat-tap>

	Keep time: a pulse plays (a click, or drums), you tap along on any key of the
	keyboard or on the pad, and each tap is drawn where it was heard, as a strip
	in its bar, against the beats it was aimed at. When the bars are over it says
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
	Events: jam:end { bars, full, passed, verdict } when it stops: passed when at least three of
	every four beats you were to tap got a tap.
	State: playing, done (a run finished; its strips stay until the next Play).
*/
import { transport } from "../audio/transport.js";
import { engine } from "../band/sounds.js";
import { DRUMS, hitsAt, parseRows } from "../music/patterns.js";
import { tempoJudge } from "./jam-judge.js";
import { ui } from "../i18n/index.js";

const STYLE = `
beat-tap { display: grid; gap: var(--space-2); scroll-margin-top: 0.5rem; }
beat-tap beat-head { display: flex; align-items: center; gap: var(--space-2); }
beat-tap button { min-height: 2.75rem; min-width: 2.75rem; padding: 0 var(--space-4); font: inherit; font-weight: 600; touch-action: manipulation; }
beat-tap button[name="play"] { flex: none; min-width: 6.6rem; }
beat-tap beat-say { flex: 1 1 0; min-height: 3.9em; font-size: 0.95rem; display: flex; align-items: center; line-height: 1.3; }
beat-tap beat-bars { display: grid; gap: var(--space-1); }
beat-tap beat-bar { position: relative; display: grid; grid-template-columns: repeat(var(--beats, 4), 1fr); gap: 2px; height: 2rem; }
beat-tap beat-cell { position: relative; border-radius: 0.3rem; background: transparent; box-shadow: inset 0 0 0 1px #0002; padding: 0 var(--space-1); font-size: 0.7rem; line-height: 1; color: var(--color-text-info, gray); font-variant-numeric: tabular-nums; }
beat-tap beat-cell[target] { background: var(--color-bg-2, #e6e6e6); color: var(--color-text, #222); }
beat-tap beat-cell[target]::after { content: ""; position: absolute; left: 50%; top: 15%; bottom: 15%; width: 2px; margin-left: -1px; background: var(--color-text, #222); opacity: 0.35; }
beat-tap beat-cell[one] { box-shadow: inset 2px 0 0 var(--color-text, #222); }
beat-tap beat-cell[hit] { background: color-mix(in srgb, var(--color-link, blue) 18%, var(--color-bg-2, #e6e6e6)); }
beat-tap beat-cell[now] { background: var(--color-hint, gold); color: #000; }
beat-tap beat-mark { position: absolute; z-index: 1; bottom: 0; width: 6px; height: 45%; margin-left: -3px; border-radius: 2px; background: var(--color-link, blue); pointer-events: none; }
beat-tap beat-mark[stray] { background: var(--color-text-info, gray); height: 25%; }
beat-tap button[name="pad"] { min-height: 3.25rem; font-size: 1.1rem; border-radius: 0.6rem; }
beat-tap button[name="pad"][struck] { background: var(--color-hint, gold); }
@media (prefers-reduced-motion: reduce) { beat-tap beat-cell[now] { outline: 2px solid var(--color-hint-deep, orange); } }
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
			if (this.playing && !this._pushing && s.running && s.owner !== "tap") this.stop();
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
		this.innerHTML = `<beat-head><button name="play">${ui("tap_play")}</button><beat-say aria-live="polite">${ui("tap_ready")}</beat-say></beat-head>
<beat-bars>${Array.from({ length: this.bars }, (_, b) => `<beat-bar role="img" aria-label="${ui("tap_bar", { n: b + 1, taps: 0 })}">${Array.from({ length: this.beats }, (_, i) => `<beat-cell${t.includes(i) ? " target" : ""}${i === 0 ? " one" : ""}>${i + 1}</beat-cell>`).join("")}</beat-bar>`).join("")}</beat-bars>
<button name="pad">${pad}</button>`;
		this.$say = this.querySelector("beat-say");
		this.$play = this.querySelector('[name="play"]');
		this.$pad = this.querySelector('[name="pad"]');
		this.$bars = [...this.querySelectorAll("beat-bar")];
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
				this.cue(t, () => (this.$say.innerText = ui("tap_count", { n: beat + 1 })));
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
		if (this.getBoundingClientRect().bottom + 8 > limit)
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
		this.querySelectorAll("beat-cell[now]").forEach((c) => c.removeAttribute("now"));
		if (pos >= -0.5 && bar < this.bars) this.$bars[bar]?.children[beat - bar * this.beats]?.setAttribute("now", "");
		// the last beat's window is over: done
		if (pos > this.bars * this.beats - 0.5) this.stop();
	}
	/* a tap, heard at perf time `at`: drawn in its bar, aimed at the nearest beat */
	hit(at) {
		if (!this.playing || transport.owner !== "tap") return;
		const pos = this.beatAt(at);
		const beat = Math.round(pos);
		const bar = Math.floor(beat / this.beats);
		if (pos < -0.5 || bar >= this.bars) return;
		const inBar = beat - bar * this.beats;
		const stray = !this.targets.includes(inBar) || Math.abs(pos - beat) > 0.4;
		if (!stray && !this.taps.some((t) => t.beat === beat)) this.taps.push({ beat, off: (pos - beat) * (60000 / this.bpm) });
		const mark = document.createElement("beat-mark");
		if (stray) mark.setAttribute("stray", "");
		mark.style.left = `${((pos - bar * this.beats + 0.5) / this.beats) * 100}%`;
		this.$bars[bar].append(mark);
		if (!stray) this.$bars[bar].children[inBar].setAttribute("hit", "");
		const taps = this.taps.filter((t) => Math.floor(t.beat / this.beats) === bar).length;
		this.$bars[bar].setAttribute("aria-label", ui("tap_bar", { n: bar + 1, taps }));
	}
	clear() {
		this.querySelectorAll("beat-mark").forEach((m) => m.remove());
		this.querySelectorAll("beat-cell[hit], beat-cell[now]").forEach((c) => (c.removeAttribute("hit"), c.removeAttribute("now")));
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
		this.querySelectorAll("beat-cell[now]").forEach((c) => c.removeAttribute("now"));
		this.$play.innerText = ui("tap_again");
		const want = this.bars * this.targets.length;
		const got = this.taps.length;
		const { verdict } = tempoJudge(this.taps, 60000 / this.bpm);
		const passed = got * 4 >= want * 3;
		this.$say.innerText = ui(`tap_${verdict}`);
		this.toggleAttribute("done", true);
		this.result = { bars: this.bars, full: got, passed, verdict };
		this.dispatchEvent(new CustomEvent("jam:end", { bubbles: true, detail: this.result }));
	}
}
