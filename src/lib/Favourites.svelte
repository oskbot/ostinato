<script>
	// everything you kept, newest first: named when it has a name, on keys, ▶ to play, its page when it has one
	import { resolve } from "$app/paths";
	import { subscribe, list, remove } from "#lib/store/favourites.js";
	import { chordBySlug } from "#lib/music/library.js";
	import { intervalById, intervalBySemis } from "#lib/music/intervals.js";
	import { scaleById } from "#lib/music/scales.js";
	import { detectChord } from "#lib/music/notation.js";
	import { NAMES } from "#lib/music/chords.js";
	import { icon } from "#lib/ui/icons.js";
	import { ui, chordName, pageLang, named as name, namesInUse } from "#lib/i18n/index.js";
	import { encode } from "#lib/music/clip.js";

	// open it in the sketchpad: a chord held for a bar, or (a scale, an interval) one note after another
	const sketchOf = (f) => {
		const notes = f.gap ? f.notes.map((midi, i) => ({ midi, step: i * 2, len: 2 })) : f.notes.map((midi) => ({ midi, step: 0, len: 16 }));
		return resolve("/tools/sketchpad") + "#" + encode({ notes });
	};

	// interface words in your language, inside a page whose text is English
	const lang = pageLang();
	let items = $state(null);
	$effect(() => subscribe((s) => (items = list(s).map(describe))));

	// notes and chords as the page names them (C, H, do); matching stays on letters
	const named = (m) => name(NAMES[m % 12]);
	const pcOf = (n) => NAMES.indexOf(n.replace(/^([A-G])b$/, (_, l) => NAMES[(NAMES.indexOf(l) + 11) % 12]));
	function describe(f) {
		const notes = f.notes || [];
		const text = notes.map(named).join(" ");
		const base = { ...f, text, gap: 0 };
		if (f.kind === "chord") {
			const c = chordBySlug(f.ref);
			return { ...base, title: c ? name(c.symbol) : f.ref, sub: text, href: c && `/library/chords/${c.slug}` };
		}
		if (f.kind === "interval") {
			const iv = intervalById(f.ref);
			return { ...base, title: iv?.name || f.ref, sub: text, href: iv && `/library/intervals/${iv.id}`, gap: 500 };
		}
		if (f.kind === "scale") {
			const s = scaleById(f.ref);
			const root = f.root || "C";
			return { ...base, title: s ? `${name(root)} ${s.name.toLowerCase()}` : f.ref, sub: text, href: s && `/library/scales/${s.id}`, query: `?key=${encodeURIComponent(root)}`, gap: 220 };
		}
		// notes as you played them
		if (notes.length === 2) {
			const iv = intervalBySemis(notes[1] - notes[0]);
			if (iv) return { ...base, title: iv.name, sub: text, href: `/library/intervals/${iv.id}` };
		}
		const sym = notes.length >= 3 && detectChord(notes);
		if (!sym) return { ...base, title: text, sub: ui("fav_no_name") };
		const root = sym.match(/^[A-G][#b]?/)[0];
		const bass = notes[0] % 12;
		const turned = bass !== pcOf(root);
		const entry = chordBySlug(sym.replace("#", "sharp"));
		return {
			...base,
			title: name(sym) + (turned ? `/${named(notes[0])}` : ""),
			sub: chordName(sym, pageLang(), namesInUse()) + (turned ? `, ${ui("fav_bass", { note: named(notes[0]) })}` : "") + ` · ${text}`,
			href: entry && `/library/chords/${entry.slug}`,
		};
	}
</script>

{#if items && !items.length}
	<p {lang}>{ui("fav_empty")}</p>
{:else if items}
	<ul {lang}>
		{#each items as f (f.id)}
			<li>
				<entry-card notes={f.notes.join(" ")} gap={f.gap} label={f.title} sketch={sketchOf(f)}>
					{#if f.href}
						<a href={resolve(f.href) + (f.query || "")}
							><strong>{f.title}</strong><small>{f.sub}</small><key-map notes={f.notes.join(" ")} labels="marked" play="none"></key-map></a
						>
					{:else}
						<div><strong>{f.title}</strong><small>{f.sub}</small><key-map notes={f.notes.join(" ")} labels="marked" play="none"></key-map></div>
					{/if}
				</entry-card>
				<button type="button" name="remove" aria-label={ui("fav_remove", { name: f.title })} title={ui("fav_remove", { name: f.title })} onclick={() => remove(f.id)}
					>{@html icon("trash")}</button
				>
			</li>
		{/each}
	</ul>
{/if}

<style>
	ul {
		display: grid;
		gap: 0.8rem;
		padding: 0;
		list-style: none;
	}
	li {
		position: relative;
	}
	li :is(a, div) {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.8rem 3.4rem 0 1rem;
		color: inherit;
		text-decoration: none;
	}
	strong {
		font-size: 1.5rem;
	}
	small {
		color: var(--color-text-info);
	}
	li :global(key-map) {
		margin: 0.6rem -2.4rem 0 0;
	}
	button[name="remove"] {
		position: absolute;
		top: 0.3rem;
		right: 0.3rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.75rem;
		height: 2.75rem;
		border: 0;
		border-radius: 99rem;
		background: none;
		color: var(--color-text-info);
		cursor: pointer;
	}
	button[name="remove"]:hover,
	button[name="remove"]:focus-visible {
		background: var(--color-bg-2);
		color: var(--color-text);
	}
</style>
