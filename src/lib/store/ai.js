/* Your AI settings, only on this device: an OpenRouter key you bring,
   the model, and whether answers are read aloud. The key goes from your
   browser straight to OpenRouter, nowhere else. */
const KEY = "ostinato:ai";
export const DEFAULT_MODEL = "google/gemma-4-31b-it:free";
export function aiSettings() {
	try {
		return { model: DEFAULT_MODEL, speak: false, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
	} catch (e) {
		return { model: DEFAULT_MODEL, speak: false };
	}
}
export function setAi(patch) {
	const next = { ...aiSettings(), ...patch };
	try {
		localStorage.setItem(KEY, JSON.stringify(next));
	} catch (e) {}
	return next;
}
export function forgetAi() {
	try {
		localStorage.removeItem(KEY);
	} catch (e) {}
}
