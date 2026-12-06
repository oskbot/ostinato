/* what you play on, kept on this device: "screen" (touch or mouse on the
   keys on screen), "midi" (a keyboard plugged in) or "computer" (the letter
   keys). Nothing until you choose. "instrument:change" on document. */
const KEY = "ostinato:instrument";
export const INSTRUMENTS = ["screen", "midi", "computer"];
export function instrument() {
	try {
		const i = localStorage.getItem(KEY);
		return INSTRUMENTS.includes(i) ? i : null;
	} catch (e) {
		return null;
	}
}
export function setInstrument(i) {
	try {
		localStorage.setItem(KEY, i);
	} catch (e) {}
	document.dispatchEvent(new CustomEvent("instrument:change", { detail: { instrument: i } }));
}
