import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

// Simple 2-operator FM epiano (sine carrier and modulator)
const registerFmEpiano = () => {
  if (soundRegistry.has("fm-epiano")) return;
  soundRegistry.register({
    id: "fm-epiano",
    label: "FM E-Piano",
    kind: "synth",
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const v = velocity / 127;
      const chain = createVoiceChain({ ctx, mainGainNode, midi: note.midi, velocity, adsr, reverb: utils && utils.reverb });

      const carrier = ctx.createOscillator();
      carrier.type = "sine";
      carrier.frequency.value = note.frequency;

      const modulator = ctx.createOscillator();
      modulator.type = "sine";
      const ratio = 2; // classic EP-ish ratio
      modulator.frequency.value = note.frequency * ratio;

      const modGain = ctx.createGain();
      // Mod index scaled by velocity
      modGain.gain.value = note.frequency * 0.6 * (0.4 + 0.6 * v);

      // Modulator envelope (fast decay)
      const now = ctx.currentTime;
      modGain.gain.setValueAtTime(modGain.gain.value, now);
      modGain.gain.exponentialRampToValueAtTime(1, now + 0.25);

      modulator.connect(modGain);
      modGain.connect(carrier.frequency);

      carrier.connect(chain.input);
      carrier.start();
      modulator.start();

      const stop = (when) => {
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: adsr.release });
        try { carrier.stop(stopAt); modulator.stop(stopAt); } catch (e) {}
      };
      return { stop };
    },
  });
};

export { registerFmEpiano };

