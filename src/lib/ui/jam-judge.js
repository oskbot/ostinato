/*
  What <jam-band> says when you stop, from the bars played so far. Pure, so it can be tested.
  slots: one per full bar the band played, { label, size (notes in the chord), heard (how many
  of them you played), firstMs (your first right note after the downbeat, or null) }.
  -> { result: { bars, full, passed }, lines: [[i18n key, vars], …] }
  Praise only what most bars earned: one full bar of seven is a start, not "most chords landed".
*/
/*
  How you kept time, from your taps against a pulse. Pure, so it can be tested.
  taps: [{ beat, off }] in order: the beat each tap was aimed at (counted from the first
  downbeat) and how far from it the tap was heard, in ms (+ late, - early).
  A constant offset is the delay of your speakers and keys, which we can't know, so it
  is never judged: only how the offset moves (rushing: earlier and earlier; dragging:
  later and later) and how much it wanders around that line.
  -> { verdict: "few" | "steady" | "rushing" | "dragging" | "loose", drift, spread } (ms)
*/
export const tempoJudge = (taps, beatMs = 750) => {
	if (taps.length < 4) return { verdict: "few", drift: 0, spread: 0 };
	const n = taps.length;
	const mx = taps.reduce((a, t) => a + t.beat, 0) / n;
	const my = taps.reduce((a, t) => a + t.off, 0) / n;
	const sxx = taps.reduce((a, t) => a + (t.beat - mx) ** 2, 0);
	const slope = sxx ? taps.reduce((a, t) => a + (t.beat - mx) * (t.off - my), 0) / sxx : 0;
	const drift = slope * (taps[n - 1].beat - taps[0].beat);
	const spread = Math.sqrt(taps.reduce((a, t) => a + (t.off - my - slope * (t.beat - mx)) ** 2, 0) / n);
	const verdict = drift < -beatMs * 0.12 ? "rushing" : drift > beatMs * 0.12 ? "dragging" : spread > beatMs * 0.1 ? "loose" : "steady";
	return { verdict, drift: Math.round(drift), spread: Math.round(spread) };
};

export const judge = (slots, { loop = 1, beatMs = 500, riff = false } = {}) => {
	const bars = slots.length;
	const played = slots.filter((s) => s.heard);
	const full = slots.filter((s) => s.heard >= s.size).length;
	const result = { bars, full: played.length ? full : 0, passed: !!played.length && full === bars && bars >= loop };
	if (!bars) return { result, lines: [] };
	if (!played.length) return { result, lines: [["band_alone"]] };
	const lines = [];
	const most = full * 2 > bars;
	if (full === bars) lines.push([riff ? "band_every_note" : "band_every_chord"]);
	else {
		const misses = {};
		slots.filter((s) => s.heard < s.size).forEach((s) => (misses[s.label] = (misses[s.label] || 0) + 1));
		const chord = Object.entries(misses).sort((a, b) => b[1] - a[1])[0][0];
		lines.push(!full ? ["band_forming"] : most ? ["band_slipping", { chord }] : ["band_some", { full, bars, chord }]);
	}
	// a riff's timing is shown in the rolls, not told
	if (riff) return { result, lines };
	const times = played.map((s) => s.firstMs).filter((x) => x !== null);
	const avg = times.reduce((a, b) => a + b, 0) / (times.length || 1);
	if (avg > beatMs * 0.35) lines.push(["band_late"]);
	else if (avg < -beatMs * 0.1) lines.push(["band_rushing"]);
	else if (most) lines.push(["band_steady"]);
	return { result, lines };
};
