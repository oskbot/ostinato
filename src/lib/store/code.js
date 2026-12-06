/* a save code, like the passwords in old games: your progress in a few
   letters, to carry to another device or hand to a friend. No account.
   First letter is the version, then one bit per step on the path (in order)
   and one for "open everything", written in letters that can't be misread. */
import { pathSteps } from "../content.js";
import { read, markAll } from "./progress.js";
import { isOpen, setOpen } from "./open.js";

const ABC = "23456789ABCDEFGHJKMNPQRSTVWXYZ"; // no 0/O, 1/I/L, U
const V = "A";

export function makeCode(state = read(), open = isOpen()) {
	const bits = [open, ...pathSteps().map((p) => !!state.steps[p.path]?.done)];
	let n = 0n;
	bits.forEach((b, i) => b && (n |= 1n << BigInt(i)));
	let out = "";
	do {
		out = ABC[Number(n % 30n)] + out;
		n /= 30n;
	} while (n > 0n);
	return (V + out).replace(/(.{4})(?=.)/g, "$1-");
}

/** read a code; returns the steps it marks done, or null if it isn't one */
export function readCode(code = "") {
	const s = code.toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1");
	if (s[0] !== V || s.length < 2) return null;
	let n = 0n;
	for (const c of s.slice(1)) {
		const d = ABC.indexOf(c);
		if (d < 0) return null;
		n = n * 30n + BigInt(d);
	}
	const steps = pathSteps();
	const open = !!(n & 1n);
	const done = steps.filter((_, i) => n & (1n << BigInt(i + 1)));
	return { open, done };
}

/** apply a code on this device: adds to what's here, never takes away */
export function useCode(code) {
	const got = readCode(code);
	if (!got) return null;
	const steps = pathSteps();
	const firstLeft = steps.find((p) => !got.done.includes(p));
	markAll(got.done.map((p) => p.path), (firstLeft || steps.at(-1))?.path);
	if (got.open) setOpen(true);
	return got;
}
