const piano = {
	name: "piano",
	attack: function () {
		return 0.002;
	},
	dampen: function (sampleRate, frequency, volume) {
		return Math.pow(0.5 * Math.log((frequency * volume) / sampleRate), 2);
	},
	wave: function (i, sampleRate, frequency, volume) {
		var base = this.modulate[0];
		return this.modulate[1](
			i,
			sampleRate,
			frequency,
			Math.pow(base(i, sampleRate, frequency, 0), 2) +
				0.75 * base(i, sampleRate, frequency, 0.25) +
				0.1 * base(i, sampleRate, frequency, 0.5)
		);
	},
};
const organ = {
	name: "organ",
	attack: function () {
		return 0.3;
	},
	dampen: function (sampleRate, frequency) {
		return 1 + frequency * 0.01;
	},
	wave: function (i, sampleRate, frequency) {
		var base = this.modulate[0];
		return this.modulate[1](
			i,
			sampleRate,
			frequency,
			base(i, sampleRate, frequency, 0) +
				0.5 * base(i, sampleRate, frequency, 0.25) +
				0.25 * base(i, sampleRate, frequency, 0.5)
		);
	},
};
const acoustic = {
	name: "acoustic",
	attack: function () {
		return 0.002;
	},
	dampen: function () {
		return 1;
	},
	wave: function (i, sampleRate, frequency) {
		var vars = this.vars;
		vars.valueTable = !vars.valueTable ? [] : vars.valueTable;
		if (typeof vars.playVal == "undefined") {
			vars.playVal = 0;
		}
		if (typeof vars.periodCount == "undefined") {
			vars.periodCount = 0;
		}

		var valueTable = vars.valueTable;
		var playVal = vars.playVal;
		var periodCount = vars.periodCount;

		var period = sampleRate / frequency;
		var p_hundredth = Math.floor((period - Math.floor(period)) * 100);

		var resetPlay = false;

		if (valueTable.length <= Math.ceil(period)) {
			valueTable.push(Math.round(Math.random()) * 2 - 1);

			return valueTable[valueTable.length - 1];
		} else {
			valueTable[playVal] =
				(valueTable[playVal >= valueTable.length - 1 ? 0 : playVal + 1] +
					valueTable[playVal]) *
				0.5;

			if (playVal >= Math.floor(period)) {
				if (playVal < Math.ceil(period)) {
					if (periodCount % 100 >= p_hundredth) {
						// Reset
						resetPlay = true;
						valueTable[playVal + 1] =
							(valueTable[0] + valueTable[playVal + 1]) * 0.5;
						vars.periodCount++;
					}
				} else {
					resetPlay = true;
				}
			}

			var _return = valueTable[playVal];
			if (resetPlay) {
				vars.playVal = 0;
			} else {
				vars.playVal++;
			}

			return _return;
		}
	},
};
const edm = {
	name: "edm",
	attack: function () {
		return 0.002;
	},
	dampen: function () {
		return 1;
	},
	wave: function (i, sampleRate, frequency) {
		var base = this.modulate[0];
		var mod = this.modulate.slice(1);
		return mod[0](
			i,
			sampleRate,
			frequency,
			mod[9](
				i,
				sampleRate,
				frequency,
				mod[2](
					i,
					sampleRate,
					frequency,
					Math.pow(base(i, sampleRate, frequency, 0), 3) +
						Math.pow(base(i, sampleRate, frequency, 0.5), 5) +
						Math.pow(base(i, sampleRate, frequency, 1), 7)
				)
			) + mod[8](i, sampleRate, frequency, base(i, sampleRate, frequency, 1.75))
		);
	},
};

const organ2 = {
	name: "organ2",
	attack: function () {
		return 0.05; // Adjust the attack duration as desired
	},
	dampen: function (sampleRate, frequency, volume) {
		return 1.0; // Adjust the dampening effect as desired
	},
	wave: function (i, sampleRate, frequency, volume) {
		// Generate the waveform for the Rhodes piano
		// Modify the waveform generation algorithm to achieve the desired sound
		const t = i / sampleRate;
		const fundamental = 2 * Math.PI * frequency * t;
		const sinWave = Math.sin(fundamental);
		const harmonics = [
			Math.sin(fundamental * 2),
			Math.sin(fundamental * 3),
			Math.sin(fundamental * 4),
			Math.sin(fundamental * 5),
			Math.sin(fundamental * 6),
		];
		const harmonicsSum = harmonics.reduce((sum, harmonic) => sum + harmonic, 0);
		const waveform = sinWave + harmonicsSum * 0.2; // Adjust the harmonic balance as desired
		return waveform * 0.5; // Adjust the overall volume as desired
	},
};

export default {
	piano,
	organ,
	organ2,
	acoustic,
	edm,
};
