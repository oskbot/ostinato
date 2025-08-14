import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

// Chiptune-style lead: pulse wave with subtle vibrato
const registerChipLead = () => {
  if (soundRegistry.has("chip-lead")) return;
  soundRegistry.register({
    id: "chip-lead",
    label: "Chip Lead",
    kind: "synth",
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const chain = createVoiceChain({ ctx, mainGainNode, midi: note.midi, velocity, adsr, reverb: utils && utils.reverb });
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.value = note.frequency;

      // Vibrato LFO
      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 5; // 5 Hz vibrato
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 3; // Hz deviation
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      osc.connect(chain.input);
      osc.start();
      lfo.start();

      const stop = () => {
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: adsr.release });
        try { osc.stop(stopAt); lfo.stop(stopAt); } catch (e) {}
      };
      return { stop };
    },
  });
};

export { registerChipLead };

