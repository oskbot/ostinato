import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

const registerWaveSawtooth = () => {
  if (soundRegistry.has("sawtooth")) return;
  soundRegistry.register({
    id: "sawtooth",
    label: "Sawtooth",
    kind: "synth",
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const chain = createVoiceChain({ ctx, mainGainNode, midi: note.midi, velocity, adsr, reverb: utils && utils.reverb });
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = note.frequency;
      osc.connect(chain.input);
      osc.start();
      const stop = () => {
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: adsr.release });
        try { osc.stop(stopAt); } catch (e) {}
      };
      return { stop };
    },
  });
};

export { registerWaveSawtooth };

