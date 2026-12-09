import { hintsOn } from "../store/hints.js";
import { ui, pageLang } from "../i18n/index.js";
import { moreMenu } from "./more-menu.js";
import { MIDI_NOTES } from "../piano/midi-gm.js";
import { listen, hear, check, gateOpen, BEAT_MS, lights } from "./quest-match.js";
import { deviceParam } from "../store/devices.js";
import { icon } from "./icons.js";


/*
  <quest-list quests='[
    {"id":"press-c1", "type":"pressNote", "note":"C1", "label":"Press C1"}
  ]'></quest-list>

  Supported quest types (initial):
  - pressNote: { id, label, midi?: number, note?: "C1" }
*/

const parseNoteToMidi = (noteStr) => {
  if (typeof noteStr !== "string") return undefined;
  // e.g., "C#4" or "C4"
  const m = noteStr.match(/^([A-G])(#?)(-?\d{1,2})$/i);
  if (!m) return undefined;
  const name = m[1].toUpperCase() + (m[2] || "");
  const octave = parseInt(m[3], 10);
  const list = MIDI_NOTES[name];
  if (!list || typeof octave !== "number") return undefined;
  const midi = list[octave];
  return midi;
};

const normalizeTarget = (token) => {
  if (typeof token === "number") return { kind: "midi", value: token };
  if (typeof token === "string") {
    const midi = parseNoteToMidi(token);
    if (typeof midi === "number") return { kind: "midi", value: midi };
    // treat as note name any-octave
    return { kind: "name", value: token.toUpperCase() };
  }
  if (token && token.note) {
    const midi = parseNoteToMidi(token.note);
    if (typeof midi === "number") return { kind: "midi", value: midi };
  }
  if (token && token.name) return { kind: "name", value: String(token.name).toUpperCase() };
  return null;
};

export default class QuestList extends HTMLElement {
  static get observedAttributes() {
    return ["quests"];
  }

  constructor() {
    super();
    this._quests = [];
    this._onNoteOn = this.onNoteOn.bind(this);
    this._onQuestAdd = this.onQuestAdd.bind(this);
    this._onQuestRemove = (e) => {
      if (!this._quests.some((q) => q.from === e.detail?.from)) return;
      this._quests = this._quests.filter((q) => q.from !== e.detail.from);
      this._state = {};
      this.render();
    };
    this._state = {};
    this._hands = listen();
    this._onHints = (e) => {
      this.toggleAttribute("no-hints", !e.detail.on);
      this.showHints(e.detail.on ? this.current : null);
    };
  }

  connectedCallback() {
    try { this._quests = this.parseQuestsAttr(); } catch (e) {}
    // pick up <quest-item>s already on the page (they also announce themselves)
    // only this page's: while pages swap, the old one is still in the document
    this.scope().querySelectorAll("quest-item").forEach((item) => this.owns(item) && this.addQuest({ ...QuestItem.read(item), from: item }));
    document.addEventListener("noteon", this._onNoteOn, true);
    document.addEventListener("noteoff", this._onNoteOn, true);
    document.addEventListener("quest:add", this._onQuestAdd, true);
    this._onStudio ??= (e) => this.onStudio(e);
    document.addEventListener("studio:do", this._onStudio);
    document.addEventListener("quest:remove", this._onQuestRemove);
    document.addEventListener("hints:change", this._onHints);
    // the exercise before this one finished: it's our turn
    this._onOther = (e) => e.target !== this && this.hasAttribute("waiting") && !this.waiting && this.render();
    document.addEventListener("quests:complete", this._onOther);
    if (!this.hasAttribute("no-hints") && !hintsOn()) this.setAttribute("no-hints", "");
    this._relight = new MutationObserver(() => {
      if (this._relighting) return;
      this._relighting = true;
      requestAnimationFrame(() => { this._relighting = false; this.showHints(this.hasAttribute("no-hints") ? null : this.current); });
    });
    this._relight.observe(document.body, { childList: true, subtree: true });
    // a new width can wrap the steps differently: measure again
    this._resize = new ResizeObserver(() => this.$list && this.$list.clientWidth !== this._w && this.render());
    this._resize.observe(this);
    this.render();
  }

  disconnectedCallback() {
    document.removeEventListener("noteon", this._onNoteOn, true);
    document.removeEventListener("noteoff", this._onNoteOn, true);
    clearTimeout(this._beat);
    document.removeEventListener("quest:add", this._onQuestAdd, true);
    document.removeEventListener("studio:do", this._onStudio);
    document.removeEventListener("quest:remove", this._onQuestRemove);
    document.removeEventListener("hints:change", this._onHints);
    document.removeEventListener("quests:complete", this._onOther);
    this.showHints(null);
    this._relight?.disconnect();
    this._resize?.disconnect();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (name === "quests" && oldVal !== newVal) {
      try { this._quests = this.parseQuestsAttr(); } catch (e) {}
      this.render();
    }
  }

  set quests(qs) {
    clearTimeout(this._beat);
    this._shown = null;
    this._state = {};
    this._quests = Array.isArray(qs) ? qs.map((q) => (q.tokens ? q : this.normalizeQuest(q))) : [];
    this.render();
  }

  get quests() {
    return this._quests || [];
  }

  parseQuestsAttr() {
    const raw = this.getAttribute("quests");
    if (!raw) return [];
    const qs = JSON.parse(raw);
    return qs.map((q) => this.normalizeQuest(q));
  }

  normalizeQuest(q) {
    const quest = { id: q.id || crypto.randomUUID(), type: q.type || "pressNote", label: q.label || "" };
    if (q.from) quest.from = q.from;
    if (q.tip) quest.tip = q.tip;
    if (q.param) Object.assign(quest, { param: q.param, min: q.min, max: q.max });
    if (quest.type === "pressNote") {
      let midi = q.midi;
      if (!midi && q.note) midi = parseNoteToMidi(q.note);
      quest.midi = midi;
      quest.note = q.note;
    }
    if (quest.type === "studio") {
      quest.do = String(q.do || "").split(/\s+/).filter(Boolean);
      quest.drums = !!q.drums;
      quest.tracks = Number(q.tracks) || 0;
    }
    if (quest.type === "pressNoteName") {
      quest.name = (q.name || q.noteName || q.note || "").toUpperCase();
    }
    if (quest.type === "sequence") {
      const tokens = Array.isArray(q.notes) ? q.notes.map(normalizeTarget).filter(Boolean) : [];
      quest.tokens = tokens;
    }
    if (quest.type === "chord") {
      const tokens = Array.isArray(q.notes) ? q.notes.map(normalizeTarget).filter(Boolean) : [];
      quest.tokens = tokens;
      quest.windowMs = Number(q.windowMs || 1000);
    }
    quest.done = !!q.done;
    return quest;
  }

  markDone(id) {
    const qs = this.quests.map((q) => (q.id === id ? { ...q, done: true } : q));
    this._quests = qs;
    this.render();
  }

  onNoteOn(ev) {
    // ev.detail contains { name, octave, midi, ... }
    const note = ev.detail || {};
    if (note.demo) return; // the page playing it for you does not count
    if (typeof note.midi !== "number") return;
    const now = performance.now();
    hear(this._hands, ev.type, note, now);
    if (ev.type !== "noteon" || this.waiting || this._shown) return;
    const current = this.current;
    if (!current || !gateOpen(current, deviceParam)) return;
    const was = this._state[current.id]?.index;
    const { done, progress } = check(current, this._state[current.id], note, this._hands, now);
    this._state[current.id] = progress;
    if (!done) return void (progress.index !== was && !this.hasAttribute("no-hints") && this.showHints(current));
    this.finish(current);
  }

  /* a studio quest: done when the thing it asks for happens (studio:do from the tools, src/lib/studio.js), never by reading */
  onStudio(ev) {
    const d = ev.detail || {};
    if (this.waiting || this._shown) return;
    const q = this.current;
    if (!q || q.type !== "studio" || !q.do.includes(d.action)) return;
    if (q.drums && !d.drums) return;
    if (q.tracks && !(d.tracks >= q.tracks)) return;
    this.finish(q);
  }

  finish(current) {
    this._quests = this._quests.map((q) => (q === current ? { ...q, done: true } : q));
    this.dispatchEvent(new CustomEvent("quest:done", { bubbles: true, detail: { id: current.id } }));
    const next = this.current;
    this.say(next ? ui("quest_yes_next", { next: next.label }) : ui("quest_all_done", { n: this.quests.length }) + (this.getAttribute("after") ? " " + this.getAttribute("after") : ""));
    // the step you just did stays up, ticked, for a beat before the next one comes (and listens)
    if (next) {
      this._shown = current.id;
      clearTimeout(this._beat);
      this._beat = setTimeout(() => ((this._shown = null), this.render()), BEAT_MS);
    }
    this.render();
    if (this.complete) {
      this.dispatchEvent(new CustomEvent("quests:complete", { bubbles: true }));
      this.playThen();
    }
  }

  /* a step ends on music: then="57 60 64" (midi, then-gap ms apart) plays on the keys a beat after the last quest */
  playThen() {
    const midi = (this.getAttribute("then") || "").split(/[\s,]+/).map(Number).filter((n) => n > 0);
    if (!midi.length) return;
    const detail = { midi, gap: Number(this.getAttribute("then-gap")) || 0, duration: 1600 };
    setTimeout(() => this.isConnected && document.dispatchEvent(new CustomEvent("notes:play", { detail })), BEAT_MS);
  }

  /* undo the last step done: it is the current one again */
  back() {
    const last = this._quests.findLast((q) => q.done);
    if (!last) return;
    clearTimeout(this._beat);
    this._shown = null;
    this._state = {};
    this._quests = this._quests.map((q) => (q === last ? { ...q, done: false } : q));
    this.render();
    this.say(ui("quest_back", { next: last.label }));
  }

  /* tell a screen reader, politely, after whatever it's reading */
  say(text) {
    if (!this.$say) return;
    this.$say.textContent = "";
    requestAnimationFrame(() => (this.$say.textContent = text));
  }

  /* start the exercise over */
  again() {
    clearTimeout(this._beat);
    this._shown = null;
    this._state = {};
    this._quests = this._quests.map((q) => ({ ...q, done: false }));
    this.render();
    if (this.current) this.say(ui("quest_from_start", { next: this.current.label }));
  }

  get current() {
    return this._quests.find((q) => !q.done);
  }
  get complete() {
    return this._quests.length > 0 && this._quests.every((q) => q.done);
  }

  /* an item inside a list is that list's; one outside any list is the page's */
  owns(item) {
    const list = item.closest?.("quest-list");
    return !list || list === this;
  }

  /* with more than one exercise on a page, they come in turn: a later one
     waits (no lit keys, no listening) until the ones before it are done */
  get waiting() {
    const lists = [...this.scope().querySelectorAll("quest-list")];
    return lists.slice(0, lists.indexOf(this)).some((l) => !l.complete);
  }

  /* the page this list belongs to */
  scope() {
    return this.closest("#content, article, main") || document;
  }

  onQuestAdd(ev) {
    const from = ev.detail?.from;
    if (from && (!this.scope().contains(from) || !this.owns(from))) return;
    this.addQuest(ev.detail || {});
    this.render();
  }

  addQuest(q) {
    const nq = this.normalizeQuest(q);
    // If already present, replace; else add
    const idx = this._quests.findIndex((x) => x.id === nq.id);
    if (idx >= 0) {
      this._quests[idx] = { ...this._quests[idx], ...nq };
    } else {
      this._quests.push(nq);
    }
  }

  render() {
    // quests whose <quest-item> left with the last page are not ours
    this._quests = this._quests.filter((q) => !q.from || q.from.isConnected);
    // render into our own parts, leaving any <quest-item> children in place
    if (!this.$list) {
      this.$head = document.createElement("header");
      // the interface in the page's language; the steps themselves are lesson text, English
      this.$head.lang = pageLang();
      this.$head.innerHTML = `<strong>${this.getAttribute("title") || ui("your_turn")}</strong> <output></output>`;
      // the settings of this exercise, folded behind ⋯ in its corner
      this.$more = moreMenu({ again: () => this.again(), back: () => this.back() });
      this.$head.append(this.$more);
      this.$list = document.createElement("ol");
      // compact (a one-line card over a tool): the step's tip unfolds on a tap
      this.$list.addEventListener("click", (e) => this.hasAttribute("compact") && e.target.closest("li[current]") && this.toggleAttribute("open"));
      // what a screen reader says as you go: unseen, spoken through the person's own reader
      this.$say = document.createElement("p");
      this.$say.setAttribute("name", "say");
      this.$say.setAttribute("role", "status");
      this.$say.lang = pageLang();
      this.append(this.$head, this.$list, this.$say);
      const p = this.querySelector("quest-practice");
      if (p) this.$list.after(p);
    }
    // for a beat after a step is done, it stays up instead of the next one
    const current = this._shown ? this.quests.find((q) => q.id === this._shown) : this.current;
    const done = this.quests.filter((q) => q.done).length;
    this.$head.querySelector("output").value = ui("of", { n: done, of: this.quests.length });
    // one step: nothing to count
    this.$head.querySelector("output").hidden = this.quests.length < 2;
    this.toggleAttribute("waiting", this.waiting);
    this.reserve();
    this.$list.replaceChildren(...this.items(current));
    // all done: the card says what that was (after="…"), words that are only true now
    if (this.complete && !current && this.getAttribute("after")) this.$list.prepend(this.afterItem());
    this.toggleAttribute("complete", this.complete);
    // nothing to light for "any key": no switch for it either
    this.$more.querySelector('[name="hints"]').closest("label").hidden = !this.quests.some((q) => q.type !== "pressAnyNote");
    this.$more.querySelector('[name="again"]').hidden = !done;
    // nothing in the menu: no ⋯ to open it
    this.$more.hidden = !done && this.$more.querySelector('[name="hints"]').closest("label").hidden;
    this.$more.querySelector('[name="back"]').hidden = !done;
    this.showHints(this.hasAttribute("no-hints") ? null : current);
  }

  /* the steps as list items, with this one current */
  items(current) {
    return this.quests.flatMap((q) => {
      const li = document.createElement("li");
      li.textContent = q.label || q.id;
      // the current step says how, in a line under it
      if (q.tip && q === current && !q.done) li.append(Object.assign(document.createElement("small"), { textContent: q.tip }));
      if (q.tip) li.setAttribute("tip", "");
      if (q.done) li.setAttribute("done", "");
      if (q === current) li.setAttribute("current", "");
      // the step now is the words on top, and a dot in its place in the row: a dot per step
      if (q === current && this.quests.length > 1) {
        const dot = document.createElement("li");
        dot.setAttribute("now", "");
        dot.setAttribute("aria-hidden", "true");
        if (q.done) dot.setAttribute("done", "");
        return [li, dot];
      }
      return li;
    });
  }

  afterItem() {
    const li = document.createElement("li");
    li.textContent = this.getAttribute("after");
    li.setAttribute("current", "");
    li.setAttribute("after", "");
    return li;
  }

  /* room for the tallest step, so the card keeps its size (and Next its place) from step to step:
     each step is laid out once as the current one and measured, again when the width changes */
  reserve() {
    const w = this.$list.clientWidth;
    const key = this.quests.map((q) => q.id + q.label + q.tip).join() + (this.getAttribute("after") || "");
    if (!w || (w === this._w && key === this._reserved)) return;
    this._w = w;
    this._reserved = key;
    this.setAttribute("measuring", "");
    let h = 0;
    for (const q of this.quests) {
      this.$list.replaceChildren(...this.items(q));
      h = Math.max(h, this.$list.getBoundingClientRect().height);
    }
    if (this.getAttribute("after")) {
      this.$list.replaceChildren(this.afterItem(), ...this.items(null));
      h = Math.max(h, this.$list.getBoundingClientRect().height);
    }
    this.removeAttribute("measuring");
    this.style.setProperty("--steps-h", h + "px");
  }

  /* light the keys of the current quest on every keyboard on the page */
  showHints(q) {
    // a list waiting its turn leaves the keys to the one before it
    if (this.waiting) return;
    document.querySelectorAll("piano-note[quest-hint]").forEach((n) => n.removeAttribute("quest-hint"));
    // nothing lit while a finished step has its beat
    if (!q || this._shown) return;
    // one voicing near the middle; a sequence only what's still to play (quest-match.js lights)
    const index = this._state[q.id]?.index || 0;
    document.querySelectorAll("piano-layout").forEach((layout) => {
      const keys = [...layout.querySelectorAll("piano-note[midi]")];
      const lit = lights(q, keys.map((n) => ({ midi: Number(n.getAttribute("midi")), name: n.getAttribute("name") })), index);
      keys.forEach((n) => lit.includes(Number(n.getAttribute("midi"))) && n.setAttribute("quest-hint", ""));
    });
  }

}

/*
  <quest-item type="chord" notes="A C E" window-ms="1200">Play A minor</quest-item>
  Declares a quest in plain HTML; the page's <quest-list> shows and checks it.
  type: pressNote (note="C4"), pressNoteName (name="C"), sequence or chord
  (notes="A C E"), pressAnyNote, text, or studio: do="loop" (or layer, track, play,
  share, save-midi, save-audio; several, any of them) done when that happens in the
  studio (studio:do, src/lib/studio.js); drums: a kit track; tracks="3": at least that many. The label is the element's text.
  param="reverb.amount" with min and/or max (the device's own range): the
  notes count only while that knob is turned that far.
*/
export class QuestItem extends HTMLElement {
  // works on a not-yet-upgraded element too
  static read(el) {
    const a = (n) => el.getAttribute(n);
    const label = a("label") || el.textContent.trim();
    const quest = { id: a("quest-id") || label, type: a("type") || "pressNote", label };
    if (a("notes")) quest.notes = a("notes").split(/[\s,]+/).filter(Boolean);
    if (a("note")) quest.note = a("note");
    if (a("name")) quest.name = a("name");
    if (a("tip")) quest.tip = a("tip");
    if (a("window-ms")) quest.windowMs = Number(a("window-ms"));
    if (a("param")) quest.param = a("param");
    if (a("min")) quest.min = Number(a("min"));
    if (a("max")) quest.max = Number(a("max"));
    if (a("do")) quest.do = a("do");
    if (el.hasAttribute("drums")) quest.drums = true;
    if (a("tracks")) quest.tracks = Number(a("tracks"));
    return quest;
  }
  get quest() {
    return QuestItem.read(this);
  }
  connectedCallback() {
    this.hidden = true;
    document.dispatchEvent(new CustomEvent("quest:add", { detail: { ...this.quest, from: this } }));
  }
  // leaving with its page: the list lets go of it
  disconnectedCallback() {
    document.dispatchEvent(new CustomEvent("quest:remove", { detail: { from: this } }));
  }
}
