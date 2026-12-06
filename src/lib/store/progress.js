/*
  Your progress, kept on this device (localStorage). No account needed.
  Later the same shape syncs to a personal atproto space
  (org.internet4000.ostinato.progress) when you sign in.

  { steps: { "<page path>": { done: "<iso date>" } }, last: "<page path>" }

  Fires "ostinato:progress" on window with the new state whenever it changes,
  also when another tab changes it.
*/
const KEY = "org.internet4000.ostinato.progress";
const empty = () => ({ steps: {}, last: null });

export const read = () => {
	try {
		return { ...empty(), ...JSON.parse(localStorage.getItem(KEY)) };
	} catch (e) {
		return empty();
	}
};
const write = (state) => {
	try {
		localStorage.setItem(KEY, JSON.stringify(state));
	} catch (e) {}
	window.dispatchEvent(new CustomEvent("ostinato:progress", { detail: state }));
	return state;
};

export const markDone = (path) => {
	const state = read();
	if (state.steps[path]?.done) return state;
	state.steps[path] = { ...state.steps[path], done: new Date().toISOString() };
	return write(state);
};
export const visit = (path) => {
	const state = read();
	if (state.last === path) return state;
	state.last = path;
	return write(state);
};
export const isDone = (path, state = read()) => !!state.steps[path]?.done;
export const reset = () => write(empty());
/** mark many steps done at once (jumping ahead, or a code from another device) */
export const markAll = (paths, last = null) => {
	const state = read();
	const now = new Date().toISOString();
	for (const p of paths) if (!state.steps[p]?.done) state.steps[p] = { ...state.steps[p], done: now };
	if (last) state.last = last;
	return write(state);
};

/** subscribe(fn): fn(state) now and on every change; returns unsubscribe */
export const subscribe = (fn) => {
	const on = (e) => fn(e.detail || read());
	const onStorage = (e) => e.key === KEY && fn(read());
	window.addEventListener("ostinato:progress", on);
	window.addEventListener("storage", onStorage);
	fn(read());
	return () => {
		window.removeEventListener("ostinato:progress", on);
		window.removeEventListener("storage", onStorage);
	};
};
