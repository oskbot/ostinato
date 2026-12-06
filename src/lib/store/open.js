/* guided or open. A first visit is guided: the lessons and little else.
   "Open everything" shows the whole app: the library, tools, every lesson.
   Finishing the path opens it too. Kept on this device; app.html sets
   html[data-open] before first paint so nothing jumps. */
const KEY = "ostinato:open";
export function isOpen() {
	try {
		return localStorage.getItem(KEY) === "on";
	} catch (e) {
		return false;
	}
}
export function setOpen(on) {
	try {
		on ? localStorage.setItem(KEY, "on") : localStorage.removeItem(KEY);
	} catch (e) {}
	document.documentElement.toggleAttribute("data-open", on);
	document.dispatchEvent(new CustomEvent("open:change", { detail: { open: on } }));
}
/** subscribe(fn): fn(open) now and whenever it changes, here or in another tab */
export function subscribe(fn) {
	const on = (e) => fn(e.detail.open);
	const onStorage = (e) => e.key === KEY && (document.documentElement.toggleAttribute("data-open", isOpen()), fn(isOpen()));
	document.addEventListener("open:change", on);
	window.addEventListener("storage", onStorage);
	fn(isOpen());
	return () => (document.removeEventListener("open:change", on), window.removeEventListener("storage", onStorage));
}
