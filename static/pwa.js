// The app around the page, loaded by app.html (SvelteKit registers src/service-worker.js itself).
// Plain script, no imports: it works before and without the Svelte app.
(function () {
	var root = document.documentElement;
	var base = document.currentScript.src.replace(/[^/]*$/, ""); // the site's root, beside this file

	// 1. The screen stays on while something plays: the band, a loop, the metronome, a sketch,
	// or you, on the keys or a MIDI keyboard (a minute after your last note).
	var lock = null, loops = 0, lastNote = 0, timer = 0;
	var BUSY = "[playing]:not(key-map), [looping], [clicking]";
	function busy() {
		return loops > 0 || Date.now() - lastNote < 60000 || !!document.querySelector(BUSY);
	}
	function wake() {
		clearTimeout(timer);
		if (!("wakeLock" in navigator)) return;
		var on = busy() && document.visibilityState === "visible";
		if (on && !lock) {
			lock = "asking";
			navigator.wakeLock.request("screen").then(function (l) {
				lock = l;
				l.addEventListener("release", function () { if (lock === l) lock = null; });
				if (!busy()) wake();
			}, function () { lock = null; });
		} else if (!on && lock && lock !== "asking") {
			var l = lock;
			lock = null;
			l.release().catch(function () {});
		}
		if (on && lastNote) timer = setTimeout(wake, Math.max(1000, 60000 - (Date.now() - lastNote)));
	}
	document.addEventListener("noteon", function (e) { if (!(e.detail && e.detail.demo)) (lastNote = Date.now()), lock || wake(); }, true);
	document.addEventListener("loop:start", function () { loops = 1; wake(); }, true);
	document.addEventListener("loop:stop", function () { loops = 0; wake(); }, true);
	document.addEventListener("loop:on", function () { loops = 1; wake(); });
	document.addEventListener("loop:off", function () { loops = 0; wake(); });
	new MutationObserver(wake).observe(root, { subtree: true, attributes: true, attributeFilter: ["playing", "looping", "clicking"] });

	// 2. The on-screen keyboard. Chrome on Android shrinks the page for it (interactive-widget in
	// app.html); iPhone lays it over the page. Either way html carries --vv-h, the height you
	// can see, and [data-keyboard] while a field is being typed in: the shell fits above the keys
	// (css/defaults.css), the dock folds away and the field scrolls into view.
	var vv = window.visualViewport, tall = 0, wide = 0;
	function typing() {
		var el = document.activeElement;
		return !!el && (el.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && !/^(button|checkbox|radio|range|color|file|submit|reset)$/.test(el.type)));
	}
	function fit() {
		var h = vv ? vv.height : innerHeight;
		if (innerWidth !== wide) (wide = innerWidth), (tall = 0); // turned: a new full height
		tall = Math.max(tall, h, innerHeight);
		var open = typing() && h < tall - 120;
		root.style.setProperty("--vv-h", Math.round(h) + "px");
		if (open !== root.hasAttribute("data-keyboard")) root.toggleAttribute("data-keyboard", open);
		if (open) {
			// iPhone scrolls the whole page up to the field; the shell is already sized to what shows
			if (vv && vv.offsetTop) scrollTo(0, 0);
			var el = document.activeElement;
			// the field with its send or save button: its form, when that fits on screen
			var form = el.closest("form");
			var show = form && form.getBoundingClientRect().height < h * 0.6 ? form : el;
			requestAnimationFrame(function () { show.scrollIntoView({ block: "nearest" }); });
		}
	}
	if (vv) vv.addEventListener("resize", fit), vv.addEventListener("scroll", fit);
	addEventListener("resize", fit);
	document.addEventListener("focusin", function () { setTimeout(fit, 350); });
	document.addEventListener("focusout", function () { setTimeout(fit, 50); });
	fit();

	// 3. A new deploy. Pages come from the network first, so opening the app gets it; an app left
	// open in the background checks when it comes back after a while, and starts again if it changed.
	var version = "", away = 0;
	function live() {
		return fetch(base + "_app/version.json", { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { return j.version || ""; }, function () { return ""; });
	}
	live().then(function (v) { version = v; });
	document.addEventListener("visibilitychange", function () {
		if (document.visibilityState === "hidden") return void (away = Date.now());
		wake();
		if (!away || Date.now() - away < 10 * 60000 || !version || typing()) return;
		navigator.serviceWorker && navigator.serviceWorker.getRegistration().then(function (r) { r && r.update(); });
		live().then(function (v) { if (v && v !== version && !busy()) location.reload(); });
	});
})();
