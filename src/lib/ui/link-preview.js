import { ui } from "../i18n/index.js";
/*
  <link-preview></link-preview>   (one per page, anywhere)

  Wikipedia-style previews for links in running text. Hover a link with a
  mouse, or tap it on a phone, and a card shows the page's title, its keys
  and a line about it, without leaving where you are. On touch the first tap
  previews and the card's own link opens the page.

  It reads the linked page itself (any same-site page), from:
    <meta property="og:title">, else the first h1, else <title>
    <meta name="description">, else the first paragraph in <main>
    <meta name="ostinato:notes" content="C E G">   drawn with <key-map>

  Attributes: links  CSS selector for links that preview
                     (default: links in running text in <main>, not in nav or cards)
  Events out: notes:play from the card's keys, preview:open { href }
*/

// links in running text: not menus, not cards (a link holding a title or keys is already a preview)
const DEFAULT = "main :is(p, li, dd, blockquote, td, h2, h3, quest-item) a[href]:not(nav a, :has(strong, small, key-map, img))";
const cache = new Map();
const adds = (s, a) => {
	if (s.notes) return true;
	const about = s.about.toLowerCase(), link = text(a).toLowerCase();
	return about.length > 40 && !about.includes(link) && !/step \d+ of \d+/.test(about);
};

const STYLE = `
link-preview { position: fixed; z-index: 60; inset: auto 0.6rem calc(var(--dock-height, 0px) + 0.6rem); display: none; }
link-preview[open] { display: block; }
link-preview article { box-sizing: border-box; max-width: 26rem; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-3); border-radius: var(--radius, 0.8rem); background: var(--color-surface, white); color: var(--color-text, #222); border: 1px solid var(--color-border, #999); box-shadow: 0 0.4rem 2rem rgb(0 0 0 / 0.25); }
link-preview article > strong { display: block; font-size: 1.25rem; line-height: 1.2; padding-right: 2.6rem; }
link-preview article > p { margin: var(--space-2) 0 var(--space-1); font-size: 0.92rem; line-height: 1.4; }
link-preview key-map { margin: var(--space-2) 0 var(--space-1); }
link-preview footer { display: flex; justify-content: flex-end; }
link-preview footer a { display: inline-flex; align-items: center; min-height: 2.75rem; padding: 0 var(--space-4); border-radius: 99rem; font-weight: 700; text-decoration: none; background: var(--color-accent, teal); color: var(--color-on-accent, white); }
link-preview button[name="close"] { position: absolute; top: 0.4rem; right: 0.4rem; width: 2.75rem; height: 2.75rem; border: 0; border-radius: 99rem; background: none; font-size: 1.3rem; color: inherit; }
link-preview article { position: relative; }
@media (hover: hover) and (pointer: fine) {
	link-preview { inset: auto; width: min(22rem, calc(100vw - 1.2rem)); }
	link-preview button[name="close"], link-preview footer { display: none; }
}
`;

const text = (el) => el?.textContent.replace(/\s+/g, " ").trim() || "";
const clip = (s, n = 220) => (s.length > n ? s.slice(0, s.lastIndexOf(" ", n)) + "…" : s);

async function summary(href) {
	if (!cache.has(href)) {
		cache.set(
			href,
			fetch(href)
				.then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
				.then((html) => {
					const doc = new DOMParser().parseFromString(html, "text/html");
					const meta = (sel) => doc.querySelector(sel)?.getAttribute("content") || "";
					return {
						title: meta('meta[property="og:title"]') || text(doc.querySelector("main h1")) || text(doc.querySelector("title")),
						about: clip(meta('meta[name="description"]') || text(doc.querySelector("main p"))),
						notes: meta('meta[name="ostinato:notes"]'),
					};
				})
				.catch(() => null),
		);
	}
	return cache.get(href);
}

