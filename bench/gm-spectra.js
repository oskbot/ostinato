// Draws a spectrogram of every General MIDI program (a C major arpeggio, then
// the chord held) and the drum kit, as one picture on the page, to eyeball
// that each sound is its own. Run with the headless helper and a screenshot:
//   node check.mjs http://localhost:PORT/tools/sounds "$(cat bench/gm-spectra.js)" spectra.png
const A = customElements.get("piano-audio");
const sr = 22050, secs = 2, N = 512, hop = 256, W = 150, H = 70;
const ids = [...Array(128).keys()].map((p) => "gm-" + p).concat(["gm-drums"]);
const names = [...document.querySelectorAll("gm-sounds button[value]:not([key])")].map((b) => [b.value, b.textContent]);
const label = Object.fromEntries(names);
document.body.innerHTML = "";
document.body.style.cssText = "margin:0;background:#111;color:#ddd;font:10px sans-serif";
const grid = document.createElement("div");
grid.style.cssText = `display:flex !important;flex-wrap:wrap;gap:4px;padding:4px;width:${8 * (W + 4)}px`;
document.body.append(grid);
for (const id of ids) {
	const ctx = new OfflineAudioContext(2, sr * secs, sr);
	const el = new A();
	el.setupAudio(ctx);
	el._sound = id;
	const notes = id === "gm-drums" ? [36, 42, 38, 42, 36, 46, 38, 49] : [60, 64, 67, 72];
	notes.forEach((m, i) => ctx.suspend(0.02 + i * 0.15).then(() => { el.noteOn(0, m, 100); ctx.resume(); }));
	ctx.suspend(1.3).then(() => { notes.forEach((m) => el.noteOff(0, m)); ctx.resume(); });
	const buf = await ctx.startRendering();
	const x = buf.getChannelData(0);
	const cv = document.createElement("canvas");
	cv.width = W; cv.height = H;
	const g = cv.getContext("2d");
	const img = g.createImageData(W, H);
	const frames = Math.floor((x.length - N) / hop);
	for (let px = 0; px < W; px++) {
		const s = Math.floor((px / W) * frames) * hop;
		// a plain DFT on log-spaced bins: enough for a picture
		for (let py = 0; py < H; py++) {
			const hz = 60 * Math.pow(8000 / 60, 1 - py / H);
			const w = (2 * Math.PI * hz) / sr;
			let re = 0, im = 0;
			for (let i = 0; i < N; i++) {
				const v = x[s + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N));
				re += v * Math.cos(w * i);
				im -= v * Math.sin(w * i);
			}
			const db = 10 * Math.log10(re * re + im * im + 1e-12);
			const c = Math.max(0, Math.min(255, (db + 40) * 4));
			const o = (py * W + px) * 4;
			img.data[o] = c; img.data[o + 1] = c * 0.85; img.data[o + 2] = c * 0.6 + 20; img.data[o + 3] = 255;
		}
	}
	g.putImageData(img, 0, 0);
	const fig = document.createElement("figure");
	fig.style.cssText = `margin:0;width:${W}px`;
	const cap = document.createElement("figcaption");
	cap.textContent = label[id] || id;
	cap.style.cssText = "white-space:nowrap;overflow:hidden";
	fig.append(cv, cap);
	grid.append(fig);
}
return ids.length;
