import test from "ava";
import {
	registerDevice,
	unregisterDevice,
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
import { createFxBus } from "../src/lib/audio/fx-bus.js";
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

function mockAudioContext() {
	const edges = [];
	const mkNode = (kind) => ({
		kind,
		gain: {
			value: 1,
			calls: [],
			setTargetAtTime(v, t, tc) {
				this.calls.push({ v, t, tc });
				this.value = v;
			},
		},
		buffer: null,
		connect(dest) {
			edges.push([this, dest]);
			return dest;
		},
		disconnect() {},
	});
	return {
		sampleRate: 8000,
		currentTime: 0,
		edges,
		createGain: () => mkNode("gain"),
		createConvolver: () => mkNode("convolver"),
		createBuffer: (ch, len) => ({
			_ch: Array.from({ length: ch }, () => new Float32Array(len)),
			getChannelData(i) {
				return this._ch[i];
			},
		}),
	};
}

test.serial("removal test: with no reverb plugin registered, device list is empty and fx bus is a clean dry pass-through", (t) => {
	unregisterDevice("reverb");
	t.deepEqual(listDevices("audio-fx"), []);
	t.is(paramByCc(91, "audio-fx"), null);

	const ctx = mockAudioContext();
	const dest = ctx.createGain();
	const bus = createFxBus(ctx, dest, listDevices("audio-fx"), deviceState);
	t.is(bus.nodes.size, 0);
	t.true(ctx.edges.some(([a, b]) => a === bus.input && b === dest));
	t.notThrows(() => bus.setParam("reverb", "amount", 90));
	bus.dispose();
});

test.serial("reverb plugin registers itself, wires send convolver, and maps CC91", async (t) => {
	const map = withStorage();
	const { REVERB } = await import("../src/lib/plugins/audio-fx/reverb/index.js");
	registerDevice(REVERB);

	const rev = getDevice("reverb");
	t.is(rev.role, "audio-fx");
	t.is(rev.topology, "send");
	t.true(listDevices("audio-fx").some((d) => d.id === "reverb"));
	const [amount] = rev.params;
	t.is(amount.id, "amount");
	t.deepEqual(amount.range, [0, 127]);
	t.is(amount.midi.cc, 91);
	t.is(amount.default, 24);
	t.is(formatParam(amount, 24), "19%");
	t.is(formatParam(amount, 0), "0%");
	t.is(formatParam(amount, 127), "100%");

	// audio bus wires dry pass-through AND parallel send convolver
	const ctx = mockAudioContext();
	const dest = ctx.createGain();
	const bus = createFxBus(ctx, dest, listDevices("audio-fx"), deviceState);
	t.true(bus.nodes.has("reverb"));
	t.true(ctx.edges.some(([a, b]) => a === bus.input && b === dest), "dry signal reaches destination");
	const revNode = bus.nodes.get("reverb");
	t.true(ctx.edges.some(([a, b]) => a === bus.input && b === revNode.input), "send tapped from bus input");
	t.true(ctx.edges.some(([a, b]) => a === revNode.output && b === dest), "wet output reaches destination");

	// parameter changes smooth via setTargetAtTime (no click)
	bus.setParam("reverb", "amount", 96);
	t.is(revNode.input.gain.calls.length, 1);
	t.true(Math.abs(revNode.input.gain.calls[0].v - (96 / 127) * 0.5) < 1e-6);

	// MIDI CC91 lookup and mapping
	const hit = paramByCc(91, "audio-fx");
	t.is(hit?.device.id, "reverb");
	t.is(valueFromMidi(hit.param, 96), 96);
	t.is(midiFromValue(hit.param, 64), 64);

	// persistence in ostinato:devices
	setDeviceParam("reverb", "amount", 90);
	t.is(deviceParam("reverb", "amount"), 90);
	const raw = JSON.parse(map.get("ostinato:devices"));
	t.is(raw.$type, "org.internet4000.ostinato.devices");
	t.is(raw.v, 1);
	t.deepEqual(raw.devices, { reverb: { amount: 90 } });

	resetDevice("reverb");
	t.deepEqual(JSON.parse(map.get("ostinato:devices")).devices, {});
	t.deepEqual(diffFromDefaults(rev, defaultsOf(rev)), {});

	// unregistering again leaves audio-fx empty
	unregisterDevice("reverb");
	t.deepEqual(listDevices("audio-fx"), []);
	// restore for any subsequent tests
	registerDevice(REVERB);
	bus.dispose();
});

test("arbitrary scaled ranges and insert effects work in the same bus", (t) => {
	const cutoff = { id: "cutoff", label: "cutoff", kind: "number", range: [200, 8000], default: 4000, midi: { cc: 74 } };
	t.is(valueFromMidi(cutoff, 0), 200);
	t.is(valueFromMidi(cutoff, 127), 8000);
	t.is(midiFromValue(cutoff, 4100), 64);
	t.is(clampParam(cutoff, 99999), 8000);
	t.is(clampParam(cutoff, "bad"), 4000);

	const ctx = mockAudioContext();
	const dest = ctx.createGain();
	const fx = {
		id: "test-insert",
		role: "audio-fx",
		topology: "insert",
		params: [cutoff],
		createAudio: (c) => {
			const n = c.createGain();
			return { input: n, output: n, setParam() {} };
		},
	};
	const bus = createFxBus(ctx, dest, [fx]);
	const node = bus.nodes.get("test-insert");
	t.true(ctx.edges.some(([a, b]) => a === bus.input && b === node.input));
	t.true(ctx.edges.some(([a, b]) => a === node.output && b === dest));
	t.false(ctx.edges.some(([a, b]) => a === bus.input && b === dest), "insert sits in series, not bypassed");
});
