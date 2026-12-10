// WCAG AA contrast of every visible text, in light and dark: 4.5:1, or 3:1 for large text
// (24px, or 18.7px bold). Text is text nodes, an input's value or placeholder, a select's
// choice. The background is what's painted under the text's middle (elementsFromPoint,
// alpha blended), so a label laid over a key counts the key; an inset box-shadow under it
// counts too, and a gradient by each of its stop colours: the worst wins. Disabled controls are
// exempt, as WCAG says. Transitions and animations are switched off first, so nothing is read
// mid-fade. Text over a picture (url()) can't be judged: it's a fault, "unchecked". The dock's key letters are checked lit too: quest, band (now,
// next, bass), pressed and done. Each line prints once, with how many pages show it.
// Usage: node tools/contrast.mjs <base-url> [routes: - (every page in build/) or "/,docs"] [modes, default light,dark]
//        node tools/contrast.mjs test   (planted good, bad and unchecked text in both modes: must all be judged right)
// Exit 1 on any fault, unchecked text included.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { chrome } from "./chrome.mjs";
const [given, which = "-", modes = "light,dark"] = process.argv.slice(2);
const selftest = given === "test";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const probe = `(async () => {
  document.head.insertAdjacentHTML("beforeend", "<style>*, *::before, *::after { pointer-events: auto !important; transition: none !important; animation: none !important }</style>");
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const rgba = (s) => { const m = s.match(/[\\d.]+/g)?.map(Number) || [0, 0, 0, 0]; return s.startsWith("color(srgb") ? [m[0] * 255, m[1] * 255, m[2] * 255, m[3] ?? 1] : [m[0], m[1], m[2], m[3] ?? 1]; };
  const over = (top, under) => { const a = top[3]; return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1); };
  const lum = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const hex = (c) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  const name = (e) => { const p = []; for (let x = e; x && x !== document.body && p.length < 3; x = x.parentElement) { const n = x.getAttribute("name"); p.unshift(x.tagName.toLowerCase() + (x.id ? "#" + x.id : "") + (n ? "[name=" + n + "]" : "")); } return p.join(" > "); };
  const page = rgba(getComputedStyle(document.documentElement).backgroundColor);
  const canvas = page[3] ? page : matchMedia("(prefers-color-scheme: dark)").matches ? [18, 18, 18, 1] : [255, 255, 255, 1];
  const opacity = (e) => { let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o; };
  // what's painted under the point: the element's own stack, from it down, blended bottom up
  const under = (e, x, y) => {
    const stack = document.elementsFromPoint(x, y), at = stack.findIndex((s) => s === e || e.contains(s));
    if (at < 0) return null; // covered by something else, or clipped away
    const layers = [], shadows = [];
    for (const s of stack.slice(at)) {
      const cs = getComputedStyle(s), o = opacity(s);
      // a gradient is judged by its stop colours, each one in turn (the worst wins); a picture can't be
      if (cs.backgroundImage !== "none") {
        if (/url\\(/.test(cs.backgroundImage)) return "image";
        const stops = cs.backgroundImage.match(/rgba?\\([^)]*\\)|color\\([^)]*\\)/g)?.map(rgba).map((c) => (c[3] *= o, c)).filter((c) => c[3]);
        if (stops?.length) layers.push(stops);
      }
      const c = rgba(cs.backgroundColor); c[3] *= o;
      // an inset shadow counts only where it paints: outside the padding box moved by its offset, shrunk by its spread (and half its blur)
      for (const m of cs.boxShadow.matchAll(/(rgba?\\([^)]*\\)|color\\([^)]*\\)) (-?[\\d.]+)px (-?[\\d.]+)px ([\\d.]+)px (-?[\\d.]+)px inset/g)) {
        const b = s.getBoundingClientRect(), [ox, oy, blur, spread] = m.slice(2).map(Number), k = spread + blur / 2;
        const l = b.left + parseFloat(cs.borderLeftWidth) + ox + k, r = b.right - parseFloat(cs.borderRightWidth) + ox - k, t = b.top + parseFloat(cs.borderTopWidth) + oy + k, bt = b.bottom - parseFloat(cs.borderBottomWidth) + oy - k;
        if (x < l || x > r || y < t || y > bt) shadows.push(rgba(m[1]));
      }
      if (c[3]) layers.push([c]);
      if (c[3] >= 1) break;
    }
    // every way the layers can stack, bottom up: a gradient's layer stands for each of its stops, or none of it
    let bgs = [canvas];
    for (const l of layers.reverse()) bgs = l.length === 1 ? bgs.map((b) => over(l[0], b)) : bgs.flatMap((b) => [b, ...l.map((c) => over(c, b))]).slice(0, 64);
    return bgs.flatMap((bg) => [bg, ...shadows.map((s) => over(s, bg))]);
  };
  // the text an element shows itself, its colour, and where it sits
  const shown = (e) => {
    const field = e.matches("input:not([type=checkbox], [type=radio], [type=range], [type=color], [type=file], [type=hidden]), textarea, select");
    if (field) {
      const ph = !e.value && e.placeholder, words = e.tagName === "SELECT" ? e.selectedOptions[0]?.text : e.value || e.placeholder || (e.type === "submit" || e.type === "button" ? e.value : "");
      return words?.trim() && { words, color: getComputedStyle(e, ph ? "::placeholder" : null).color, rect: () => e.getBoundingClientRect(), what: ph ? " (placeholder)" : "" };
    }
    const t = [...e.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
    if (!t) return null;
    const r = document.createRange(); r.selectNodeContents(t);
    return { words: t.data, color: getComputedStyle(e).color, rect: () => [...r.getClientRects()].find((b) => b.width > 2 && b.height > 2), what: "" };
  };
  const check = (e, out, state = "") => {
    const cs = getComputedStyle(e);
    if (cs.visibility !== "visible" || +cs.opacity === 0 || e.closest(":disabled, [aria-disabled=true]")) return; // WCAG exempts inactive controls
    const s = shown(e); if (!s) return;
    let box = s.rect(); if (!box) return;
    const off = (b) => b.bottom < 0 || b.top > innerHeight || b.right < 0 || b.left > innerWidth;
    if (off(box)) { e.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }); box = s.rect(); if (!box || off(box)) return; }
    const x = Math.min(innerWidth - 1, Math.max(0, box.left + box.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, box.top + box.height / 2));
    const label = name(e) + state + s.what + ' "' + s.words.trim().slice(0, 30) + '"';
    const bgs = under(e, x, y); if (!bgs) return;
    if (bgs === "image") return (e.dataset.contrast = "unchecked"), out.push("unchecked, over a picture  " + label);
    const fg0 = rgba(s.color); if (!fg0[3]) return;
    const px = parseFloat(cs.fontSize), bold = +cs.fontWeight >= 700, need = px >= 24 || (bold && px >= 18.66) ? 3 : 4.5;
    for (const bg of bgs) {
      const fg = over([...fg0.slice(0, 3), fg0[3] * opacity(e)], bg), k = ratio(fg, bg);
      if (k < need - 0.005) return (e.dataset.contrast = "fail"), out.push(k.toFixed(2) + " < " + need + "  " + hex(fg) + " on " + hex(bg) + "  " + label);
    }
    if (e.dataset.contrast !== "fail") e.dataset.contrast = "pass"; // a key judged in several states keeps its worst
  };
  const out = [];
  for (const e of document.querySelectorAll("body *:not(script, style, noscript, template, title, option)")) if (!e.closest("piano-app piano-note")) check(e, out);
  // the dock's letters on lit keys: one white key on screen, each state in turn
  const key = [...document.querySelectorAll("piano-app piano-note[color=white]")].find((n) => { const i = n.querySelector("piano-note-info"); const b = i?.getBoundingClientRect(); return b && b.width && b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth && i.textContent.trim(); });
  if (key) {
    const info = key.querySelector("piano-note-info");
    for (const [a, v] of [["", ""], ["quest-hint", ""], ["jam-hint", "now"], ["jam-hint", "next"], ["jam-hint", "bass"], ["is-playing", ""], ["scale-hint", "done"]]) {
      if (a) key.setAttribute(a, v);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      check(info, out, a ? " [" + a + (v ? "=" + v : "") + "]" : " [key]");
      if (a) key.removeAttribute(a);
    }
  }
  if (document.querySelector("[data-expect]")) return [...document.querySelectorAll("[data-expect]")].filter((e) => e.dataset.expect !== (e.dataset.contrast || "none")).map((e) => "self-test: " + name(e) + " expected " + e.dataset.expect + ", got " + (e.dataset.contrast || "none"));
  return out;
})()`;

