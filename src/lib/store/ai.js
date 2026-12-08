/* Your AI settings, only on this device, never in a backup or a sync: an
   OpenRouter key you bring, the model, and whether answers are read aloud.
   The key goes from your browser straight to OpenRouter, nowhere else.
   ostinato:ai { $type: "org.internet4000.ostinato.ai", v: 1, key?, model, speak, updatedAt }
   (the same key as before the documents: an older one just gains $type and v) */
import { NS, oldJSON, save } from "./doc.js";
const KEY = "ostinato:ai";
export const DEFAULT_MODEL = "google/gemma-4-31b-it:free";
export function aiSettings() {
	return { $type: NS + "ai", v: 1, model: DEFAULT_MODEL, speak: false, ...oldJSON(KEY) };
}
export const setAi = (patch) => save(KEY, { ...aiSettings(), ...patch });
export function forgetAi() {
	try {
		localStorage.removeItem(KEY);
	} catch (e) {}
}
