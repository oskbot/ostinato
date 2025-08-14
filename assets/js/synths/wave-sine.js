import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

const registerWaveSine = () => {
  if (soundRegistry.has("sine")) return;
  soundRegistry.register({
    id: "sine",
    label: "Sine",
    kind: "synth",
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const chain = createVoiceChain({
        ctx,
        mainGainNode,
        midi: note.midi,
        velocity,
        adsr,
        reverb: utils && utils.reverb,
      });
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = note.frequency;
      osc.connect(chain.input);
      osc.start();
      const stop = (when) => {
        const t = when || ctx.currentTime;
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: adsr.release });
        try { osc.stop(stopAt); } catch (e) {}
      };
      return { stop };
    },
  });
};

export { registerWaveSine };