// planted text for the self-test: data-expect says how each must be judged, in both modes
const fixture = `<!doctype html><html><head><meta name=viewport content="width=device-width"><style>
:root { --ink: #141416; --paper: #f4f4f2; --faint: #a0a0a0; --key: #fbf7ee; --lit: #ececea; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root { --ink: #ececea; --paper: #101012; --faint: #55555a; --key: #fbf7ee; --lit: #f4f4f2; color-scheme: dark; } }
html, body { background: var(--paper); color: var(--ink); font: 16px sans-serif; }
[name=faint], [name=faint-input], [name=faint-ph]::placeholder, [name=faint-select] { color: var(--faint); }
[name=big-faint] { font-size: 30px; color: var(--faint); }
[name=see-through] { color: color-mix(in srgb, var(--ink) 25%, transparent); }
[name=keys] { position: relative; width: 60px; height: 80px; }
[name=keys] div { position: absolute; inset: 0; background: var(--key); }
[name=keys] span { position: absolute; bottom: 4px; left: 20px; pointer-events: none; }
piano-note { display: block; position: relative; width: 48px; height: 120px; }
piano-note-key { position: absolute; inset: 0; background: #fbf7ee; }
piano-note-info { position: absolute; bottom: 4px; left: 18px; color: #4a443b; pointer-events: none; }
piano-note[is-playing] piano-note-key { background: var(--lit); }
piano-note[is-playing] piano-note-info { color: #fbf7ee; }
[name=ring] { background: var(--paper); color: var(--ink); box-shadow: inset 0 0 0 3px var(--paper), inset 0 0 0 6px var(--ink); padding: 14px; border: 0; }
[name=keys] span[name=on-key-bad] { color: var(--key); }
[name=keys] span[name=on-key-good] { color: #4a443b; }
button[aria-pressed=true] { background: var(--lit); color: var(--key); border: 0; padding: 12px; }
label:has(:checked) { background: #f5cf1f; color: #ffffff; display: block; padding: 8px; }
[name=shadow] { background: #141416; color: #ececea; box-shadow: inset 0 -2em 0 #ececea; padding: 4px 4px 1.2em; }
[name=gradient] { background: linear-gradient(var(--paper), var(--ink)); padding: 8px; }
[name=stripes] { background: repeating-linear-gradient(to right, #0000 0 20px, #0002 20px 21px); }
[name=picture] { background: url("data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>"); }
input, select { background: var(--paper); border: 1px solid; font: inherit; }
</style></head><body>
<p name=plain data-expect=pass>Plain ink on paper</p>
<p name=faint data-expect=fail>Faint text</p>
<h1 name=big-faint data-expect=fail>Big faint heading</h1>
<p name=see-through data-expect=fail>See-through ink</p>
<div name=keys><div></div><span name=on-key-good data-expect=pass>C</span></div>
<div name=keys><div></div><span name=on-key-bad data-expect=fail>D</span></div>
<button name=selected aria-pressed=true data-expect=fail>Selected</button>
<label name=picked data-expect=fail><input type=radio checked> Picked</label>
<button name=ring aria-pressed=false data-expect=pass>Ring round, not under</button>
<piano-app><piano-note color=white><piano-note-key></piano-note-key><piano-note-info data-expect=fail>E</piano-note-info></piano-note></piano-app>
<p name=shadow data-expect=fail>Light over an inset light shadow</p>
<input name=good-input value="Typed, readable" data-expect=pass>
<input name=faint-input value="Typed, faint" data-expect=fail>
<input name=faint-ph placeholder="Faint placeholder" data-expect=fail>
<select name=faint-select data-expect=fail><option>Faint choice</option></select>
<button name=faint disabled data-expect=none>Disabled, exempt</button>
<p name=gradient data-expect=fail>Ink over a gradient down to ink</p>
<p name=stripes data-expect=pass>Ink over faint stripes</p>
<p name=picture data-expect=unchecked>Over a picture</p>
</body></html>`;

