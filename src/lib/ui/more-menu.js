import { hintsOn, setHints } from "../store/hints.js";
import { icon } from "./icons.js";
import { ui, pageLang } from "../i18n/index.js";

/*
  The ⋯ in an exercise's corner: the few settings that matter while you play,
  out of sight until you want them. A <details name="more"> holding a <menu>:
  - "Light the keys", the one app-wide hint switch (store/hints.js)
  - "Start again", when the exercise gives an again() (hidden until needed)
  Closes when you tap anywhere else, or press Escape.
*/
export function moreMenu({ again } = {}) {
	const $d = document.createElement("details");
	$d.setAttribute("name", "more");
	// interface words, in the page's language, even inside an English lesson
	$d.lang = pageLang();
	$d.innerHTML = `<summary aria-label="${ui("exercise_settings")}" title="${ui("exercise_settings")}">${icon("more")}</summary>
		<menu>
			<li><label><input type="checkbox" name="hints"${hintsOn() ? " checked" : ""}> ${ui("light_keys")}</label></li>
			${again ? `<li><button type="button" name="again">${ui("start_again")}</button></li>` : ""}
		</menu>`;
	const $box = $d.querySelector('[name="hints"]');
	$box.addEventListener("change", () => setHints($box.checked));
	$d.querySelector('[name="again"]')?.addEventListener("click", () => {
		$d.open = false;
		again();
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
			$box.checked = hintsOn();
			document.addEventListener("hints:change", sync);
			document.addEventListener("pointerdown", away);
			document.addEventListener("keydown", away);
		} else off();
	});
	return $d;
}
