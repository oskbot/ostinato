import { hintsOn, setHints } from "../store/hints.js";
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";

/*
  The ⋯ in an exercise's corner: the few settings that matter while you play,
  out of sight until you want them. A <details name="more"> holding a <menu>:
  - "Light the keys", the one app-wide hint switch (store/hints.js)
  - "Back a step" and "Start again", when the exercise gives a back() and an again() (hidden until needed)
  Closes when you tap anywhere else, or press Escape.
*/
/*
  open where it fits: up by default (exercises sit right above the keys), down when
  the room above, under the bar or the page's top edge, is too small; reflects down
*/
const scroller = (el) => {
	for (let p = el.parentElement; p; p = p.parentElement) if (/(auto|scroll)/.test(getComputedStyle(p).overflowY)) return p;
	return null;
};
export function place($d) {
	$d.removeAttribute("down");
	const menu = $d.querySelector("menu");
	if (!menu) return;
	const r = $d.getBoundingClientRect();
	const h = menu.offsetHeight + 8;
	const top = Math.max(0, scroller($d)?.getBoundingClientRect().top ?? 0);
	const dock = document.querySelector("piano-app");
	const bottom = Math.min(innerHeight, dock && dock.offsetHeight ? dock.getBoundingClientRect().top : innerHeight);
	const above = r.top - top;
	const below = bottom - r.bottom;
	if (above < h && below > above) $d.setAttribute("down", "");
}

export function moreMenu({ again, back } = {}) {
	const $d = document.createElement("details");
	$d.setAttribute("name", "more");
	// interface words, in the page's language, even inside an English lesson
	$d.lang = pageLang();
	$d.innerHTML = `<summary aria-label="${ui("exercise_settings")}" title="${ui("exercise_settings")}">${icon("more")}</summary>
		<menu>
			<li><label><input type="checkbox" name="hints"${hintsOn() ? " checked" : ""}> ${ui("light_keys")}</label></li>
			${back ? `<li><button type="button" name="back">${ui("back_step")}</button></li>` : ""}
			${again ? `<li><button type="button" name="again">${ui("start_again")}</button></li>` : ""}
		</menu>`;
	const $box = $d.querySelector('[name="hints"]');
	$box.addEventListener("change", () => setHints($box.checked));
	$d.querySelector('[name="again"]')?.addEventListener("click", () => {
		$d.open = false;
		again();
	});
	$d.querySelector('[name="back"]')?.addEventListener("click", () => {
		$d.open = false;
		back();
	});
	const sync = (e) => ($box.checked = e.detail.on);
	const away = (e) => {
		if (!$d.isConnected) return off();
		if (e.type === "keydown" ? e.key === "Escape" : !$d.contains(e.target)) $d.open = false;
	};
	const off = () => {
		document.removeEventListener("hints:change", sync);
		document.removeEventListener("pointerdown", away);
		document.removeEventListener("keydown", away);
	};
	$d.addEventListener("toggle", () => {
		if ($d.open) {
			place($d);
			$box.checked = hintsOn();
			document.addEventListener("hints:change", sync);
			document.addEventListener("pointerdown", away);
			document.addEventListener("keydown", away);
		} else off();
	});
	return $d;
}
