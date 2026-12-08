/* what you play on, kept on this device only (ostinato:device, store/device.js):
   "screen" (touch or mouse on the keys on screen), "midi" (a keyboard plugged in)
   or "computer" (the letter keys). Nothing until you choose. "input:change" on document. */
import { device, setDevice } from "./device.js";
export const INPUTS = ["screen", "midi", "computer"];
export function input() {
	const i = device().input;
	return INPUTS.includes(i) ? i : null;
}
export function setInput(i) {
	setDevice({ input: i });
	document.dispatchEvent(new CustomEvent("input:change", { detail: { input: i } }));
}
