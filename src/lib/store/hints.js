/* "light the keys": one choice for every lesson, kept on this device.
   Changing it anywhere tells everyone with a "hints:change" event on document. */
const KEY = "ostinato:hints";
export function hintsOn() {
	try {
		return localStorage.getItem(KEY) !== "off";
	} catch (e) {
		return true;
	}
}
export function setHints(on) {
	try {
		localStorage.setItem(KEY, on ? "on" : "off");
	} catch (e) {}
	document.dispatchEvent(new CustomEvent("hints:change", { detail: { on } }));
}
