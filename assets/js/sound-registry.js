// Simple sound registry so external code can register new sounds
// A sound provider describes how PianoAudio should handle playback.
//
// Provider shape:
// - id: unique string identifier (e.g., "sine", "piano")
// - label: display name for UI
// - kind: "synth" (unified type for all sounds)
// - The provider supplies `createVoice({ ctx, mainGainNode, note, adsr, utils })`
  //   which should return an object `{ stop(atTime?) }`.
//
// Notes:
// - For kind "oscillator", `id` should match a valid OscillatorNode type
//   (e.g., "sine", "square", "sawtooth", "triangle").
// - For kind "audiosynth", `id` must match the instrument name accepted by
//   AudioSynth (e.g., "piano", "organ").

const createRegistry = () => {
  const providers = new Map();

  const register = (provider) => {
    if (!provider || !provider.id) {
      throw new Error("soundRegistry.register: provider.id is required");
    }
    providers.set(provider.id, { ...provider });
  };

  const unregister = (id) => providers.delete(id);
  const has = (id) => providers.has(id);
  const get = (id) => providers.get(id);
  const list = () => Array.from(providers.values());

  return { register, unregister, has, get, list };
};

// Singleton registry
const soundRegistry = createRegistry();

// Register built-in sounds once. Safe to call multiple times.
// In the new model, default sounds are registered by their own modules.
const registerDefaultSounds = () => {};

export { soundRegistry, registerDefaultSounds };
