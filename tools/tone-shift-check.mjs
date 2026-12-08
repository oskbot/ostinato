// Real-input checks for <tone-shift> in headless Chrome: drag, tap, arrow keys, clicks,
// the dock piano and MIDI, at several widths and languages. Prints PASS/FAIL lines, saves
// screenshots and report.json, exits 1 on any FAIL.
// Usage: node tools/tone-shift-check.mjs <base-url> [page, default ex/practice/001-triad-c-major] [widths, default 320,390,1280]
// Env: LANGS=en,de,fr (default en,de)   SHOTS=dir (default /home/osk/piano/shots/change-third)
// Contract: tone-shift [data-midi] picture keys, button[name=tone] (value = index),
// button[name=lower|raise], [name=result] (the fixed slot) with an a when a library entry exists,
// [role=status] for what a screen reader hears. The page's tone-shift starts on a C triad
// (60 64 67 or 60 63 67); the third is index 1.
// Sound is read from the dock: the notes piano-app's keyboard holds (noteon without noteoff).
import fs from "node:fs";
import { chrome } from "./chrome.mjs";

const [given, page = "ex/practice/001-triad-c-major", widthsArg = "320,390,1280"] = process.argv.slice(2);
if (!given) (console.error("usage: node tools/tone-shift-check.mjs <base-url> [page] [widths]"), process.exit(2));
const url = given.replace("//localhost", "//127.0.0.1").replace(/\/$/, "") + "/" + page.replace(/^\//, "");
const widths = widthsArg.split(",").map(Number);
const langs = (process.env.LANGS || "en,de").split(",");
const SHOTS = process.env.SHOTS || "/home/osk/piano/shots/change-third";
fs.mkdirSync(SHOTS, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// names per language: the chord and the third, as letters, German or solfège note names
const MAJOR = /\b(C|do)\b.*(major|Dur|majeur)/i, MINOR = /\b(C|c|do)\b.*(minor|Moll|mineur)/i;
const E = /^(E|mi)$/i, EFLAT = /(E♭|Eb|Es|mi♭)/, SHARP_D = /(D♯|D#|Dis|ré♯)/;
const label = (s) => String(s || "").replace(/[‹›<>←→\s]/g, "");

// recorder, installed before the page's own scripts: errors, layout shifts, dock events
const RECORDER = `
window.__ts = { errors: [], shifts: [], events: [] };
addEventListener("error", (e) => __ts.errors.push(String(e.message)));
addEventListener("unhandledrejection", (e) => __ts.errors.push("rejection " + (e.reason?.message || e.reason)));
try { new PerformanceObserver((l) => l.getEntries().forEach((e) => __ts.shifts.push({ t: Math.round(e.startTime), v: +e.value.toFixed(4), nodes: (e.sources || []).map((s) => s.node?.nodeName?.toLowerCase() + (s.node?.getAttribute?.("name") ? "[name=" + s.node.getAttribute("name") + "]" : "") + " y" + Math.round(s.previousRect.y) + "→" + Math.round(s.currentRect.y) + " h" + Math.round(s.previousRect.height) + "→" + Math.round(s.currentRect.height)).join(" ") }))).observe({ type: "layout-shift", buffered: true }); } catch {}
// held: every key the dock holds right then, shared voices from a previous pulse included
const log = (e) => __ts.events.push({ t: Math.round(performance.now()), type: e.type, midi: e.detail?.midi, source: e.detail?.source, held: [...(document.querySelector("piano-app piano-layout")?._sounding?.keys() || [])].sort((a, b) => a - b) });
for (const t of ["noteon", "noteoff"]) addEventListener(t, log, true);
for (const t of ["notes:play", "notes:show", "notes:stop"]) document.addEventListener(t, log, true);
`;
// the state of the first tone-shift on the page, as the checks read it
const STATE = `(() => {
	const el = document.querySelector("tone-shift");
	if (!el) return null;
	// positions inside the element (the page around it may scroll or pin): slot and next element from its top
	const top = el.getBoundingClientRect().y, left = el.getBoundingClientRect().x;
	const rect = (e, own) => e && (({ x, y, width, height }) => ({ x: Math.round(own ? x : x - left), y: Math.round(own ? y + scrollY : y - top), w: Math.round(width), h: Math.round(height) }))(e.getBoundingClientRect());
	const result = el.querySelector("[name=result]");
	const a = result?.querySelector("a");
	const btn = (n) => el.querySelector("button[name=" + n + "]");
	const off = (b) => !b || b.disabled || b.getAttribute("aria-disabled") === "true";
	const dock = document.querySelector("piano-app piano-layout");
	const next = el.nextElementSibling;
	return {
		tones: [...el.querySelectorAll("button[name=tone]")].map((b) => ({ v: b.value, text: b.textContent.trim(), aria: b.getAttribute("aria-label"), pressed: b.getAttribute("aria-pressed"), focused: document.activeElement === b })),
		result: result?.textContent.trim().replace(/\\s+/g, " "), href: a ? a.getAttribute("href") : null,
		status: el.querySelector("[role=status]")?.textContent.trim(),
		lowerOff: off(btn("lower")), raiseOff: off(btn("raise")),
		el: rect(el, true), slot: rect(result), nextTop: next ? rect(next).y : null,
		sounding: dock?._sounding ? [...dock._sounding.keys()].sort((a, b) => a - b) : null,
		scrolls: document.documentElement.scrollWidth > innerWidth + 1 ? document.documentElement.scrollWidth : 0,
		small: [...el.querySelectorAll("button, a")].filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.width < 44 || r.height < 44); }).map((b) => (b.name || b.tagName.toLowerCase()) + (b.value ? "=" + b.value : "") + " " + Math.round(b.getBoundingClientRect().width) + "x" + Math.round(b.getBoundingClientRect().height)),
		keys: (() => { const ks = [...el.querySelectorAll("[data-midi]")].map((k) => k.getBoundingClientRect()); return ks.length ? { n: ks.length, minW: Math.round(Math.min(...ks.map((r) => r.width))), minH: Math.round(Math.min(...ks.map((r) => r.height))) } : null; })(),
		errors: __ts.errors.length, shift: +__ts.shifts.reduce((a, b) => a + b.v, 0).toFixed(4),
	};
})()`;

const results = [];
async function run(lang, W) {
	if (lang === "en") delete process.env.CHROME_LANG;
	else process.env.CHROME_LANG = lang;
	const browser = await chrome(["--autoplay-policy=no-user-gesture-required", `--window-size=${W},900`]);
	const tab = await browser.tab();
	const send = async (m, p) => { const r = await tab.send(m, p); if (r.error) throw new Error(m + ": " + r.error.message); return r.result; };
	const ev = async (expr) => (await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;
	const state = () => ev(STATE);
	const tag = `${W} ${lang}`;
	const check = (name, ok, detail) => { results.push({ width: W, lang, name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"} ${tag} ${name}${detail !== undefined ? " — " + (typeof detail === "string" ? detail : JSON.stringify(detail)) : ""}`); };
	const shot = async (name) => fs.writeFileSync(`${SHOTS}/${W}-${lang}-${name}.png`, Buffer.from((await send("Page.captureScreenshot", { format: "png" })).data, "base64"));
	const center = async (sel) => ev(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return null; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
	const mouse = (type, [x, y], buttons = 1) => send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : buttons, clickCount: 1 });
	const click = async (sel) => { const p = await center(sel); if (!p) return false; await sleep(50); await mouse("mouseMoved", p, 0); await mouse("mousePressed", p); await sleep(80); await mouse("mouseReleased", p); await sleep(350); return true; };
	const touch = (type, pts) => send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y]) => ({ x, y, id: 1 })) });
	const tap = async (sel) => { const p = await center(sel); if (!p) return false; await sleep(50); await touch("touchStart", [p]); await sleep(100); await touch("touchEnd", []); await sleep(350); return true; };
	const key = async (k) => { const base = { key: k, code: k, windowsVirtualKeyCode: { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 }[k] }; await send("Input.dispatchKeyEvent", { type: "rawKeyDown", ...base }); await sleep(60); await send("Input.dispatchKeyEvent", { type: "keyUp", ...base }); await sleep(350); };
	const tone = (i) => `tone-shift button[name=tone][value="${i}"]`;
	const pkey = (m) => `tone-shift [data-midi="${m}"]`;
	const since = async () => ev("performance.now()");
	// what sounded after t0: the fullest set the dock held at any noteon since
	const ons = async (t0) => ev(`__ts.events.filter((e) => e.t >= ${t0} && e.type === "noteon").reduce((a, e) => (e.held.length > a.length ? e.held : a), [])`);
	const has = (set, want) => want.every((m) => set?.includes(m));

	await send("Page.enable"); await send("Runtime.enable");
	await send("Page.addScriptToEvaluateOnNewDocument", { source: RECORDER });
	await send("Emulation.setDeviceMetricsOverride", { width: W, height: 900, deviceScaleFactor: 1, mobile: W < 800 });
	await send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
	const load = async () => {
		const was = await ev("performance.timeOrigin");
		await send("Page.navigate", { url });
		// a fresh document (not the one being left) with the element in it
		for (let i = 0; i < 60; i++) { await sleep(150); if (await ev(`performance.timeOrigin !== ${was} && !!document.querySelector("tone-shift button[name=tone]") && !!window.__ts`)) break; }
		await sleep(600);
		await ev(`document.querySelector("tone-shift").scrollIntoView({ block: "center" })`);
		await sleep(200);
	};
	// one move: the third ends minor or major, named, linked, spoken, sounded, nothing shifted
	let base;
	const expect = async (what, minor, t0, how) => {
		await sleep(150);
		const s = await state();
		const third = label(s.tones[1]?.text);
		const sounded = await ons(t0);
		const want = minor ? [60, 63, 67] : [60, 64, 67];
		const bad = [];
		if (!(minor ? MINOR : MAJOR).test(s.result)) bad.push(`name "${s.result}"`);
		if (minor ? !EFLAT.test(third) || SHARP_D.test(third) : !E.test(third)) bad.push(`third "${third}"`);
		if (!s.href?.match(minor ? /\/library\/chords\/Cm$/ : /\/library\/chords\/C$/)) bad.push(`link ${s.href}`);
		if (!s.status) bad.push("status empty");
		if (!has(sounded, want)) bad.push(`sounded ${sounded} not ${want}`);
		if (base && (s.slot?.h !== base.slot?.h || s.slot?.w !== base.slot?.w || s.el.h !== base.el.h || s.nextTop !== base.nextTop)) bad.push(`moved: slot ${JSON.stringify(s.slot)} el.h ${s.el.h} next ${s.nextTop}`);
		const shifts = await ev(`__ts.shifts.filter((s) => s.t >= ${t0})`);
		if (shifts.length) bad.push(`layout shift ${JSON.stringify(shifts)}`);
		check(`${how}: ${what}`, !bad.length, bad.length ? bad.join("; ") : `"${s.result}" · "${s.status}"`);
		return s;
	};

	try {
		await load();
		base = await state();
		if (!base) { check("tone-shift on the page", false, url); return; }
		const startMinor = MINOR.test(base.result);
		// the move under test: major → minor (lower) on major pages, minor → major (raise) on minor ones
		const away = startMinor ? 64 : 63, home = startMinor ? 63 : 64, awayKey = startMinor ? "ArrowRight" : "ArrowLeft", homeKey = startMinor ? "ArrowLeft" : "ArrowRight";
		const [awayBtn, homeBtn] = startMinor ? ["raise", "lower"] : ["lower", "raise"];
		check("starts on a C triad", MAJOR.test(base.result) || MINOR.test(base.result), `"${base.result}" tones ${base.tones.map((t) => t.text).join(" ")}`);
		check("three tone buttons, values 0 1 2", base.tones.map((t) => t.v).join() === "0,1,2", base.tones.map((t) => t.v).join());
		check("link on start", !!base.href, base.href);
		check("no sideways scroll", !base.scrolls, base.scrolls || "");
		check("44px targets in tone-shift", !base.small.length, base.small.join(", ") || "");
		console.log(`info ${tag} keys ${JSON.stringify(base.keys)} el ${JSON.stringify(base.el)} slot ${JSON.stringify(base.slot)}`);
		await shot("start");

		// click a tone, then lower/raise buttons
		let t0 = await since();
		await click(tone(1));
		const sel = await state();
		check("click tone selects it", sel.tones[1].pressed === "true" || sel.tones[1].focused, sel.tones[1]);
		check("selecting sounds the shape", has(await ons(t0), [60, home, 67]), await ons(t0));
		t0 = await since(); await click(`tone-shift button[name=${awayBtn}]`); await expect("away", !startMinor, t0, `click ${awayBtn}`);
		await shot("moved");
		t0 = await since(); await click(`tone-shift button[name=${homeBtn}]`); await expect("home", startMinor, t0, `click ${homeBtn}`);

		// arrow keys on the focused tone
		await ev(`document.querySelector(${JSON.stringify(tone(1))}).focus()`);
		t0 = await since(); await key(awayKey); await expect("away", !startMinor, t0, `key ${awayKey}`);
		t0 = await since(); await key(homeKey); await expect("home", startMinor, t0, `key ${homeKey}`);

		// tap the key next to the selected tone on the picture
		t0 = await since(); await tap(pkey(away)); await expect("away", !startMinor, t0, `tap key ${away}`);
		t0 = await since(); await tap(pkey(home)); await expect("home", startMinor, t0, `tap key ${home}`);

		// drag: hold a marked key, slide to its neighbour, hold, let go; touch and mouse
		for (const kind of ["touch", "mouse"]) {
			const a = await center(pkey(home)), b = await center(pkey(away));
			if (!a || !b) { check(`${kind} drag`, false, "key not found"); continue; }
			const down = kind === "touch" ? () => touch("touchStart", [a]) : () => mouse("mousePressed", a);
			const move = (p) => kind === "touch" ? touch("touchMove", [p]) : mouse("mouseMoved", p);
			const up = kind === "touch" ? () => touch("touchEnd", []) : () => mouse("mouseReleased", b);
			if (kind === "mouse") await mouse("mouseMoved", a, 0);
			await down(); await sleep(400);
			const held = await state();
			check(`${kind} drag: holding sounds the shape`, has(held.sounding, [60, home, 67]), `${held.sounding} events ${JSON.stringify(await ev(`__ts.events.slice(-8)`))}`);
			for (let i = 1; i <= 8; i++) { await move([a[0] + ((b[0] - a[0]) * i) / 8, a[1] + ((b[1] - a[1]) * i) / 8]); await sleep(40); }
			await sleep(400);
			const mid = await state();
			check(`${kind} drag: while held, the new shape sounds`, has(mid.sounding, [60, away, 67]) && !mid.sounding.includes(home), mid.sounding);
			check(`${kind} drag: name follows before letting go`, (startMinor ? MAJOR : MINOR).test(mid.result), mid.result);
			await shot(`drag-${kind}-held`);
			await sleep(2000);
			const still = await state();
			check(`${kind} drag: still sounding after 2 s held`, has(still.sounding, [60, away, 67]), still.sounding);
			await up(); await sleep(700);
			const after = await state();
			check(`${kind} drag: letting go ends the sound`, ![60, away, 67].some((m) => after.sounding?.includes(m)), after.sounding);
			check(`${kind} drag: stays moved`, (startMinor ? MAJOR : MINOR).test(after.result) && after.href, `${after.result} ${after.href}`);
			check(`${kind} drag: slot did not move`, after.slot?.h === base.slot?.h && after.el.h === base.el.h && after.nextTop === base.nextTop, { slot: after.slot, el: after.el.h, next: after.nextTop });
			// back home by button for the next round
			await click(tone(1)); await click(`tone-shift button[name=${homeBtn}]`);
		}

		// the dock piano: a real click on its key next to the selected tone
		await click(tone(1));
		// the dock may be folded: unfold it with its own button, as a person would, then bring the key into view
		if (await ev(`document.querySelector("piano-app")?.hasAttribute("folded")`)) await click(`piano-app button[name=fold]`);
		await sleep(500);
		await ev(`document.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [${away}] } }))`);
		await sleep(800);
		const dk = `piano-app piano-note[midi="${away}"] piano-note-key`;
		const p = await ev(`(() => { const r = document.querySelector(${JSON.stringify(dk)})?.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height * 0.4] : null; })()`);
		if (!p) check("dock key", false, "dock key not on screen");
		else {
			t0 = await since(); await mouse("mouseMoved", p, 0); await mouse("mousePressed", p); await sleep(120); await mouse("mouseReleased", p); await sleep(300);
			await expect("away", !startMinor, t0, `dock key ${away}`);
			await shot("dock");
		}
		// MIDI noteon through the dock's own parser, as a keyboard's bytes arrive; start from home
		await click(tone(1));
		if (!(startMinor ? MINOR : MAJOR).test((await state()).result)) await click(`tone-shift button[name=${homeBtn}]`);
		const midi = (bytes) => ev(`document.querySelector("piano-app piano-layout").onMidiMessage({ detail: { data: new Uint8Array(${JSON.stringify(bytes)}), input: { id: "check", name: "check" } } })`);
		t0 = await since(); await midi([0x90, away, 100]); await sleep(150); await midi([0x80, away, 0]); await sleep(300);
		await expect("away", !startMinor, t0, `MIDI ${away}`);
		t0 = await since(); await midi([0x90, home, 100]); await sleep(150); await midi([0x80, home, 0]); await sleep(300);
		const sAway = await expect("home", startMinor, t0, `MIDI ${home}`);
		await midi([0x90, 70, 100]); await sleep(150); await midi([0x80, 70, 0]); await sleep(300);
		check("MIDI far key leaves it", (await state()).result === sAway.result, (await state()).result);
		// demo notes (lesson playback, the AI) must not move it
		await ev(`document.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, ${away}, 67], gap: 0, duration: 300 } }))`);
		await sleep(900);
		check("demo notes:play leaves it", (await state()).result === sAway.result, (await state()).result);
		await sleep(2000);
		check("stable after 2 s (no feedback from its own sound)", (await state()).result === sAway.result, (await state()).result);

		// limits: the third runs between C and G, never onto them
		await load();
		base = await state();
		await click(tone(1));
		const walk = async (btn) => {
			const seen = [];
			for (let i = 0; i < 8; i++) {
				const s = await state();
				if (s[btn === "lower" ? "lowerOff" : "raiseOff"]) return { seen, s };
				await click(`tone-shift button[name=${btn}]`);
				const n = await state();
				seen.push(`${label(n.tones[1].text)}:${n.result}${n.href ? "↗" : ""}`);
			}
			return { seen, s: await state() };
		};
		const down = await walk("lower");
		const downN = down.seen.length;
		check("lower stops above C (no unison)", downN === (startMinor ? 2 : 3) && down.s.lowerOff, `${downN} steps: ${down.seen.join(" → ")}`);
		check("at the limit: spoken", /\S/.test(down.s.status || ""), `"${down.s.status}"`);
		const noName = down.seen.map((x, i) => [x, i]).filter(([x]) => !x.endsWith("↗"));
		check("no name: no link, slot unchanged", noName.length > 0 && down.s.slot?.h === base.slot?.h && down.s.el.h === base.el.h, `${down.s.result} slot ${JSON.stringify(down.s.slot)}`);
		await shot("limit-low");
		await ev(`document.querySelector(${JSON.stringify(tone(1))}).focus()`);
		const before = (await state()).result;
		await key("ArrowLeft");
		const k = await state();
		check("arrow past the limit: nothing moves, no error", k.result === before && !k.errors, `${k.result} errors ${k.errors}`);
		const up = await walk("raise");
		check("raise stops below G", up.seen.length === 5 && up.s.raiseOff, `${up.seen.length} steps: ${up.seen.join(" → ")}`);
		check("at the limit: spoken", /\S/.test(up.s.status || ""), `"${up.s.status}"`);
		await shot("limit-high");
		const end = await state();
		check("slot and box height constant through every state", end.slot?.h === base.slot?.h && end.el.h === base.el.h && end.nextTop === base.nextTop, { slot: end.slot, el: end.el.h, next: end.nextTop });
		const loadShift = await ev("__ts.shifts.filter((s) => s.t < 1500)");
		check("page load shift under 0.01", loadShift.reduce((a, s) => a + s.v, 0) < 0.01, loadShift);
		check("no page errors", !end.errors, await ev("__ts.errors"));
	} catch (e) {
		check("ran to the end", false, e.message);
	} finally {
		await browser.close();
	}
}

try { await fetch(url, { signal: AbortSignal.timeout(5000) }); } catch (e) { console.error(`nothing answers at ${url}`); process.exit(2); }
for (const lang of langs) for (const W of widths) await run(lang, W);
fs.writeFileSync(`${SHOTS}/report.json`, JSON.stringify({ url, at: new Date().toISOString(), results }, null, 1));
const bad = results.filter((r) => !r.ok);
console.log(`${results.length - bad.length}/${results.length} pass; shots and report.json in ${SHOTS}`);
process.exit(bad.length ? 1 : 0);
