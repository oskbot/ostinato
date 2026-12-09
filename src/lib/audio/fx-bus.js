/*
  Generic Web Audio effect bus: wires any registered audio-fx devices
  (send or insert) between channel outputs and a destination node.
  Knows nothing about any specific effect — with zero effects registered,
  it is a clean dry pass-through.
*/
export function createFxBus(ctx, destination, devices = [], readState = () => ({})) {
	const input = ctx.createGain();
	const nodes = new Map();
	let cursor = input;

	for (const dev of devices) {
		if (typeof dev?.createAudio !== "function") continue;
		const node = dev.createAudio(ctx, readState(dev.id) || {});
		if (!node?.input || !node?.output) continue;
		if (dev.topology === "send") {
			cursor.connect(node.input);
			node.output.connect(destination);
		} else {
			cursor.connect(node.input);
			cursor = node.output;
		}
		nodes.set(dev.id, node);
	}
	cursor.connect(destination);

	return {
		input,
		nodes,
		setParam(deviceId, paramId, value) {
			nodes.get(deviceId)?.setParam?.(paramId, value);
		},
		dispose() {
			for (const node of nodes.values()) node.dispose?.();
			nodes.clear();
		},
	};
}
