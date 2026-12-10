/* the flow strip over home's canvas (<scratch-loop> on <note-scratch flow>), put in the page once */
export const FLOW_STYLE = `
flow-strip { position: absolute; z-index: 2; top: 0; left: 0; right: 52px; display: flex; align-items: center; gap: var(--space-2); height: 44px; flex: none; visibility: hidden; opacity: 0; transition: opacity 0.2s; }
flow-strip[playing] { visibility: visible; opacity: 1; }
flow-strip [name="span"] { position: relative; flex: 1; height: 38px; border-radius: 6px; background: color-mix(in srgb, var(--color-hint-deep, #e9a90f) 14%, transparent); overflow: hidden; }
flow-strip [name="span"] b { position: absolute; height: 4px; border-radius: 2px; background: var(--color-text, #222); }
flow-strip [name="span"] b[pass] { top: 0 !important; bottom: 0; height: auto; border-radius: 0; opacity: 0.35; }
flow-strip [name="span"] b[layer] { background: var(--color-hint-deep, #e9a90f); }
flow-strip [name="head"] { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--color-accent, teal); }
flow-strip [name="what"] { position: absolute; left: 0.3rem; top: 100%; font-size: 0.8rem; white-space: nowrap; color: var(--color-text-info, gray); }
flow-strip button { height: 44px; min-width: 44px; display: inline-flex; align-items: center; justify-content: center; gap: var(--space-1); }
@media (max-width: 24rem) { flow-strip button { padding: 0; } flow-strip button > span { display: none; } }
@media (prefers-reduced-motion: reduce) { flow-strip { transition: none; } }
`;
