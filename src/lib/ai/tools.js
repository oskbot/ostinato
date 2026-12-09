/* The site's tools, one set for every brain: the in-app chat today,
   WebMCP and other assistants later. Each tool: { name, description,
   parameters (JSON schema), run(args) -> short text result }. They only
   send the events the app already listens to, so they work on any page. */
import { parseChord } from "../music/chords.js";

const PCS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** "C4" (middle C, standard octaves), "Eb3", "F#" (around middle C), or a number -> midi */
export const toMidi = (n) => {
	if (typeof n === "number") return n;
	const m = String(n).trim().replace("♯", "#").replace("♭", "b").match(/^([A-Ga-g])(#|b)?(-?\d)?$/);
	if (!m) return null;
	const pc = PCS[m[1].toUpperCase()] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
	return (m[3] === undefined ? 5 : Number(m[3]) + 1) * 12 + pc;
};
const midiList = (notes = []) => notes.map(toMidi).filter((m) => m !== null && m >= 21 && m <= 108);
const send = (type, detail) => document.dispatchEvent(new CustomEvent(type, { detail }));
const opened = () => document.querySelector("piano-app")?.removeAttribute("folded");

export const TOOLS = [
	{
		name: "play_notes",
		description: "Play notes on the piano at the bottom of the screen, lighting the keys. Together as a chord (gap 0) or one after another (gap in ms, e.g. 400).",
		parameters: { type: "object", properties: { notes: { type: "array", items: { type: "string" }, description: 'Note names with standard octaves, middle C is "C4": ["C4","E4","G4"]' }, gap: { type: "number" }, loop: { type: "boolean", description: "repeat until stopped" } }, required: ["notes"] },
		run: ({ notes, gap = 0, loop = false }) => {
			const midi = midiList(notes);
			if (!midi.length) return "No notes I could read. Use names like C4, Eb4, F#3.";
			opened();
			send("notes:play", { midi, gap, duration: 1600, loop });
			return `Played ${notes.join(" ")}.`;
		},
	},
	{
		name: "play_chord",
		description: "Play and show a chord by its symbol: C, Am, F, G7, Dm7, Cmaj7, Bm7b5…",
		parameters: { type: "object", properties: { symbol: { type: "string" }, arpeggio: { type: "boolean", description: "one note at a time" }, loop: { type: "boolean", description: "repeat until stopped" } }, required: ["symbol"] },
		run: ({ symbol, arpeggio = false, loop = false }) => {
			const c = parseChord(String(symbol).trim());
			if (!c?.voicing) return `I don't know the chord ${symbol}.`;
			opened();
			send("notes:play", { midi: c.voicing, gap: arpeggio ? 350 : 0, duration: 1800, loop, label: c.label });
			return `Played ${c.label}: ${c.notes.join(" ")}.`;
		},
	},
	{
		name: "light_keys",
		description: "Light keys on the piano without playing them, so the learner can find and press them. An empty list turns the lights off.",
		parameters: { type: "object", properties: { notes: { type: "array", items: { type: "string" } } }, required: ["notes"] },
		run: ({ notes = [] }) => {
			opened();
			const midi = midiList(notes);
			// the AI's lights: [ai-hint], apart from the exercise's own
			document.querySelectorAll("piano-app piano-note[ai-hint]").forEach((n) => n.removeAttribute("ai-hint"));
			midi.forEach((m) => document.querySelector(`piano-app piano-note[midi="${m}"]`)?.setAttribute("ai-hint", ""));
			send("notes:show", { midi });
			return notes.length ? `Lit ${notes.join(" ")}.` : "Lights off.";
		},
	},
	{
		name: "read_page",
		description: "Read the page the learner is looking at: its address, title and text, and the exercise they're on.",
		parameters: { type: "object", properties: {} },
		run: () => {
			const $c = document.getElementById("content");
			const quest = $c?.querySelector("quest-list quest-item:not([done])")?.textContent?.trim();
			const text = ($c?.innerText || "").replace(/\n{2,}/g, "\n").slice(0, 2500);
			return `Address: ${location.pathname}\nTitle: ${document.title}\n${quest ? `Current exercise: ${quest}\n` : ""}\n${text}`;
		},
	},
	{
		name: "open_page",
		description: "Go to a page of the site: a lesson, a library entry (/library/chords/Am, /library/scales/major, /library/intervals/major-3rd), /library, /ex for lessons. Use list_pages to find lesson addresses.",
		parameters: { type: "object", properties: { path: { type: "string", description: "starts with /" } }, required: ["path"] },
		run: ({ path }) => (send("site:open", { path }), `Opening ${path}.`),
	},
	{
		name: "list_pages",
		description: "List the lessons in order, with their addresses and titles.",
		parameters: { type: "object", properties: {} },
		run: async () => {
			const { pathSteps } = await import("../content.js");
			return pathSteps().map((p) => `/${p.path}  ${p.title}`).join("\n");
		},
	},
];
export const runTool = async (name, args) => {
	const t = TOOLS.find((t) => t.name === name);
	if (!t) return `No tool called ${name}.`;
	try {
		return String(await t.run(args || {}));
	} catch (e) {
		return `That didn't work: ${e.message}`;
	}
};
