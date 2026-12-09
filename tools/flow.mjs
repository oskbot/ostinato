// Helpers for tools/check.mjs bodies: play real notes, capture when the audio engine
// actually scheduled them, and compare against what you expected. Also one read of a
// saved recording. Loaded into the page by check.mjs when you set FLOW=1.
//
// In the body (plain functions, nothing to import):
//   tap(selector)            synthetic pointer tap: down, up, click
//   playNotes(midis, gap)    document.dispatchEvent("notes:play"), hidden by default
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
	// AudioBufferSourceNode has its own start (drums, plucked strings), so hook it as well as the oscillators'
	for (const C of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
		const proto = C && C.prototype;
		if (!proto || !Object.prototype.hasOwnProperty.call(proto, "start")) continue;
		const start = proto.start;
		proto.start = function (t, ...rest) {
			try { log.push({ t: t ?? this.context.currentTime }); } catch (e) {}
			return start.call(this, t, ...rest);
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
