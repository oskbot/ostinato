import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

// Warm pad: detuned saws
const registerPad = () => {
  if (soundRegistry.has("pad")) return;
  soundRegistry.register({
    id: "pad",
    label: "Pad",
    kind: "synth",
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const chain = createVoiceChain({ ctx, mainGainNode, midi: note.midi, velocity, adsr, reverb: utils && utils.reverb });
      const cents = [-10, 0, 10];
      const oscs = cents.map((c) => {
        const osc = ctx.createOscillator();
        osc.type = "sawtooth";
        // detune in cents
        osc.frequency.value = note.frequency;
        osc.detune.value = c;
        osc.connect(chain.input);
        osc.start();
        return osc;
      });
      const stop = () => {
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: Math.max(adsr.release, 400) });
        oscs.forEach((o) => { try { o.stop(stopAt); } catch (e) {} });
      };
      return { stop };
    },
  });
};

export { registerPad };

