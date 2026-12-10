// Helpers for tools/check.mjs bodies: play real notes, capture when the audio engine
// actually scheduled them, and compare against what you expected. Also one read of a
// saved recording. Loaded into the page by check.mjs when you set FLOW=1.
//
// In the body (plain functions, nothing to import):
//   tap(selector)            synthetic pointer tap: down, up, click
//   playNotes(midis, gap)    document.dispatchEvent("notes:play"), hidden by default
//   await captureNotes(ms)   -> [{ at, p, dur }]: the same starts with their pitch and length
//   await captureSchedule(ms)  -> [onsetMs, …] every AudioScheduledSourceNode.start() in
//                              the next ms, as ms from the call (this is where a note or
//                              drum hit actually lands on the audio clock, not when the
//                              call that scheduled it returned)
//   compare(want, got, tolMs) -> { ok, missing, extra }: greedy nearest-match within tolMs
//   await readRecording(id)   the stored doc from IndexedDB ("ostinato"/"recordings"), or
//                              undefined if there is no such recording (never creates the db)
//
// A done-test ("play, schedule, compare onsets") in ten lines: write the body to a file and
// run FLOW=1 node tools/check.mjs <url> body.js, or execFileSync it from ava with FLOW=1 in
// env (the engine adds its own ~60ms setup latency to every note alike, so give compare a
// tolerance past that):
//   const schedule = captureSchedule(600);
//   playNotes([60]);
//   await new Promise((r) => setTimeout(r, 200));
//   playNotes([64]);
//   return compare([0, 200], await schedule, 80); // { ok: true, missing: [], extra: […] }

export const PRELUDE = `(() => {
	if (window.__flow) return;
	const log = [];
	window.__flow = { log };
	// what each param was last set to, so a start can say its pitch (frequency, or a buffer's rate)
	const set = new WeakMap();
	const AP = window.AudioParam && AudioParam.prototype;
	if (AP) {
		const d = Object.getOwnPropertyDescriptor(AP, "value");
		if (d?.set) Object.defineProperty(AP, "value", { ...d, set(v) { set.set(this, v); return d.set.call(this, v); } });
		const sv = AP.setValueAtTime;
		AP.setValueAtTime = function (v, t) { if (!set.has(this)) set.set(this, v); return sv.call(this, v, t); };
	}
	const val = (p) => (p ? (set.has(p) ? set.get(p) : p.value) : null);
	const pitch = (n) => {
		if (n.frequency) return "f" + Math.round(val(n.frequency) * 10) / 10;
		if (n.playbackRate) return "b" + (n.buffer?.length ?? 0) + "x" + Math.round(val(n.playbackRate) * 1000) / 1000;
		if (n.offset) return "c";
		return "?";
	};
	const byNode = new WeakMap();
	// AudioBufferSourceNode has its own start (drums, plucked strings), so hook it as well as the oscillators'
	for (const C of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
		const proto = C && C.prototype;
		if (!proto || !Object.prototype.hasOwnProperty.call(proto, "start")) continue;
		const start = proto.start;
		proto.start = function (t, ...rest) {
			try {
				const e = { t: t ?? this.context.currentTime, p: pitch(this), end: null };
				log.push(e);
				byNode.set(this, e);
			} catch (e) {}
			return start.call(this, t, ...rest);
		};
		const stop = proto.stop;
		proto.stop = function (t, ...rest) {
			try {
				const e = byNode.get(this);
				if (e && e.end == null) e.end = t ?? this.context.currentTime;
			} catch (e) {}
			return stop.call(this, t, ...rest);
		};
	}
	window.tap = (selector) => {
		const el = typeof selector === "string" ? document.querySelector(selector) : selector;
		if (!el) return false;
		const r = el.getBoundingClientRect();
		const at = { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 };
		el.dispatchEvent(new PointerEvent("pointerdown", { ...at, pointerType: "touch", isPrimary: true }));
		el.dispatchEvent(new MouseEvent("mousedown", at));
		el.dispatchEvent(new PointerEvent("pointerup", { ...at, pointerType: "touch", isPrimary: true }));
		el.dispatchEvent(new MouseEvent("mouseup", at));
		el.dispatchEvent(new MouseEvent("click", at));
		return true;
	};
	window.playNotes = (midi, gap = 150, opts = {}) =>
		document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi, gap, hidden: true, ...opts } }));
	window.captureSchedule = async (ms) => {
		const ctx = document.querySelector("piano-audio")?.audioContext;
		const ref = ctx ? ctx.currentTime : performance.now() / 1000;
		const from = log.length;
		await new Promise((r) => setTimeout(r, ms));
		return log.slice(from).map((e) => Math.round((e.t - ref) * 1000)).sort((a, b) => a - b);
	};
	// the same, as notes: { at, p (pitch: f<Hz> for an oscillator, b<length>x<rate> for a buffer, c a constant), dur (ms, null if not stopped yet) }
	window.captureNotes = async (ms) => {
		const ctx = document.querySelector("piano-audio")?.audioContext;
		const ref = ctx ? ctx.currentTime : performance.now() / 1000;
		const from = log.length;
		await new Promise((r) => setTimeout(r, ms));
		return log.slice(from).map((e) => ({ at: Math.round((e.t - ref) * 1000), p: e.p, dur: e.end == null ? null : Math.round((e.end - e.t) * 1000) })).sort((a, b) => a.at - b.at);
	};
	window.compare = (want, got, tolMs = 30) => {
		const left = got.slice();
		const missing = [];
		for (const w of want) {
			const i = left.findIndex((g) => Math.abs(g - w) <= tolMs);
			if (i === -1) missing.push(w);
			else left.splice(i, 1);
		}
		return { ok: !missing.length, missing, extra: left };
	};
	window.readRecording = async (id) => {
		try {
			const dbs = await indexedDB.databases?.();
			if (dbs && !dbs.some((d) => d.name === "ostinato")) return undefined;
		} catch (e) {}
		return new Promise((resolve) => {
			const req = indexedDB.open("ostinato");
			req.onupgradeneeded = (e) => e.target.transaction.abort(); // never create it ourselves
			req.onsuccess = () => {
				const d = req.result;
				if (!d.objectStoreNames.contains("recordings")) { d.close(); return resolve(undefined); }
				const g = d.transaction("recordings", "readonly").objectStore("recordings").get(id);
				g.onsuccess = () => resolve(g.result);
				g.onerror = () => resolve(undefined);
			};
			req.onerror = req.onblocked = () => resolve(undefined);
		});
	};
})();`;
