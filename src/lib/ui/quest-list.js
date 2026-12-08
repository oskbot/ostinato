import { hintsOn } from "../store/hints.js";
import { ui } from "../i18n/index.js";
import { moreMenu } from "./more-menu.js";
import { MIDI_NOTES, MIDI_NOTES_MAP } from "../piano/midi-gm.js";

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
    document.addEventListener("quest:add", this._onQuestAdd, true);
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
    this.render();
  }

  disconnectedCallback() {
    document.removeEventListener("noteon", this._onNoteOn, true);
    document.removeEventListener("quest:add", this._onQuestAdd, true);
    document.removeEventListener("quest:remove", this._onQuestRemove);
    document.removeEventListener("hints:change", this._onHints);
    document.removeEventListener("quests:complete", this._onOther);
    this.showHints(null);
    this._relight?.disconnect();
  }

  attributeChangedCallback(name, oldVal, newVal) {
    if (name === "quests" && oldVal !== newVal) {
      try { this._quests = this.parseQuestsAttr(); } catch (e) {}
      this.render();
    }
  }

  set quests(qs) {
    this._quests = Array.isArray(qs) ? qs : [];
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
    if (quest.type === "pressNote") {
      let midi = q.midi;
      if (!midi && q.note) midi = parseNoteToMidi(q.note);
      quest.midi = midi;
      quest.note = q.note;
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
    if (!note || typeof note.midi !== "number") return;
    if (this.waiting) return;
    // Resolve pending pressNote quests
    let updated = false;
    const current = this.current;
    this._quests = this._quests.map((q) => {
      if (q !== current) return q;
      if (!q.done && q.type === "pressNote") {
        const midi = q.midi || (q.note ? parseNoteToMidi(q.note) : undefined);
        if (midi === note.midi) {
          updated = true;
          return { ...q, done: true };
        }
      }
      if (!q.done && q.type === "pressAnyNote") {
        updated = true;
        return { ...q, done: true };
      }
      if (!q.done && q.type === "pressNoteName") {
        const want = (q.name || q.noteName || q.note || "").toUpperCase();
        if (want && note.name && note.name.toUpperCase() === want) {
          updated = true;
          return { ...q, done: true };
        }
      }
      if (!q.done && q.type === "sequence" && Array.isArray(q.tokens) && q.tokens.length) {
        const st = this._state[q.id] || { index: 0 };
        const target = q.tokens[st.index];
        if (target && this.noteMatchesTarget(note, target)) {
          st.index += 1;
          this._state[q.id] = st;
          if (st.index >= q.tokens.length) {
            updated = true;
            return { ...q, done: true };
          }
        }
      }
      if (!q.done && q.type === "chord" && Array.isArray(q.tokens) && q.tokens.length) {
        const now = performance.now();
        const st = this._state[q.id] || { matched: Array(q.tokens.length).fill(null) };
        // Forget notes played too long ago, so a fumble or an earlier chord can't block this one
        const windowMs = q.windowMs || 1000;
        st.matched = st.matched.map((t) => (t && now - t <= windowMs ? t : null));
        // Match this note to its target (a repeated note refreshes its time)
        for (let i = 0; i < q.tokens.length; i++) {
          if (this.noteMatchesTarget(note, q.tokens[i])) {
            st.matched[i] = now;
            break;
          }
        }
        this._state[q.id] = st;
        // Check completion within window
        if (st.matched.every(Boolean)) {
          const times = st.matched;
          const span = Math.max.apply(null, times) - Math.min.apply(null, times);
          if (span <= (q.windowMs || 1000)) {
            updated = true;
            return { ...q, done: true };
          }
        }
      }
      return q;
    });
    if (updated) {
      this.dispatchEvent(new CustomEvent("quest:done", { bubbles: true, detail: { id: current.id } }));
      this.render();
      const next = this.current;
      this.say(next ? ui("quest_yes_next", { next: next.label }) : ui("quest_all_done", { n: this.quests.length }));
      if (this.complete) this.dispatchEvent(new CustomEvent("quests:complete", { bubbles: true }));
    }
  }

  /* tell a screen reader, politely, after whatever it's reading */
  say(text) {
    if (!this.$say) return;
    this.$say.textContent = "";
    requestAnimationFrame(() => (this.$say.textContent = text));
  }

  /* start the exercise over */
  again() {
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

  noteMatchesTarget(note, target) {
    if (!target) return false;
    if (target.kind === "midi") return note.midi === target.value;
    if (target.kind === "name") return (note.name || "").toUpperCase() === target.value;
    return false;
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
      this.$head.innerHTML = `<strong>${this.getAttribute("title") || ui("your_turn")}</strong> <output></output>`;
      // the settings of this exercise, folded behind ⋯ in its corner
      this.$more = moreMenu({ again: () => this.again() });
      this.$head.append(this.$more);
      this.$list = document.createElement("ol");
      // what a screen reader says as you go: unseen, spoken through the person's own reader
      this.$say = document.createElement("p");
      this.$say.setAttribute("name", "say");
      this.$say.setAttribute("role", "status");
      this.append(this.$head, this.$list, this.$say);
    }
    const current = this.current;
    const done = this.quests.filter((q) => q.done).length;
    this.$head.querySelector("output").value = ui("of", { n: done, of: this.quests.length });
    this.toggleAttribute("waiting", this.waiting);
    this.$list.replaceChildren(
      ...this.quests.map((q) => {
        const li = document.createElement("li");
        li.textContent = q.label || q.id;
        // the current step says how, in a line under it
        if (q.tip && q === current) li.append(Object.assign(document.createElement("small"), { textContent: q.tip }));
        if (q.done) li.setAttribute("done", "");
        if (q === current) li.setAttribute("current", "");
        return li;
      })
    );
    this.toggleAttribute("complete", this.complete);
    // nothing to light for "any key": no switch for it either
    this.$more.querySelector('[name="hints"]').closest("label").hidden = !this.quests.some((q) => q.type !== "pressAnyNote");
    this.$more.querySelector('[name="again"]').hidden = !done;
    this.showHints(this.hasAttribute("no-hints") ? null : current);
  }

  /* light the keys of the current quest on every keyboard on the page */
  showHints(q) {
    // a list waiting its turn leaves the keys to the one before it
    if (this.waiting) return;
    document.querySelectorAll("piano-note[quest-hint]").forEach((n) => n.removeAttribute("quest-hint"));
    if (!q) return;
    const tokens = q.tokens || (q.midi ? [{ kind: "midi", value: q.midi }] : q.name ? [{ kind: "name", value: q.name }] : []);
    if (!tokens.length) return;
    document.querySelectorAll("piano-layout").forEach((layout) => {
      const notes = [...layout.querySelectorAll("piano-note[midi]")].sort((a, b) => a.getAttribute("midi") - b.getAttribute("midi"));
      if (q.type === "pressNoteName") {
        notes.filter((n) => n.getAttribute("name")?.toUpperCase() === tokens[0].value).forEach((n) => n.setAttribute("quest-hint", ""));
        return;
      }
      // named notes: one voicing, rising from the first fitting root near the middle
      let floor = 56;
      if (notes.length && Number(notes.at(-1).getAttribute("midi")) < floor + 12) floor = Number(notes[0].getAttribute("midi"));
      for (const t of tokens) {
        const hit = notes.find((n) =>
          t.kind === "midi" ? Number(n.getAttribute("midi")) === t.value
            : n.getAttribute("name")?.toUpperCase() === t.value && Number(n.getAttribute("midi")) >= floor);
        if (!hit) continue;
        hit.setAttribute("quest-hint", "");
        if (t.kind === "name") floor = Number(hit.getAttribute("midi")) + 1;
      }
    });
  }

}

/*
  <quest-item type="chord" notes="A C E" window-ms="1200">Play A minor</quest-item>
  Declares a quest in plain HTML; the page's <quest-list> shows and checks it.
  type: pressNote (note="C4"), pressNoteName (name="C"), sequence or chord
  (notes="A C E"), pressAnyNote, text. The label is the element's text.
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
