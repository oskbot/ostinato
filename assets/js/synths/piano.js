import { soundRegistry } from "../sound-registry.js";
import { createVoiceChain, scheduleRelease } from "./shared.js";

// Utility: generate a simple exponential-decay noise buffer for hammer
const createNoiseBuffer = (ctx, seconds = 0.04, color = "white") => {
  const sampleRate = ctx.sampleRate;
  const frameCount = Math.max(1, Math.floor(seconds * sampleRate));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    const t = i / frameCount;
    const white = Math.random() * 2 - 1; // [-1,1]
    // very light coloration option (not strict pink)
    const noise = color === "pink" ? white * (1 - t) : white;
    // decay envelope
    data[i] = noise * Math.pow(1 - t, 4);
  }
  return buffer;
};

// Basic inharmonicity for piano partials (very rough approximation)
const inharmonicRatio = (partialIndex, baseFreq) => 1 + 0.00035 * partialIndex * partialIndex;

// Register a custom, WebAudio-only piano-like synth
const registerPianoSynth = () => {
  if (soundRegistry.has("piano-synth")) return;

  const provider = {
    id: "piano-synth",
    label: "Piano (synth)",
    kind: "synth",
    // Create a per-note voice graph
    createVoice({ ctx, mainGainNode, note, adsr, utils }) {
      const now = ctx.currentTime;
      const velocity = Math.max(1, Math.min(127, note.velocity || 100));
      const velNorm = velocity / 127;
      const baseFreq = note.frequency; // required
      const chain = createVoiceChain({
        ctx,
        mainGainNode,
        midi: note.midi,
        velocity,
        adsr,
        reverb: utils && utils.reverb,
      });

      // Create a handful of partials
      const partialCount = 6;
      const partNodes = [];
      for (let i = 1; i <= partialCount; i++) {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        const ratio = i * inharmonicRatio(i, baseFreq);
        osc.frequency.setValueAtTime(baseFreq * ratio, now);

        const gain = ctx.createGain();
        // basic harmonic amplitude curve (decreases with partial index)
        const baseAmp = Math.pow(1 / i, 1.2) * (0.9 + 0.2 * velNorm);
        gain.gain.value = baseAmp * 0.6; // pre-env trim

        osc.connect(gain);
        gain.connect(chain.filter);

        // higher partials decay faster
        const fastDecay = Math.max(0.08, 0.28 - i * 0.03);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, baseAmp * 0.15), now + fastDecay);

        osc.start(now);
        partNodes.push({ osc, gain });
      }

      // Hammer noise burst
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = createNoiseBuffer(ctx, 0.025, "pink");
      const noiseHP = ctx.createBiquadFilter();
      noiseHP.type = "highpass";
      noiseHP.frequency.value = 1500;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noiseSrc.connect(noiseHP);
      noiseHP.connect(noiseGain);
      noiseGain.connect(chain.filter);
      // Short transient envelope
      noiseGain.gain.setValueAtTime(0, now);
      noiseGain.gain.linearRampToValueAtTime(0.35 * velNorm, now + 0.002);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
      noiseSrc.start(now);
      noiseSrc.stop(now + 0.05);

      // Main amplitude ADSR (mapped from component ADSR ms)
      const { release } = adsr;

      // Return a voice controller with stop()
      const stop = (when) => {
        const t = when || ctx.currentTime;
        const stopAt = scheduleRelease({ ctx, voiceGain: chain.voiceGain, releaseMs: release });
        partNodes.forEach(({ osc }) => {
          try { osc.stop(stopAt); } catch (e) {}
        });
      };

      return {
        stop,
        _nodes: { chain, partNodes },
      };
    },
  };

  soundRegistry.register(provider);
};

export { registerPianoSynth };
