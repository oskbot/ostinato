// Shared helpers for synth voice design

// Build a per-voice chain: input -> filter -> panner -> voiceGain -> main
function createVoiceChain({ ctx, mainGainNode, midi, velocity = 100, adsr, reverb }) {
  const now = ctx.currentTime;
  const velNorm = Math.max(0, Math.min(1, velocity / 127));

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  const startCutoff = 2000 + 6000 * velNorm;
  const sustainCutoff = 1200 + 2500 * velNorm;
  filter.frequency.setValueAtTime(startCutoff, now);
  filter.Q.value = 0.3;

  const panner = ctx.createStereoPanner();
  // Pan low notes left, high right (21..108 typical)
  const min = 21;
  const max = 108;
  const clamped = Math.min(max, Math.max(min, midi || 60));
  const norm = (clamped - min) / (max - min);
  panner.pan.value = norm * 1.4 - 0.7;

  const voiceGain = ctx.createGain();
  voiceGain.gain.value = 0.0001;

  let sendGain = null;
  if (reverb) {
    sendGain = ctx.createGain();
    sendGain.gain.value = 0.15;
    voiceGain.connect(sendGain);
    sendGain.connect(reverb);
  }

  filter.connect(panner);
  panner.connect(voiceGain);
  voiceGain.connect(mainGainNode);

  // schedule attack/decay/sustain (release to be handled by voice.stop)
  const { attack, decay, sustain } = adsr;
  const A = Math.max(0.001, attack / 1000);
  const D = Math.max(0.01, decay / 1000);
  const S = Math.max(0, Math.min(1, sustain / 1000));
  const MAX_GAIN = 0.5;
  const maxLevel = MAX_GAIN * (0.7 + 0.3 * velNorm);
  voiceGain.gain.setValueAtTime(0.0001, now);
  voiceGain.gain.exponentialRampToValueAtTime(maxLevel, now + A);
  voiceGain.gain.linearRampToValueAtTime(maxLevel * S, now + A + D);
  filter.frequency.setValueAtTime(startCutoff, now);
  filter.frequency.linearRampToValueAtTime(sustainCutoff, now + A + D);

  return { input: filter, voiceGain, filter, panner, sendGain };
}

function scheduleRelease({ ctx, voiceGain, releaseMs }) {
  const now = ctx.currentTime;
  const R = Math.max(0.02, releaseMs / 1000);
  voiceGain.gain.cancelScheduledValues(now);
  voiceGain.gain.setValueAtTime(voiceGain.gain.value, now);
  voiceGain.gain.exponentialRampToValueAtTime(0.0001, now + R);
  return now + R + 0.02;
}

export { createVoiceChain, scheduleRelease };

