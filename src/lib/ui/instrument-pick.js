import { icon } from "./icons.js";
import { instrument, setInstrument } from "../store/instrument.js";
import { midiAccess } from "../piano/components/midi-access.js";

/*
  <instrument-pick> "What will you play on?" Big choices, one tap:
  - the keys on the screen (always there; touch is a full way to learn)
  - a MIDI keyboard (only where the browser has Web MIDI; not iPhone/iPad)
  - the computer's letter keys (only with a real keyboard and pointer)
  It opens the dock for you. Once chosen it says so, with a way to change.

  Reflects: picked="screen|midi|computer" once chosen (here or before).
  Events: instrument:change { instrument } on document (store/instrument.js).
*/
const CHOICES = [
	{ id: "screen", icon: "screen", label: "The keys on the screen", note: "Touch them, or click." },
	{ id: "midi", icon: "midi", label: "A keyboard I plug in", note: "With a cable or Bluetooth (MIDI)." },
	{ id: "computer", icon: "keyboard", label: "My computer keys", note: "The letters play notes: Q W E R…" },
];
export default class InstrumentPick extends HTMLElement {
	connectedCallback() {
		const midi = !!midiAccess?.supported;
		const keys = matchMedia("(any-pointer: fine)").matches && matchMedia("(any-hover: hover)").matches;
		const offered = CHOICES.filter((c) => c.id === "screen" || (c.id === "midi" && midi) || (c.id === "computer" && keys));
		this.innerHTML = `
			<p name="ask">What will you play on?</p>
			<menu>${offered
				.map((c) => `<li><button type="button" value="${c.id}">${icon(c.icon)}<span><strong>${c.label}</strong><small>${c.note}</small></span></button></li>`)
				.join("")}</menu>
			<p name="said" role="status"></p>`;
		this.querySelectorAll("button[value]").forEach(($b) => $b.addEventListener("click", () => this.pick($b.value)));
		const was = instrument();
		if (was) this.show(was);
	}
	pick(id) {
		setInstrument(id);
		this.show(id);
		const app = document.querySelector("piano-app");
		app?.removeAttribute("folded");
		// a plugged-in keyboard needs the browser's yes: ask now, and show how it goes in the settings
		if (id === "midi") {
			midiAccess?.connect();
			app?.setAttribute("settings", "");
		}
		// then the task, in view above the keys once they've slid up
		setTimeout(() => {
			const next = this.parentElement?.querySelector("instrument-pick ~ quest-list");
			next?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
		}, 350);
		this.querySelector('[name="said"]').textContent = {
			screen: "The keys are at the bottom.",
			midi: "Allow MIDI if the browser asks, then press a key on your keyboard.",
			computer: "Q W E R T Y U are the white keys from C, the number row the black ones.",
		}[id];
	}
	show(id) {
		this.setAttribute("picked", id);
		this.querySelectorAll("button[value]").forEach(($b) => $b.setAttribute("aria-pressed", String($b.value === id)));
	}
}
