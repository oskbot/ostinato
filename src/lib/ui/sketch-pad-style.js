/* <sketch-pad>'s styles, added to the page once (sketch-pad.js). */

export const STYLE = `
sketch-pad { display: flex; flex-direction: column; gap: var(--space-2); min-height: 0; min-width: 0; }
/* one row above the music, never wider than it needs: play, record, share (or a selected note's
   tools in their place), and on its right undo and the view */
sketch-pad sketch-bar { display: flex; align-items: center; gap: var(--space-1); max-width: 26rem; min-width: 0; }
sketch-pad sketch-bar > span { display: flex; gap: var(--space-1); align-items: center; }
sketch-pad sketch-bar > span[name="end"] { margin-left: auto; }
sketch-pad sketch-bar [hidden] { display: none !important; }
sketch-pad sketch-bar button, sketch-pad sketch-bar label { flex: none; box-sizing: border-box; width: max(44px, 2.6rem); height: max(44px, 2.6rem); padding: 0; display: inline-grid; place-items: center; border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-bg, #f4f4f4); color: inherit; }
sketch-pad sketch-bar button:disabled { opacity: 0.35; }
sketch-pad sketch-bar button[name="record"] svg { color: #d22; }
/* the button that matters now: Record on an empty pad and while it records, else Play */
sketch-pad[empty] sketch-bar button[name="record"], sketch-pad:not([empty], [recording], [counting]) sketch-bar button[name="play"], sketch-pad:is([recording], [counting]) sketch-bar button[name="record"] { background: var(--color-accent, teal); color: var(--color-on-accent, white); border-color: transparent; }
sketch-pad:is([recording], [counting]) sketch-bar button[name="record"] svg { color: inherit; }
/* the view: a native select, unseen, over its icon */
sketch-pad sketch-bar label { position: relative; }
sketch-pad sketch-bar label select { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; font: inherit; cursor: pointer; }
sketch-pad sketch-bar label:has(select:focus-visible) { outline: 2px solid var(--color-accent, teal); outline-offset: 1px; }
/* Six taps still fit between the page edges at 320px. */
@media (max-width: 22rem) { sketch-pad sketch-bar { justify-content: space-between; } sketch-pad sketch-bar > span[name="end"] { margin-left: 0; gap: var(--space-1); } sketch-pad sketch-bar, sketch-pad sketch-bar > span { gap: 0; } sketch-pad sketch-bar button, sketch-pad sketch-bar label { width: 44px; height: 44px; } }
/* what to do now: one short line over the foot of the music, there only when it says something;
   held at its left edge, so a longer line grows to the right and moves nothing */
sketch-pad sketch-stage > output { position: absolute; z-index: 5; left: 0.5rem; bottom: 0.5rem; box-sizing: border-box; max-width: calc(100% - 1rem); height: calc(1.3em + 0.6rem); padding: var(--space-1) var(--space-3); border-radius: 1rem; background: var(--color-surface, white); box-shadow: 0 0.1rem 0.5rem #0002; font-size: 0.85rem; line-height: 1.3; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; color: var(--color-text-info, gray); pointer-events: none; transition: opacity 0.2s; }
sketch-pad sketch-stage > button[name="retry"] { position: absolute; z-index: 6; right: 0.5rem; bottom: 0.5rem; min-width: 44px; min-height: 44px; padding: 0 var(--space-3); border: 0; border-radius: 1rem; background: var(--color-accent, teal); color: var(--color-on-accent, white); font: inherit; font-weight: 600; }
sketch-pad sketch-stage > button[name="retry"][hidden] { display: none; }
sketch-pad sketch-stage > output:empty { opacity: 0; }
sketch-pad sketch-stage { position: relative; flex: 1 1 0; min-height: 3.5rem; display: flex; flex-direction: column; }
sketch-pad sketch-stage piano-roll { flex: 1 1 0; min-height: 0; }
/* the other view of the same clip: it takes the roll's box, so switching moves nothing */
sketch-pad sketch-stage note-fall { flex: 1 1 0; min-height: 0; }
/* as the page's tool, its columns run edge to edge like the keys under them */
sketch-pad[data-slot="tool"] sketch-stage note-fall { margin-inline: calc(-1 * var(--band-pad-x, 0px)); }
sketch-pad sketch-stage [hidden] { display: none; }
sketch-pad sketch-count { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; pointer-events: none; font-size: clamp(4rem, 20vmin, 9rem); font-weight: 800; font-variant-numeric: tabular-nums; color: var(--color-accent, teal); text-shadow: 0 0 0.5rem var(--color-bg, white); }
sketch-pad sketch-count[hidden] { display: none; }
sketch-pad sketch-count[beat] { animation: sketch-beat 0.25s ease-out; }
@keyframes sketch-beat { from { transform: scale(1.25); opacity: 0.6; } }
@media (prefers-reduced-motion: reduce) { sketch-pad sketch-count[beat] { animation: none; } }
sketch-pad sketch-list { position: absolute; inset: 0; overflow: auto; overscroll-behavior: contain; }
sketch-pad sketch-list[hidden] { display: none; }
sketch-pad sketch-list ol { margin: 0; padding: 0; list-style: none; }
sketch-pad sketch-list li { display: flex; flex-wrap: wrap; align-items: center; gap: var(--space-1); margin: 0 0 var(--space-2); }
sketch-pad sketch-list li span { flex: 1 1 12rem; }
sketch-pad sketch-list li button, sketch-pad sketch-list > button { min-width: 2.75rem; min-height: 2.75rem; border: 1px solid var(--color-border, #0002); border-radius: var(--radius, 0.5rem); background: none; color: inherit; }
sketch-pad sketch-list li[selected] span { font-weight: 600; }
sketch-pad section[name="share-menu"] { position: fixed; inset: var(--menu-top, 6rem) auto auto var(--menu-left, 0.4rem); margin: 0; padding: var(--space-2); border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-surface, white); color: inherit; box-shadow: 0 0.4rem 1.5rem rgb(0 0 0 / 0.25); }
sketch-pad section[name="share-menu"]:popover-open { display: grid; gap: var(--space-1); }
sketch-pad section[name="share-menu"] button:disabled { opacity: 0.45; }
sketch-pad section[name="share-menu"] small { max-width: 12rem; padding: 0 var(--space-1); font-size: 0.85rem; color: var(--color-text-info, gray); }
sketch-pad section[name="share-menu"] small[hidden] { display: none; }
sketch-pad section[name="share-menu"] button { display: inline-flex; align-items: center; gap: var(--space-2); min-height: 2.75rem; padding: 0 var(--space-3); border: 0; border-radius: var(--radius, 0.5rem); background: var(--color-bg-2, #eee); color: inherit; font: inherit; font-weight: 600; text-align: left; }
sketch-pad sketch-bar button[name="track"] { font: inherit; font-size: 0.72rem; letter-spacing: -0.04em; font-weight: 700; line-height: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 1px; }
sketch-pad section[name="tracks"] { position: fixed; inset: var(--menu-top, 6rem) auto auto min(var(--menu-left, 0.4rem), calc(100vw - min(18rem, 100vw - 0.8rem) - 0.4rem)); width: min(18rem, calc(100vw - 0.8rem)); box-sizing: border-box; max-height: calc(100dvh - var(--menu-top, 6rem) - 0.4rem); margin: 0; padding: var(--space-2); border: 1px solid var(--color-border, #0003); border-radius: var(--radius, 0.5rem); background: var(--color-surface, white); color: inherit; box-shadow: 0 0.4rem 1.5rem rgb(0 0 0 / 0.25); overflow: hidden; }
sketch-pad section[name="tracks"]:popover-open { display: grid; grid-template-rows: minmax(0, 1fr) auto auto; gap: var(--space-2); }
/* its own scroll: the rows go under their legend, Add a track and Sound stay in reach */
sketch-pad section[name="tracks"] fieldset { margin: 0; padding: 0; border: 0; display: grid; grid-template-rows: minmax(0, 1fr); gap: var(--space-1); min-height: 0; }
sketch-pad section[name="tracks"] [name="list"] { overflow-y: auto; overscroll-behavior: contain; min-height: 0; }
sketch-pad section[name="tracks"] legend { padding-bottom: var(--space-1); font-size: 0.85rem; color: var(--color-text-info, gray); }
sketch-pad section[name="tracks"] [name="list"] { display: grid; gap: var(--space-1); }
sketch-pad section[name="tracks"] [name="list"] [name="row"] { display: flex; align-items: center; gap: var(--space-1); }
sketch-pad section[name="tracks"] [name="list"] [name="row"] > label { flex: 1 1 auto; min-width: 0; }
sketch-pad section[name="tracks"] button { display: inline-flex; align-items: center; justify-content: center; gap: var(--space-2); min-width: 44px; min-height: 44px; padding: 0 var(--space-2); border: 0; border-radius: var(--radius, 0.5rem); background: var(--color-bg-2, #eee); color: inherit; font: inherit; font-weight: 600; }
sketch-pad section[name="tracks"] button[name="mute"][aria-pressed="true"] { background: var(--color-text, #222); color: var(--color-bg, #fff); }
sketch-pad section[name="tracks"] [name="list"] label { display: flex; align-items: center; gap: var(--space-2); min-height: 44px; padding: 0 var(--space-2); border-radius: var(--radius, 0.5rem); cursor: pointer; }
sketch-pad section[name="tracks"] [name="list"] label:has(input:checked) { background: var(--color-text, #222); color: var(--color-bg, #fff); }
sketch-pad section[name="tracks"] [name="list"] label:has(input:focus-visible) { outline: 2px solid var(--color-accent, teal); outline-offset: 2px; }
sketch-pad section[name="tracks"] [name="list"] input { position: absolute; opacity: 0; pointer-events: none; }
sketch-pad section[name="tracks"] [name="list"] small { font-weight: 400; opacity: 0.8; }
sketch-pad section[name="tracks"] label[name="sound"] { display: grid; gap: var(--space-1); font-size: 0.85rem; color: var(--color-text-info, gray); }
sketch-pad section[name="tracks"] select { min-height: 44px; font: inherit; color: var(--color-text, inherit); }
`;


