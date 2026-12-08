/* "light the keys": one choice for every lesson, in your settings (store/settings.js).
   Changing it anywhere tells everyone with a "hints:change" event on document. */
import { settings, setSettings } from "./settings.js";
export const hintsOn = () => settings().hints !== false;
export function setHints(on) {
	setSettings({ hints: !!on });
	document.dispatchEvent(new CustomEvent("hints:change", { detail: { on } }));
}
