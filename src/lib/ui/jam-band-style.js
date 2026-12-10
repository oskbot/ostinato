/* <jam-band>'s styles, added to the page once (jam-band.js). */

export const STYLE = `
jam-band { display: block; margin: var(--space-4) 0 var(--space-5); padding: var(--space-3) var(--space-3); border-radius: var(--radius, 0.6rem); background: var(--color-surface, white); box-shadow: 0 0.1rem 0.4rem rgb(0 0 0 / 0.08); }
band-intro + jam-band { margin-top: var(--space-2); }
jam-band jam-chords { display: flex; flex-wrap: wrap; align-items: baseline; gap: var(--space-1) var(--space-4); min-height: 3.5rem; padding: var(--space-1) 0; background: var(--color-surface, white); }
jam-band[playing] jam-chords { position: sticky; top: 0; z-index: 4; box-shadow: 0 -0.7rem 0 var(--color-surface, white); /* covers the scroller's own padding above it */ }
/* a phone: the bars below (jam-bars) already name every chord and light the one
   now sounding (aria-label says it too), so this big repeat of the same name goes */
@container band (width < 50rem) {
	jam-band jam-chords { display: none; }
}
jam-band jam-chord[now] { font-size: 2.6rem; font-weight: 700; line-height: 1.1; }
jam-band jam-chord[next] { font-size: 1.3rem; opacity: 0.5; }
jam-band jam-beats { display: flex; gap: var(--space-2); margin-left: auto; align-self: center; }
jam-band jam-beat { display: inline-block; width: 1rem; height: 1rem; border-radius: 50%; border: 2px solid currentColor; opacity: 0.3; }
jam-band jam-beat[on] { background: var(--color-hint-deep, orange); border-color: var(--color-hint-deep, orange); opacity: 1; }
jam-band menu { display: flex; flex-wrap: wrap; gap: var(--space-2); align-items: center; padding: 0; margin: var(--space-2) 0 0; }
jam-band menu button[name="play"] { flex: 1 1 auto; font-size: 1.15rem; font-weight: 600; padding: var(--space-3) var(--space-4); border: 0; border-radius: var(--radius, 0.6rem); background: var(--color-accent, teal); color: var(--color-on-accent, white); }
jam-band[playing] menu button[name="play"] { background: var(--color-text, black); color: var(--color-bg, white); }
/* Play's own label, next to the ⋯ menu, in the narrowest band: one line, not two */
@container band (width < 50rem) {
	jam-band menu button[name="play"] { font-size: 1rem; padding: var(--space-2) var(--space-3); }
}
jam-band jam-feedback { display: block; margin-top: var(--space-3); font-style: italic; }
jam-band jam-feedback:empty { display: none; }
jam-band jam-bars, jam-band jam-views { display: flex; flex-wrap: wrap; gap: var(--space-1); margin: var(--space-4) 0 var(--space-1); }
jam-band jam-views { margin-top: var(--space-2); }
jam-band jam-bars button, jam-band jam-views button { flex: 1 1 0; min-width: 0; min-height: 2.75rem; padding: var(--space-1) var(--space-1); border: 0; border-radius: 0.4rem; background: var(--color-bg-2, #eee); font: inherit; font-weight: 600; color: inherit; }
jam-band jam-views button { font-size: 0.85rem; }
/* a riff's bars hold two or three chords each: whole names, smaller, never broken mid-word */
jam-band[riff] jam-bars button { font-size: 0.8rem; word-break: keep-all; overflow-wrap: normal; line-height: 1.25; }
jam-band jam-bars button[now] { background: var(--color-hint, gold); color: var(--color-note-black, #222); }
jam-band jam-views button[aria-pressed="true"] { background: var(--color-text, black); color: var(--color-bg, white); }
jam-band details[name="band"] { margin-top: var(--space-2); border-top: 1px solid var(--color-bg-2, #eee); }
jam-band details[name="band"] > summary { display: flex; align-items: center; min-height: 2.75rem; font-weight: 600; cursor: pointer; }
jam-band details[name="band"] > summary::after { content: "▾"; margin-left: auto; transition: transform 0.15s; }
jam-band details[name="band"][open] > summary::after { transform: rotate(180deg); }
jam-band jam-riff { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-4); margin: var(--space-1) 0 var(--space-2); }
jam-band jam-riff a, jam-band jam-riff button { display: inline-flex; align-items: center; min-height: 2.75rem; }
jam-band menu button[name="hand"] { min-height: 2.75rem; padding: 0 var(--space-3); border: 1px solid var(--color-border, #0003); border-radius: 0.4rem; background: none; color: inherit; font: inherit; }
jam-band jam-riff button { padding: 0 var(--space-3); border: 1px solid var(--color-border, #0003); border-radius: 0.4rem; background: none; color: inherit; font: inherit; }
jam-band jam-riff output { flex: 1 1 100%; font-size: 0.85rem; }
jam-band jam-riff output:empty { display: none; }
jam-band jam-part { display: block; margin-top: var(--space-4); }
jam-band jam-part header { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1) var(--space-2); margin-bottom: var(--space-1); }
jam-band jam-part header b { font-size: 1rem; margin-right: auto; }
jam-band jam-part select { max-width: 9.5rem; min-height: 2.75rem; font: inherit; font-size: 0.85rem; }
jam-band jam-part button[name="mute"] { min-height: 2.75rem; min-width: 4.8rem; padding: 0 var(--space-2); border: 0; border-radius: 0.4rem; background: var(--color-accent, teal); color: var(--color-on-accent, white); font: inherit; font-size: 0.85rem; }
jam-band jam-part button[name="mute"][aria-pressed="true"] { background: var(--color-bg-2, #eee); color: inherit; }
jam-band jam-part[muted] piano-roll { opacity: 0.75; }
jam-band jam-part note-view { margin-bottom: var(--space-1); font-size: 1.05rem; }
jam-band jam-part note-view svg { max-width: 24rem; }
`;