const base = selftest ? null : given.replace("//localhost", "//127.0.0.1");
if (!selftest) try { await fetch(base, { signal: AbortSignal.timeout(5000) }); } catch { console.error(`nothing answers at ${base}: is the preview running?`); process.exit(2); }
const repo = (() => { try { return execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim() + "/"; } catch { return new URL("..", import.meta.url).pathname; } })();
const all = () => fs.globSync("**/*.html", { cwd: repo + "build" }).map((f) => f.replace(/\.html$/, "").replace(/(^|\/)index$/, "")).sort();
const routes = selftest ? ["test"] : !which || which === "-" ? all() : which.split(",").map((r) => r.replace(/^\//, ""));
const url = (r) => (selftest ? "data:text/html;base64," + Buffer.from(fixture).toString("base64") : base + "/" + r);

const browser = await chrome();
const jobs = (selftest ? "light,dark" : modes).split(",").flatMap((m) => routes.map((r) => [m, r]));
const n = jobs.length, found = new Map();
const worker = async () => {
	const tab = await browser.tab();
	let gen = 0, loaded = () => {}, mode;
	tab.on((d) => d.method === "Page.loadEventFired" && loaded());
	await tab.send("Page.enable");
	await tab.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
	for (let job; (job = jobs.shift()); ) {
		const [m, r] = job;
		if (m !== mode) await tab.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: (mode = m) }, { name: "prefers-reduced-motion", value: "reduce" }] });
		const mine = ++gen;
		const load = new Promise((res) => { loaded = () => gen === mine && res(); setTimeout(res, 15000); });
		await tab.send("Page.navigate", { url: url(r) });
		await load;
		await sleep(1000);
		const v = (await tab.send("Runtime.evaluate", { expression: probe, awaitPromise: true, returnByValue: true })).result?.result?.value || ["probe gave no result"];
		for (const line of new Set(v)) { const k = m + "  " + line; found.set(k, [...(found.get(k) || []), "/" + r]); }
	}
};
await Promise.all(Array.from({ length: Math.min(Number(process.env.TABS) || 6, n) }, worker));
await browser.close();
if (selftest) {
	for (const k of found.keys()) console.log(k);
	console.log(found.size ? `contrast self-test: ${found.size} misjudged` : `contrast self-test ok: ${fixture.match(/data-expect=/g).length} planted texts judged right in light and dark`);
	process.exit(found.size ? 1 : 0);
}
const lines = [...found].sort((a, b) => a[0].includes("unchecked") - b[0].includes("unchecked") || b[1].length - a[1].length || a[0].localeCompare(b[0]));
for (const [k, pages] of lines) console.log(k, `\n   ${pages.length} page${pages.length > 1 ? "s" : ""}: ${pages.slice(0, 3).join(" ")}${pages.length > 3 ? " …" : ""}`);
const unchecked = lines.filter(([k]) => k.includes("unchecked")).length, faults = lines.length - unchecked;
console.log(lines.length ? `${faults} contrast faults, ${unchecked} texts unchecked (over a picture), ${n} page views` : `contrast clean, 0 unchecked, ${n} page views`);
process.exit(lines.length ? 1 : 0);
