import { resolve } from "$app/paths";
import { subscribe } from "../store/progress.js";
import { ui } from "../i18n/index.js";

/*
  <lesson-list>
    <section>
      <h2><small>1</small> Find your way <span data-ui data-count>0 of 3</span></h2>
      <p>…</p>
      <ol><li><a href="/ex/intro/001-make-a-sound">Make a sound</a></li>…</ol>
    </section>
    …
  </lesson-list>
  The stages and steps are static (tools/gen-lesson-list.mjs writes them, so
  a fresh visitor already sees the real list, no flash); this only adds what
  your progress knows: which steps are done, which is up next, a stage's
  count and whether it's complete.
*/
export default class LessonList extends HTMLElement {
	connectedCallback() {
		if (this._unsub) return;
		this._unsub = subscribe((s) => this.render(s));
	}
	disconnectedCallback() {
		this._unsub?.();
		this._unsub = null;
	}
	render(progress) {
		// the markup's hrefs are relative (tools/gen-lesson-list.mjs climbs from
		// the page's own depth, same as every other link in a page); a.href is
		// the browser's own resolved, absolute form, so strip the site's base
		// from that instead of guessing at "./" or "../../"
		const base = new URL(resolve("/"), location.href).pathname;
		const pathOf = (a) => new URL(a.href).pathname.replace(base, "").replace(/^\//, "");
		const steps = [...this.querySelectorAll("ol a")];
		steps.forEach((a) => a.toggleAttribute("data-done", !!progress.steps?.[pathOf(a)]?.done));
		// where to pick up: the step you were on, or the one after it once it's done; nothing yet, no badge
		const i = steps.findIndex((a) => pathOf(a) === progress.last);
		const next = i < 0 ? null : steps.slice(progress.steps?.[progress.last]?.done ? i + 1 : i).find((a) => !a.hasAttribute("data-done")) || null;
		steps.forEach((a) => a.removeAttribute("data-next"));
		if (next) next.setAttribute("data-next", ui("up_next"));
		this.querySelectorAll("section:has(ol)").forEach((section) => {
			const items = [...section.querySelectorAll("ol a")];
			const done = items.filter((a) => a.hasAttribute("data-done")).length;
			const count = section.querySelector("[data-count]");
			if (count) count.textContent = ui("steps_count", { n: done, of: items.length });
			section.toggleAttribute("data-complete", done === items.length);
		});
	}
}
