/// <reference lib="webworker" />
// The app offline. Each build (version = the commit, the same as version.txt) keeps its
// whole site in a cache of its own, filled before the worker takes over, so a page and the
// files it needs always come from one build. Pages go to the network first (a new deploy is
// there on the next open) and fall back to that cache; hashed files under _app/immutable never
// change, so they come from any cache, and a running page still finds its old chunks after an update.
import { immutable, assets, prerendered } from "$app/manifest";
import { version } from "$app/env";
import { asset } from "$app/paths";

const base = asset("/").replace(/\/$/, ""); // "/ostinato" on GitHub Pages, "" locally
const all = (list) => list.map(({ path }) => base + (path.startsWith("/") ? path : "/" + path));
const build = all(immutable), files = all(assets);

const NAME = `ostinato-${version}`;
const IMMUTABLE = `${base}/_app/immutable/`;
const PAGE_WAIT = 3000; // a page waits this long for the network before the cached one

self.addEventListener("install", (e) => {
	e.waitUntil(
		(async () => {
			const cache = await caches.open(NAME);
			const urls = [...new Set([...build, ...files, ...all(prerendered), `${base}/`])].filter((u) => !u.endsWith("/version.txt"));
			// eight at a time; a hashed file an older build already has is copied, not fetched
			for (let i = 0; i < urls.length; i += 8)
				await Promise.all(
					urls.slice(i, i + 8).map(async (url) => {
						const old = url.startsWith(IMMUTABLE) && (await caches.match(url));
						const res = old || (await fetch(url, { cache: "reload" }));
						if (!res.ok) throw new Error(`${url}: ${res.status}`);
						await cache.put(url, res);
					}),
				);
			await self.skipWaiting();
		})(),
	);
});

// keep this build and the one before it (a page still open may lazy-load its chunks)
self.addEventListener("activate", (e) => {
	e.waitUntil(
		(async () => {
			const ours = (await caches.keys()).filter((k) => k.startsWith("ostinato-") && k !== NAME);
			await Promise.all(ours.slice(0, -1).map((k) => caches.delete(k)));
			await self.clients.claim();
		})(),
	);
});

const fromCache = async (req) => (await (await caches.open(NAME)).match(req, { ignoreSearch: true })) || caches.match(req, { ignoreSearch: true });

async function networkFirst(req, wait) {
	// what comes from the network is not kept: it may be a newer build than this cache
	const net = fetch(req);
	const late = new Promise((r) => wait && setTimeout(r, wait));
	try {
		const first = await Promise.race([net, late]);
		if (first) return first;
	} catch {}
	const cached = await fromCache(req);
	if (cached) return cached;
	try {
		return await net;
	} catch {
		return (req.mode === "navigate" && (await fromCache(`${base}/`))) || Response.error();
	}
}

self.addEventListener("fetch", (e) => {
	const req = e.request;
	const url = new URL(req.url);
	if (req.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(`${base}/`)) return;
	if (url.pathname.endsWith("/version.txt")) return;
	if (url.pathname.startsWith(IMMUTABLE))
		return e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
	e.respondWith(networkFirst(req, req.mode === "navigate" ? PAGE_WAIT : 0));
});
