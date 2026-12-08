/*
  What belongs to this device and stays here, never in a backup or a sync:
  what you play on, the MIDI ports, silent keys. One document:
  ostinato:device { $type: "org.internet4000.ostinato.device", v: 1,
    input: null|"screen"|"midi"|"computer", midiIn: "all", midiOut: "", quiet: false, updatedAt }
  Built once from ostinato:instrument, org.internet4000.ostinato.midi and ostinato:quiet.
  app.html reads input before the page draws.
*/
import { load, save, old, oldJSON } from "./doc.js";
const KEY = "ostinato:device";
const fromOld = () => {
	const midi = oldJSON("org.internet4000.ostinato.midi") || {};
	return { input: old("ostinato:instrument") || null, midiIn: midi.input || "all", midiOut: midi.output || "", quiet: old("ostinato:quiet") === "on" };
};
export const device = () => load(KEY, "device", fromOld);
export const setDevice = (patch) => save(KEY, { ...device(), ...patch });
