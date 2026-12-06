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
export function setTheme(t) {
	try {
		t === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t);
	} catch (e) {}
	const root = document.documentElement;
	t === "auto" ? delete root.dataset.theme : (root.dataset.theme = t);
	document.dispatchEvent(new CustomEvent("theme:change", { detail: { theme: t } }));
}
