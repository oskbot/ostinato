import { resolve } from "$app/paths";
import { subscribe, list, remove as removeFavourite } from "../store/favourites.js";
import { describe } from "../favourite.js";
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";
import { encode } from "../music/clip.js";

/*
  <favourites-list></favourites-list>
  Everything you kept, newest first: named when it has a name, on keys, ▶ to
  play, its page when it has one. Starts as the empty message (what a
  fresh visitor sees, so there's nothing to flash in); fills itself in from
  your favourites, kept on this device, once it reads them.
*/
const sketchOf = (f) => {
	const notes = f.gap ? f.notes.map((midi, i) => ({ midi, step: i * 2, len: 2 })) : f.notes.map((midi) => ({ midi, step: 0, len: 16 }));
	return resolve("/tools/sketchpad") + "#" + encode({ notes });
};

export default class FavouritesList extends HTMLElement {
	connectedCallback() {
		if (this._unsub) return;
		const lang = pageLang();
		this.innerHTML = `<p name="intro" lang="${lang}" data-ui>${ui("fav_intro")}</p><p name="list" lang="${lang}" data-ui>${ui("fav_empty")}</p>`;
		this._unsub = subscribe((s) => this.render(list(s).map(describe)));
	}
	disconnectedCallback() {
		this._unsub?.();
		this._unsub = null;
	}
	render(items) {
		const lang = pageLang();
		const $list = this.querySelector('[name="list"]') || this;
		if (!items.length) {
			$list.outerHTML = `<p name="list" lang="${lang}" data-ui>${ui("fav_empty")}</p>`;
			return;
		}
		$list.outerHTML = `<ul name="list" lang="${lang}" data-ui>${items
			.map(
				(f) => `
			<li>
				<entry-card notes="${f.notes.join(" ")}" gap="${f.gap}" label="${esc(f.title)}" sketch="${esc(sketchOf(f))}">
					${
						f.href
							? `<a href="${esc(resolve(f.href) + (f.query || ""))}"><strong>${esc(f.title)}</strong><small>${esc(f.sub)}</small><key-map notes="${f.notes.join(" ")}" labels="marked" play="none"></key-map></a>`
							: `<div><strong>${esc(f.title)}</strong><small>${esc(f.sub)}</small><key-map notes="${f.notes.join(" ")}" labels="marked" play="none"></key-map></div>`
					}
				</entry-card>
				<button type="button" name="remove" aria-label="${esc(ui("fav_remove", { name: f.title }))}" title="${esc(ui("fav_remove", { name: f.title }))}" data-id="${esc(f.id)}">${icon("trash")}</button>
			</li>`,
			)
			.join("")}</ul>`;
		this.querySelectorAll('button[name="remove"]').forEach((b) => b.addEventListener("click", () => this.remove(b.dataset.id)));
	}
	remove(id) {
		removeFavourite(id);
	}
}

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
