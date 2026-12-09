/*
  <quest-practice kind="scale" id="double-harmonic" root="C"></quest-practice>

  Lives inside a <quest-list> on library entry pages (scales, chords, chord
  kinds, intervals). Reserves room for a three-button bar (Again, Loop,
  Next key) that reveals when the exercise completes with 0px layout shift.
  Adds Every root (circle of fourths, with a 12-dot ring + screen-reader
  status while on) and Up & down (for scales and intervals) to the card's
  ⋯ menu. No points, streaks or scores; the reward is the music.

  Attributes: kind ("scale" | "chord" | "interval"), id, root (default "C").
  Reflects: ready (bar visible), looping, every-root.
  Events out: notes:show { midi }, scale:root { root } (for scales).
*/
import { nextFourth, fourthsFrom, practiceQuest } from "../music/practice.js";
import { pcOf } from "../music/scales.js";
import { ui, named, pageLang } from "../i18n/index.js";
import { transport } from "../audio/transport.js";
import { scheduleNextBeat } from "../audio/phrase-player.js";

export default class QuestPractice extends HTMLElement {
	static get observedAttributes() {
		return ["kind", "id", "root"];
	}
	constructor() {
		super();
		this._loop = false;
		this._everyRoot = false;
		this._upDown = false;
		this._cycle = [];
		this._played = new Set();
		this._onComplete = () => this.onComplete();
		this._onLang = () => this.onLang();
		this._onRoot = (e) => {
			if (!e.detail?.root) return;
			if (e.detail.root !== this._root) {
				this._root = e.detail.root;
				this.applyQuest(false);
				this.render();
			}
		};
		this._onHide = () => this.stopAll();
	}
	get kind() {
		return this.getAttribute("kind") || "scale";
	}
	get entryId() {
		return this.getAttribute("id") || "";
	}
	get isSequence() {
		return this.kind === "scale" || this.kind === "interval";
	}
	connectedCallback() {
		this._list = this.closest("quest-list");
		this._root = this.getAttribute("root") || "C";
		this.build();
		if (this._list) {
			if (this._list.$list && this.previousElementSibling !== this._list.$list) this._list.$list.after(this);
			this._list.addEventListener("quests:complete", this._onComplete);
			this.mountMenu();
		}
		document.addEventListener("lang:change", this._onLang);
		document.addEventListener("names:change", this._onLang);
		document.addEventListener("scale:root", this._onRoot);
		document.addEventListener("root:change", this._onRoot);
		window.addEventListener("pagehide", this._onHide);
		this.render();
	}
	disconnectedCallback() {
		this.stopAll();
		this._list?.removeEventListener("quests:complete", this._onComplete);
		this._menuItems?.forEach((li) => li.remove());
		this._menuItems = null;
		document.removeEventListener("lang:change", this._onLang);
		document.removeEventListener("names:change", this._onLang);
		document.removeEventListener("scale:root", this._onRoot);
		document.removeEventListener("root:change", this._onRoot);
		window.removeEventListener("pagehide", this._onHide);
	}
	attributeChangedCallback(name, oldVal, newVal) {
		if (!this.isConnected || oldVal === newVal) return;
		if (name === "root" && newVal && newVal !== this._root) {
			this._root = newVal;
			this.applyQuest(false);
		}
		this.render();
	}
	build() {
		if (this.$bar) return;
		this.innerHTML = `<div name="ring" hidden>
			<span name="ring-text"></span>
			<ol name="dots" aria-hidden="true"></ol>
		</div>
		<footer name="bar">
			<button type="button" name="again"></button>
			<button type="button" name="loop" aria-pressed="false"></button>
			<button type="button" name="next-key"></button>
		</footer>
		<p name="say" role="status"></p>`;
		this.$ring = this.querySelector('[name="ring"]');
		this.$ringText = this.querySelector('[name="ring-text"]');
		this.$dots = this.querySelector('[name="dots"]');
		this.$bar = this.querySelector('footer[name="bar"]');
		this.$again = this.querySelector('button[name="again"]');
		this.$loop = this.querySelector('button[name="loop"]');
		this.$next = this.querySelector('button[name="next-key"]');
		this.$say = this.querySelector('p[name="say"]');
		this.$again.addEventListener("click", () => this.again());
		this.$loop.addEventListener("click", () => this.toggleLoop());
		this.$next.addEventListener("click", () => this.stepKey());
	}
	mountMenu() {
		const menu = this._list?.$more?.querySelector("menu");
		if (!menu || this._menuItems) return;
		this._menuItems = [];
		const addCheck = (name, checked, onChange) => {
			const li = document.createElement("li");
			li.innerHTML = `<label><input type="checkbox" name="${name}"${checked ? " checked" : ""}> <span></span></label>`;
			const input = li.querySelector("input");
			input.addEventListener("change", () => {
				if (this._list?.$more) this._list.$more.open = false;
				onChange(input.checked);
			});
			menu.append(li);
			this._menuItems.push(li);
			return { li, input, label: li.querySelector("span") };
		};
		this._mEvery = addCheck("every-root", this._everyRoot, (on) => this.toggleEveryRoot(on));
		if (this.isSequence) this._mUpDown = addCheck("up-down", this._upDown, (on) => this.toggleUpDown(on));
	}
	labelFor(q) {
		const notes = q.display.map((n) => named(n)).join(" ");
		if (this.kind === "scale") {
			const scale = `${named(q.root)} ${q.scaleName}`;
			return ui(q.upDown ? "quest_scale_up_down" : "quest_scale_up", { scale, notes });
		}
		if (this.kind === "chord") {
			return ui("quest_chord_named", { chord: named(q.symbol), notes });
		}
		return ui(q.upDown ? "quest_interval_up_down" : "quest_interval_from", { root: named(q.root), notes });
	}
	applyQuest(showDock = true) {
		if (!this._list) return;
		const q = practiceQuest({ kind: this.kind, id: this.entryId, root: this._root, upDown: this._upDown });
		if (!q) return;
		this._list.quests = [{ ...q, label: this.labelFor(q) }];
		if (showDock && q.midi?.length) document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: q.midi } }));
	}
	setRoot(root, notify = true) {
		this._root = root;
		this.applyQuest(true);
		if (notify) {
			document.dispatchEvent(new CustomEvent("root:change", { detail: { root } }));
			if (this.kind === "scale") document.dispatchEvent(new CustomEvent("scale:root", { detail: { root } }));
		}
		this.render();
	}
	clearPending() {
		this._cancel?.();
		this._cancel = null;
	}
	again() {
		this.clearPending();
		this._list?.again();
		this.render();
	}
	toggleLoop() {
		this.clearPending();
		this._loop = !this._loop;
		if (this._loop && this._list?.complete) this._list.again();
		this.render();
		this.say(ui(this._loop ? "practice_loop_on" : "practice_loop_off"));
	}
	toggleEveryRoot(on) {
		this.clearPending();
		this._everyRoot = !!on;
		if (this._mEvery) this._mEvery.input.checked = this._everyRoot;
		if (this._everyRoot) {
			this._cycle = fourthsFrom(this._root);
			this._played = new Set();
			if (this._list?.complete) {
				this._played.add(pcOf(this._root));
				this.setRoot(this._cycle[1]);
			} else {
				this.applyQuest(true);
				this.render();
			}
			this.announceKey();
		} else {
			this.render();
		}
	}
	toggleUpDown(on) {
		this.clearPending();
		this._upDown = !!on;
		if (this._mUpDown) this._mUpDown.input.checked = this._upDown;
		this.applyQuest(false);
		this.render();
	}
	stepKey() {
		this.clearPending();
		const next = nextFourth(this._root);
		this.setRoot(next);
		if (this._everyRoot) this.announceKey();
		else this.say(ui("practice_key_now", { key: named(next) }));
	}
	onComplete() {
		this.clearPending();
		if (this._everyRoot) {
			this._played.add(pcOf(this._root));
			const doneAll = this._cycle.every((r) => this._played.has(pcOf(r)));
			if (doneAll) {
				this.render();
				this.say(ui("practice_all_12"));
				if (this._loop) {
					this._cancel = scheduleNextBeat(transport, () => {
						if (!this.isConnected || !this._loop || !this._everyRoot) return;
						this._played = new Set();
						this.setRoot(this._cycle[0]);
						this.announceKey();
					});
				}
				return;
			}
			const next = this._cycle.find((r) => !this._played.has(pcOf(r)));
			this.render();
			this._cancel = scheduleNextBeat(transport, () => {
				if (!this.isConnected || !this._everyRoot) return;
				this.setRoot(next);
				this.announceKey();
			});
			return;
		}
		this.render();
		if (this._loop) {
			this._cancel = scheduleNextBeat(transport, () => {
				if (!this.isConnected || !this._loop) return;
				this._list?.again();
				this.render();
			});
		}
	}
	stopAll() {
		this.clearPending();
		this._loop = false;
		this._everyRoot = false;
		if (this._mEvery) this._mEvery.input.checked = false;
		this.removeAttribute("looping");
		this.removeAttribute("every-root");
	}
	onLang() {
		if (!this.isConnected) return;
		if (this._list?.quests?.length === 1 && (this._everyRoot || this._upDown || this._root !== this.getAttribute("root"))) {
			const done = this._list.complete;
			this.applyQuest(false);
			if (done) this._list.markDone(this._list.quests[0]?.id);
		}
		this.render();
	}
	announceKey() {
		if (!this._everyRoot || !this._cycle.length) return;
		const i = this._cycle.findIndex((r) => pcOf(r) === pcOf(this._root));
		const n = i < 0 ? 1 : i + 1;
		this.say(ui("practice_key_of", { n, of: 12, key: named(this._root) }));
	}
	render() {
		if (!this.$bar) return;
		this.lang = pageLang();
		const showBar = !!(this._list?.complete || this._loop || this._everyRoot);
		this.toggleAttribute("ready", showBar);
		this.toggleAttribute("looping", this._loop);
		this.toggleAttribute("every-root", this._everyRoot);
		this.$again.textContent = ui("practice_again");
		this.$loop.textContent = this._loop ? ui("practice_stop_loop") : ui("practice_loop");
		this.$loop.setAttribute("aria-pressed", String(this._loop));
		this.$next.textContent = ui("practice_next_key");
		if (this._mEvery) this._mEvery.label.textContent = ui("practice_every_root");
		if (this._mUpDown) this._mUpDown.label.textContent = ui("scale_up_down");
		this.$ring.hidden = !this._everyRoot;
		if (this._everyRoot && this._cycle.length) {
			const curPc = pcOf(this._root);
			const idx = Math.max(0, this._cycle.findIndex((r) => pcOf(r) === curPc));
			this.$ringText.textContent = ui("practice_key_of", { n: idx + 1, of: 12, key: named(this._root) });
			this.$dots.innerHTML = this._cycle
				.map((r) => {
					const pc = pcOf(r);
					const state = this._played.has(pc) ? "done" : pc === curPc ? "now" : "todo";
					return `<li data-state="${state}"></li>`;
				})
				.join("");
		}
	}
	say(text) {
		if (!this.$say) return;
		this.$say.textContent = "";
		requestAnimationFrame(() => (this.$say.textContent = text));
	}
}