export default class LinkPreview extends HTMLElement {
	connectedCallback() {
		if (!document.getElementById("link-preview-style")) {
			const s = document.createElement("style");
			s.id = "link-preview-style";
			s.textContent = STYLE;
			document.head.append(s);
		}
		this.fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
		this.on = {
			over: (e) => this.fine && this.hover(e),
			out: (e) => this.fine && this.leave(e),
			click: (e) => this.tap(e),
			key: (e) => e.key === "Escape" && this.close(),
			nav: () => this.close(),
		};
		document.addEventListener("pointerover", this.on.over);
		document.addEventListener("pointerout", this.on.out);
		document.addEventListener("click", this.on.click, true);
		document.addEventListener("keydown", this.on.key);
		addEventListener("popstate", this.on.nav);
		// a preview open in the old language just closes; the next one is in the new
		document.addEventListener("lang:change", this.on.nav);
	}
	disconnectedCallback() {
		document.removeEventListener("pointerover", this.on.over);
		document.removeEventListener("pointerout", this.on.out);
		document.removeEventListener("click", this.on.click, true);
		document.removeEventListener("keydown", this.on.key);
		removeEventListener("popstate", this.on.nav);
		document.removeEventListener("lang:change", this.on.nav);
	}
	/** a link we preview: same site, another page, in running text */
	link(target) {
		const a = target?.closest?.("a[href]");
		if (!a || !a.matches(this.getAttribute("links") || DEFAULT)) return null;
		const url = new URL(a.href, location.href);
		if (url.origin !== location.origin || url.pathname === location.pathname || a.target) return null;
		// a list of links is navigation, not reading: the link is the whole item
		const li = a.closest("li");
		if (li && li.textContent.trim() === a.textContent.trim()) return null;
		return a;
	}
	hover(e) {
		if (this.contains(e.target)) return clearTimeout(this.timer);
		const a = this.link(e.target);
		if (!a) return;
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.show(a), 350);
	}
	leave(e) {
		if (!this.link(e.target) && !this.contains(e.target)) return;
		if (this.contains(e.relatedTarget) || this.link(e.relatedTarget) === this.anchor) return;
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.close(), 250);
	}
	tap(e) {
		if (this.contains(e.target)) {
			if (e.target.closest('[name="close"]')) this.close();
			else if (e.target.closest("footer a")) this.close();
			return;
		}
		const a = this.link(e.target);
		if (!a) return this.hasAttribute("open") && this.close();
		// with a mouse the hover already previewed; a click just goes there
		if (this.fine) return this.close();
		e.preventDefault();
		this.show(a);
	}
	async show(a) {
		this.anchor = a;
		const s = await summary(a.href);
		if (this.anchor !== a) return;
		// only when it tells you more than the link already does: keys to hear, or a real description
		if (!s || !adds(s, a)) return this.close();
		this.innerHTML = `<article>
			<strong lang="en"></strong>
			${s.notes ? `<key-map play="chord"></key-map>` : ""}
			<p lang="en"></p>
			<button name="close" aria-label="${ui("close")}">✕</button>
			<footer><a>${ui("open_page", { name: "<span lang=en></span>" })}</a></footer>
		</article>`;
		this.querySelector("strong").textContent = s.title;
		this.querySelector("p").textContent = s.about;
		this.querySelector("key-map")?.setAttribute("notes", s.notes);
		const open = this.querySelector("footer a");
		open.href = a.href;
		open.querySelector("span").textContent = s.title.split(" · ")[0];
		this.setAttribute("open", "");
		this.place(a);
		this.dispatchEvent(new CustomEvent("preview:open", { bubbles: true, detail: { href: a.href } }));
	}
	place(a) {
		// stay clear of the keyboard dock, so you can play what you're looking at
		const floor = document.querySelector("piano-app")?.getBoundingClientRect().top ?? innerHeight;
		if (!this.fine) return void (this.style.bottom = innerHeight - Math.min(floor, innerHeight) + 8 + "px");
		const r = a.getBoundingClientRect();
		const h = this.offsetHeight;
		const below = r.bottom + 8 + h < floor;
		this.style.inset = "auto";
		this.style.left = Math.max(8, Math.min(r.left, innerWidth - this.offsetWidth - 8)) + "px";
		this.style.top = (below ? r.bottom + 8 : Math.max(8, r.top - h - 8)) + "px";
	}
	close() {
		clearTimeout(this.timer);
		this.anchor = null;
		this.removeAttribute("open");
		this.removeAttribute("style");
	}
}
