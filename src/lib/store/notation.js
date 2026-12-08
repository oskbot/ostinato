/*
  How notes are written, app-wide: names, chord symbols, a staff or MIDI
  numbers (the views in ../music/notation.js). Kept in your settings
  (store/settings.js, defaults to "names"); changing it tells everyone
  with a "notation:change" event on document.

  An element that takes its own view/notation attribute can still be pinned
  to one view by a page (a lesson that teaches the staff, say): give it the
  attribute in the markup and it keeps that view, ignoring this.
*/
import { VIEWS } from "../music/notation.js";
import { settings, setSettings } from "./settings.js";
export { VIEWS };

export function notation() {
	const v = settings().notation;
	return VIEWS.some((view) => view.id === v) ? v : "names";
}
export function setNotation(v) {
	if (!VIEWS.some((view) => view.id === v)) return;
	setSettings({ notation: v });
	document.dispatchEvent(new CustomEvent("notation:change", { detail: { notation: v } }));
}
