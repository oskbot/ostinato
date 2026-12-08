import { resolve } from "$app/paths";
import { subscribe as progressOf, reset } from "../store/progress.js";
import { subscribe as foundOf, history } from "../store/found.js";
import { chordBySlug } from "../music/library.js";
import { intervalById } from "../music/intervals.js";
import { scaleById } from "../music/scales.js";
import { ui, pageLang, named } from "../i18n/index.js";

/*
  <progress-view data-total="14"></progress-view>
  Steps done (the meter; total is the lesson count, baked in at build time so
  it shows at once) and what you've found, kept on this device, by day.
  Starts in the fresh state (0 done, nothing found yet) and fills itself in.
*/
const NAME = {
	chord: (id) => chordBySlug(id) && named(chordBySlug(id).symbol),
	interval: (id) => intervalById(id)?.name,
	scale: (id) => scaleById(id)?.name,
};
const nameOf = (x) => NAME[x.kind]?.(x.id);
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export default class ProgressView extends HTMLElement {
	connectedCallback() {
		if (this._unsub) return;
		const lang = pageLang();
		const total = Number(this.getAttribute("data-total") || 0);
		this.innerHTML = `
			<p lang="${lang}" data-ui><meter min="0" max="${total}" value="0"></meter> ${esc(ui("progress_done", { n: 0, of: total }))}</p>
			<h2 lang="${lang}" data-ui>${esc(ui("found_title"))}</h2>
			<p name="found" lang="${lang}" data-ui>${esc(ui("found_empty"))}</p>`;
		this.$meter = this.querySelector("meter");
		this.$text = this.$meter.nextSibling;
		this._unsubs = [progressOf((s) => this.renderProgress(s, total)), foundOf((s) => this.renderFound(history(s)))];
	}
	disconnectedCallback() {
		this._unsubs?.forEach((u) => u());
		this._unsubs = null;
	}
	renderProgress(progress, total) {
		const done = Object.values(progress.steps || {}).filter((s) => s?.done).length;
		this.$meter.value = done;
		this.$text.textContent = " " + ui("progress_done", { n: done, of: total });
		let over = this.querySelector('[name="over"]');
		if (done && !over) {
			over = Object.assign(document.createElement("p"), { lang: pageLang() });
			over.setAttribute("name", "over");
			over.setAttribute("data-ui", "");
			const btn = Object.assign(document.createElement("button"), { type: "button", textContent: ui("start_over") });
			btn.addEventListener("click", () => confirm(ui("forget_steps")) && reset());
			over.append(btn);
			this.append(over);
		}
	}
	renderFound(days) {
		const lang = pageLang();
		const $found = this.querySelector('[name="found"]');
		if (!days.length) {
			if ($found) $found.textContent = ui("found_empty");
			return;
		}
		const list = days
			.map(
				(d) => `
			<h3 lang="${lang}" data-ui><time datetime="${d.day}">${esc(this.dayName(d.day))}</time></h3>
			<ul lang="${lang}" data-ui>${d.items
				.filter(nameOf)
				.map((x) => `<li><a href="${esc(resolve(`/library/${x.kind}s/${x.id}`))}">${esc(nameOf(x))}</a> <small>${esc(ui(`kind_${x.kind}`))}</small></li>`)
				.join("")}</ul>`,
			)
			.join("");
		if ($found) $found.outerHTML = list;
		else this.querySelector("h2").insertAdjacentHTML("afterend", list);
	}
	dayName(day) {
		return new Date(`${day}T12:00:00`).toLocaleDateString(pageLang(), { weekday: "long", day: "numeric", month: "long", year: "numeric" });
	}
}
