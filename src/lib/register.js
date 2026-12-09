// Defines every custom element. Imported from hooks.client.js, so they exist
// before the page hydrates. Plugins load first so devices are registered before
// the dock mounts; quest-list before quest-item, so it hears them.
import "./plugins/index.js";
import "./piano/index.js";
import QuestList, { QuestItem } from "./ui/quest-list.js";
import QuestPractice from "./ui/quest-practice.js";
import JamBand from "./ui/jam-band.js";
import BandIntro from "./ui/band-intro.js";
import ChordView from "./ui/chord-view.js";
import ToneShift from "./ui/tone-shift.js";
import KeyMap from "./ui/key-map.js";
import ChordShapes from "./ui/chord-shapes.js";
import StepGrid from "./ui/step-grid.js";
import BeatTap from "./ui/beat-tap.js";
import PianoRoll from "./ui/piano-roll.js";
import NoteView from "./ui/note-view.js";
import ScaleView from "./ui/scale-view.js";
import ScaleChords from "./ui/scale-chords.js";
import LinkPreview from "./ui/link-preview.js";
import EarQuiz from "./ui/ear-quiz.js";
import GmSounds from "./ui/gm-sounds.js";
import KeyShortcuts from "./ui/key-shortcuts.js";
import InputPick from "./ui/input-pick.js";
import AiChat from "./ui/ai-chat.js";
import EntryCard from "./ui/entry-card.js";
import SketchPad from "./ui/sketch-pad.js";
import KeepList from "./ui/keep-list.js";
import NoteFall from "./ui/note-fall.js";
import NoteScratch from "./ui/note-scratch.js";
import FavouritesList from "./ui/favourites-list.js";
import RecordingList from "./ui/recording-list.js";
import LoopToggle from "./ui/loop-toggle.js";
import ViewPick from "./ui/view-pick.js";
import NoteTrail from "./ui/note-trail.js";
import ScratchLoop from "./ui/scratch-loop.js";
import ProgressView from "./ui/progress-view.js";
import LessonList from "./ui/lesson-list.js";
import DevicePanel from "./ui/device-panel.js";
import DeviceParams from "./ui/device-params.js";

const elements = {
	"quest-list": QuestList,
	"quest-item": QuestItem,
	"quest-practice": QuestPractice,
	"jam-band": JamBand,
	"band-intro": BandIntro,
	"chord-view": ChordView,
	"ear-quiz": EarQuiz,
	"key-map": KeyMap,
	"chord-shapes": ChordShapes,
	"tone-shift": ToneShift,
	"scale-view": ScaleView,
	"scale-chords": ScaleChords,
	"link-preview": LinkPreview,
	"gm-sounds": GmSounds,
	"step-grid": StepGrid,
	"beat-tap": BeatTap,
	"piano-roll": PianoRoll,
	"note-view": NoteView,
	"key-shortcuts": KeyShortcuts,
	"input-pick": InputPick,
	"ai-chat": AiChat,
	"entry-card": EntryCard,
	"sketch-pad": SketchPad,
	"keep-list": KeepList,
	"note-fall": NoteFall,
	"note-scratch": NoteScratch,
	"favourites-list": FavouritesList,
	"recording-list": RecordingList,
	"loop-toggle": LoopToggle,
	"view-pick": ViewPick,
	"note-trail": NoteTrail,
	"scratch-loop": ScratchLoop,
	"progress-view": ProgressView,
	"lesson-list": LessonList,
	"device-panel": DevicePanel,
	"device-params": DeviceParams,
};
for (const [name, cls] of Object.entries(elements)) {
	if (!customElements.get(name)) customElements.define(name, cls);
}
