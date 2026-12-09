import test from "ava";
import {
	REVERB,
	registerDevice,
	getDevice,
	listDevices,
	clampParam,
	formatParam,
	defaultsOf,
	diffFromDefaults,
	paramByCc,
	valueFromMidi,
	midiFromValue,
} from "../src/lib/audio/devices.js";
import { deviceState, deviceParam, setDeviceParam, resetDevice } from "../src/lib/store/devices.js";

function withStorage() {
	const map = new Map();
	globalThis.localStorage = {
		getItem: (k) => (map.has(k) ? map.get(k) : null),
		setItem: (k, v) => map.set(k, String(v)),
		removeItem: (k) => map.delete(k),
	};
	return map;
}

test("reverb is declared once with CC91 and sane low default", (t) => {
	const rev = getDevice("reverb");
	t.is(rev, REVERB);
	t.is(rev.role, "audio-fx");
	t.true(listDevices("audio-fx").some((d) => d.id === "reverb"));
	const [amount] = rev.params;
	t.is(amount.id, "amount");
	t.deepEqual(amount.range, [0, 127]);
	t.is(amount.midi.cc, 91);
	t.true(amount.default <= 40, "default must not be louder than previous 40");
	t.is(formatParam(amount, 0), "0%");
	t.is(formatParam(amount, 127), "100%");
});

test("MIDI CC91 maps cleanly to and from reverb amount and scaled ranges", (t) => {
	const hit = paramByCc(91, "audio-fx");
	t.is(hit?.device.id, "reverb");
	t.is(hit?.param.id, "amount");
	t.is(valueFromMidi(hit.param, 0), 0);
	t.is(valueFromMidi(hit.param, 96), 96);
	t.is(valueFromMidi(hit.param, 200), 127);
	t.is(midiFromValue(hit.param, 64), 64);

	// also verify arbitrary scaled ranges for future devices
	const cutoff = { id: "cutoff", label: "cutoff", kind: "number", range: [200, 8000], default: 4000, midi: { cc: 74 } };
	t.is(valueFromMidi(cutoff, 0), 200);
	t.is(valueFromMidi(cutoff, 127), 8000);
	t.is(midiFromValue(cutoff, 4100), 64);
	t.is(clampParam(cutoff, 99999), 8000);
	t.is(clampParam(cutoff, "bad"), 4000);
});

test("diffFromDefaults stores only overrides and store/devices persists versioned doc", (t) => {
	const map = withStorage();
	t.is(deviceParam("reverb", "amount"), REVERB.params[0].default);

	setDeviceParam("reverb", "amount", 90);
	t.is(deviceParam("reverb", "amount"), 90);
	const raw = JSON.parse(map.get("ostinato:devices"));
	t.is(raw.$type, "org.internet4000.ostinato.devices");
	t.is(raw.v, 1);
	t.deepEqual(raw.devices, { reverb: { amount: 90 } });

	// returning to default clears the stored override
	resetDevice("reverb");
	t.is(deviceParam("reverb", "amount"), REVERB.params[0].default);
	t.deepEqual(JSON.parse(map.get("ostinato:devices")).devices, {});
	t.deepEqual(diffFromDefaults(REVERB, defaultsOf(REVERB)), {});

	// registering a second device works with no extra wiring
	const echo = registerDevice({
		id: "test-delay",
		role: "audio-fx",
		label: "delay",
		params: [{ id: "mix", label: "mix", kind: "number", range: [0, 127], default: 0, midi: { cc: 92 } }],
	});
	t.deepEqual(deviceState(echo.id), { mix: 0 });
	setDeviceParam(echo.id, "mix", 50);
	t.is(deviceParam(echo.id, "mix"), 50);
});
