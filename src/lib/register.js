// Defines every custom element. Imported from hooks.client.js, so they exist
// before the page hydrates. quest-list before quest-item, so it hears them.
import "./piano/index.js";
import QuestList, { QuestItem } from "./ui/quest-list.js";
import JamBand from "./ui/jam-band.js";
import ChordView from "./ui/chord-view.js";
import CheckboxCount from "./ui/checkbox-count.js";

const elements = {
	"quest-list": QuestList,
	"quest-item": QuestItem,
	"jam-band": JamBand,
	"checkbox-count": CheckboxCount,
	"chord-view": ChordView,
};
for (const [name, cls] of Object.entries(elements)) {
	if (!customElements.get(name)) customElements.define(name, cls);
}
