import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

// Bell: inharmonic partials with long decays
const registerBell = () => {
  if (soundRegistry.has("bell")) return;
  soundRegistry.register({
    id: "bell",
    label: "Bell",
    kind: "synth",
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const chain = createVoiceChain({ ctx, mainGainNode, midi: note.midi, velocity, adsr, reverb: utils && utils.reverb });
      const now = ctx.currentTime;
      // Inharmonic ratios typical for bells
      const ratios = [1, 2.7, 5.8, 9.2];
      const gains = [1.0, 0.6, 0.35, 0.2];
      const oscs = ratios.map((r, i) => {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = note.frequency * r;
        const g = ctx.createGain();
        g.gain.value = gains[i] * (0.5 + 0.5 * (velocity / 127));
        osc.connect(g);
        g.connect(chain.input);
        // Long decays for higher partials too
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.2 + i * 0.3);
        osc.start();
        return osc;
      });
      const stop = () => {
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: Math.max(adsr.release, 600) });
        oscs.forEach((o) => { try { o.stop(stopAt); } catch (e) {} });
      };
      return { stop };
    },
  });
};

export { registerBell };

