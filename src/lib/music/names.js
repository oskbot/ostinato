/* Note names in three systems, for display only (matching stays on letters):
   "letters" C D E … B, C♯ E♭ · "german" C D E … H, Cis Es B · "solfege" do ré mi … si */
export const SYSTEMS = ["letters", "german", "solfege"];
const SOLFEGE = { C: "do", D: "ré", E: "mi", F: "fa", G: "sol", A: "la", B: "si" };
const GERMAN = { "C#": "Cis", Db: "Des", "D#": "Dis", Eb: "Es", "F#": "Fis", Gb: "Ges", "G#": "Gis", Ab: "As", "A#": "Ais", Bb: "B", B: "H", "E#": "Eis", Fb: "Fes", "B#": "His", Cb: "Ces" };

/** "Bb" -> "B♭" | "B" (german) | "si♭" (solfège) */
export function noteName(n, system = "letters") {
	const m = String(n).match(/^([A-G])(#|b|♯|♭)?$/);
	if (!m) return n;
	const letter = m[1];
	const acc = m[2] === "♯" ? "#" : m[2] === "♭" ? "b" : m[2] || "";
	if (system === "german") return GERMAN[letter + acc] || letter;
	const sign = acc === "#" ? "♯" : acc === "b" ? "♭" : "";
	return (system === "solfege" ? SOLFEGE[letter] : letter) + sign;
}
