import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";
import { Synth } from "../../libs/audiosynth.js";

const registerAudioSynthOrgan2 = () => {
  if (soundRegistry.has("organ2")) return;
  const instrument = Synth.createInstrument("organ2");
  soundRegistry.register({
    id: "organ2",
    label: "Organ 2",
    kind: "synth",
    async createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const chain = createVoiceChain({ ctx, mainGainNode, midi: note.midi, velocity, adsr, reverb: utils && utils.reverb });
      const audioData = instrument.play(note.name, note.octave, Math.max(0.2, adsr.release / 1000));
      const response = await fetch(audioData);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(chain.input);
      source.start();
      const stop = () => {
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: adsr.release });
        try { source.stop(stopAt); } catch (e) {}
      };
      return { stop };
    },
  });
};

export { registerAudioSynthOrgan2 };

