/*
  What <jam-band> says when you stop, from the bars played so far. Pure, so it can be tested.
  slots: one per full bar the band played, { label, size (notes in the chord), heard (how many
  of them you played), firstMs (your first right note after the downbeat, or null) }.
  -> { result: { bars, full, passed }, lines: [[i18n key, vars], …] }
  Praise only what most bars earned: one full bar of seven is a start, not "most chords landed".
*/
export const judge = (slots, { loop = 1, beatMs = 500, riff = false } = {}) => {
	const bars = slots.length;
	const played = slots.filter((s) => s.heard);
	const full = slots.filter((s) => s.heard >= s.size).length;
	const result = { bars, full: played.length ? full : 0, passed: !!played.length && full === bars && bars >= loop };
	if (!bars) return { result, lines: [] };
	if (!played.length) return { result, lines: [["band_alone"]] };
	const lines = [];
	const most = full * 2 >= bars;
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
