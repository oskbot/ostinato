/* the look: "auto" follows the device, or "light" / "dark", kept on this device.
   app.html applies it before first paint; this changes it later. */
const KEY = "ostinato:theme";
export const THEMES = ["auto", "light", "dark"];
export function theme() {
	try {
		const t = localStorage.getItem(KEY);
		return THEMES.includes(t) ? t : "auto";
	} catch (e) {
		return "auto";
	}
}
/* colors: the Modus palettes, "standard", or tuned for red–green
   (deuteranopia) or blue–yellow (tritanopia) colour blindness, or warmer */
const COLORS_KEY = "ostinato:colors";
export const COLORS = ["standard", "tinted", "deuteranopia", "tritanopia"];
export function colors() {
	try {
		const c = localStorage.getItem(COLORS_KEY);
		return COLORS.includes(c) ? c : "standard";
	} catch (e) {
		return "standard";
	}
}
export function setColors(c) {
	try {
		c === "standard" ? localStorage.removeItem(COLORS_KEY) : localStorage.setItem(COLORS_KEY, c);
	} catch (e) {}
	const root = document.documentElement;
	c === "standard" ? delete root.dataset.colors : (root.dataset.colors = c);
	document.dispatchEvent(new CustomEvent("theme:change", { detail: { colors: c } }));
}
export function setTheme(t) {
	try {
		t === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t);
	} catch (e) {}
	const root = document.documentElement;
	t === "auto" ? delete root.dataset.theme : (root.dataset.theme = t);
	document.dispatchEvent(new CustomEvent("theme:change", { detail: { theme: t } }));
}
