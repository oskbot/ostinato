/*
  Device parameter registry: every device (input, note-fx, instrument, audio-fx)
  declares its parameters once as plain data:
    { id, label, kind: "number"|"int"|"boolean"|"enum", range, default, unit?, midi?: { cc? | status? } }

  Panel UI (<device-panel>), saved state (store/devices.js), docs tables (<device-params>),
  and MIDI CC routing all read this one declaration — no fact written twice.
*/
const DEVICES = new Map();

export function registerDevice(def) {
	if (!def?.id || !Array.isArray(def.params)) throw new Error("registerDevice: id and params are required");
	const frozen = { ...def, params: def.params.map((p) => ({ ...p })) };
	DEVICES.set(def.id, frozen);
	return frozen;
}

export const getDevice = (id) => DEVICES.get(id) || null;
export const listDevices = (role = null) => [...DEVICES.values()].filter((d) => !role || d.role === role);

/** Clamp/validate a value against a parameter declaration; invalid values fall back to default. */
export function clampParam(param, value) {
	if (param.kind === "boolean") return typeof value === "boolean" ? value : param.default;
	if (param.kind === "enum") return Array.isArray(param.range) && param.range.includes(value) ? value : param.default;
	const n = Number(value);
	if (!Number.isFinite(n)) return param.default;
	const [lo, hi] = param.range;
	const clamped = Math.max(lo, Math.min(hi, n));
	return param.kind === "int" || (lo === 0 && hi === 127) ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

/** Format a parameter value for human display (panel readout & docs table). */
export function formatParam(param, value) {
	const v = clampParam(param, value);
	if (param.kind === "boolean") return v ? "on" : "off";
	if (param.unit === "%" && Array.isArray(param.range) && param.range[0] === 0 && param.range[1] === 127) {
		return `${Math.round((v / 127) * 100)}%`;
	}
	return param.unit ? `${v} ${param.unit}` : String(v);
}

/** Default parameter values for a device: { [param.id]: param.default } */
export function defaultsOf(device) {
	return Object.fromEntries(device.params.map((p) => [p.id, p.default]));
}

/** Only non-default values, for compact saved state. */
export function diffFromDefaults(device, values = {}) {
	const out = {};
	for (const p of device.params) {
		if (!(p.id in values)) continue;
		const v = clampParam(p, values[p.id]);
		if (v !== p.default) out[p.id] = v;
	}
	return out;
}

/** Find the registered { device, param } mapped to a MIDI CC number (0–127). */
export function paramByCc(cc, role = null) {
	for (const device of listDevices(role)) {
		const param = device.params.find((p) => p.midi?.cc === cc);
		if (param) return { device, param };
	}
	return null;
}

/** Map a MIDI CC value (0–127) into a parameter's declared range. */
export function valueFromMidi(param, ccValue) {
	const v = Math.max(0, Math.min(127, Math.round(Number(ccValue) || 0)));
	if (param.kind === "boolean") return v >= 64;
	const [lo, hi] = param.range;
	if (lo === 0 && hi === 127) return v;
	return clampParam(param, lo + (v / 127) * (hi - lo));
}

/** Map a parameter value back to a MIDI CC value (0–127). */
export function midiFromValue(param, value) {
	const v = clampParam(param, value);
	if (param.kind === "boolean") return v ? 127 : 0;
	const [lo, hi] = param.range;
	if (lo === 0 && hi === 127) return Math.round(v);
	return Math.max(0, Math.min(127, Math.round(((v - lo) / (hi - lo)) * 127)));
}

/* ---- built-in devices ---- */

export const REVERB = registerDevice({
	id: "reverb",
	role: "audio-fx",
	label: "fx_reverb",
	params: [
		{
			id: "amount",
			label: "fx_reverb",
			kind: "number",
			range: [0, 127],
			default: 24,
			unit: "%",
			midi: { cc: 91 },
		},
	],
});
