/**
 * Transpose a raw MIDI message by `shift` semitones (channel 10 / index 9 drums untouched).
 * `held` tracks `${keyPrefix}:${channel}:${raw}` -> shifted note so Note Off always matches
 * its Note On even if `shift` changes while the key is held. Returns null if out of 0..127.
 */
export function transposeMidi(data, shift, held = new Map(), keyPrefix = "") {
	if (!data?.length) return data;
	const status = data[0], type = status & 0xf0, channel = status & 0x0f;
	if (channel === 9 || (type !== 0x90 && type !== 0x80 && type !== 0xa0)) return data;
	const raw = data[1], d2 = data[2] ?? 0;
	const key = `${keyPrefix}:${channel}:${raw}`;
	if (type === 0x90 && d2 > 0) {
		const shifted = raw + (shift || 0);
		if (shifted < 0 || shifted > 127) return null;
		held.set(key, shifted);
		if (shifted === raw) return data;
		const out = new Uint8Array(data);
		out[1] = shifted;
		return out;
	}
	if (type === 0x80 || type === 0x90) {
		const had = held.has(key);
		const shifted = had ? held.get(key) : raw + (shift || 0);
		held.delete(key);
		if (shifted < 0 || shifted > 127) return null;
		if (shifted === raw) return data;
		const out = new Uint8Array(data);
		out[1] = shifted;
		return out;
	}
	const shifted = held.has(key) ? held.get(key) : raw + (shift || 0);
	if (shifted < 0 || shifted > 127) return null;
	if (shifted === raw) return data;
	const out = new Uint8Array(data);
	out[1] = shifted;
	return out;
}
