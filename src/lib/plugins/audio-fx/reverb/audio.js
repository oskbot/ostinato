/*
  Reverb audio node: 1.4 s stereo synthetic impulse convolver wired as a
  parallel send effect. Smoothing via setTargetAtTime avoids clicks.
*/
export function createReverbAudio(ctx, initial = {}) {
	const length = Math.floor(ctx.sampleRate * 1.4);
	const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
	for (let c = 0; c < 2; c++) {
		const data = impulse.getChannelData(c);
		for (let i = 0; i < length; i++) {
			const t = i / length;
			data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 3) * Math.min(1, i / (ctx.sampleRate * 0.008));
		}
	}
	const send = ctx.createGain();
	const convolver = ctx.createConvolver();
	convolver.buffer = impulse;
	const wet = ctx.createGain();
	wet.gain.value = 0.35;
	send.connect(convolver);
	convolver.connect(wet);

	const applyAmount = (val, immediate = false) => {
		const gain = (Math.max(0, Math.min(127, Number(val) || 0)) / 127) * 0.5;
		if (immediate) send.gain.value = gain;
		else send.gain.setTargetAtTime(gain, ctx.currentTime, 0.02);
	};
	applyAmount(initial.amount ?? 24, true);

	return {
		input: send,
		output: wet,
		setParam(paramId, value) {
			if (paramId === "amount") applyAmount(value);
		},
		dispose() {
			try {
				send.disconnect();
				convolver.disconnect();
				wet.disconnect();
			} catch {}
		},
	};
}
