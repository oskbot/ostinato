/*
  Device parameter state, kept on this device as one versioned document:
  ostinato:devices { $type: "org.internet4000.ostinato.devices", v: 1,
    devices: { reverb: { amount: 80 } }, updatedAt }
  Only non-default values are stored; everything validates against src/lib/audio/devices.js.
  Changes emit "device:param" { device, param, value, source } on document.
*/
import { load, save } from "./doc.js";
import { getDevice, clampParam, defaultsOf, diffFromDefaults } from "../audio/devices.js";

const KEY = "ostinato:devices";
const readDoc = () => load(KEY, "devices", () => ({ devices: {} }));

/** Full parameter state for a device (defaults merged with stored overrides). */
export function deviceState(deviceId) {
	const dev = getDevice(deviceId);
	if (!dev) return {};
	const stored = readDoc().devices?.[deviceId] || {};
	const out = defaultsOf(dev);
	for (const p of dev.params) if (p.id in stored) out[p.id] = clampParam(p, stored[p.id]);
	return out;
}

/** Current value of one parameter on a device. */
export function deviceParam(deviceId, paramId) {
	return deviceState(deviceId)[paramId];
}

/** Update one parameter, persist non-default diff, and fire device:param on document. */
export function setDeviceParam(deviceId, paramId, value, { source = "ui" } = {}) {
	const dev = getDevice(deviceId);
	const param = dev?.params.find((p) => p.id === paramId);
	if (!dev || !param) return undefined;
	const next = clampParam(param, value);
	const prev = deviceParam(deviceId, paramId);
	const doc = readDoc();
	const devices = { ...(doc.devices || {}) };
	const merged = { ...deviceState(deviceId), [paramId]: next };
	const diff = diffFromDefaults(dev, merged);
	if (Object.keys(diff).length) devices[deviceId] = diff;
	else delete devices[deviceId];
	save(KEY, { ...doc, devices });
	if (next !== prev && typeof document !== "undefined") {
		document.dispatchEvent(new CustomEvent("device:param", { detail: { device: deviceId, param: paramId, value: next, source } }));
	}
	return next;
}

/** Reset every parameter of a device back to its declared default. */
export function resetDevice(deviceId, { source = "ui" } = {}) {
	const dev = getDevice(deviceId);
	if (!dev) return;
	for (const p of dev.params) setDeviceParam(deviceId, p.id, p.default, { source });
}
