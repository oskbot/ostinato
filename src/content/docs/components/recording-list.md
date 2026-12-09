---
title: "<recording-list>"
description: "Projects and scratches: everything you played, saved on this device."
---

Everything you played, as you played it: one scratch each time you open the app, kept in IndexedDB on this device (`src/lib/store/recordings.js`, the `recording` document in [your data](/docs/data)). Named ones, the projects, come first, then the scratches, newest first. Each row shows its date, how long it is and how many notes; it opens on Home, where it plays again, and the sketches cut from it open in [the sketchpad](/tools/sketchpad).

```html
<recording-list></recording-list>
```

No attributes. Under the projects and scratches, **Songs and jams**: the band's built-in ones (every riff and every chord loop a lesson plays, `BUILT_INS` in `src/lib/music/projects.js`), each opening in the Sketchpad as tracks, yours at the first change; a song or jam made yours lists as "Song · 3 tracks". Each row opens in the [Sketchpad](/docs/components/sketch-pad) too (its loop and layers as tracks, edits saved back). ✎ names one (a name makes a scratch a project; an empty name makes it a scratch again). 🗑 moves it to the trash, with "Moved to trash · Undo" for a few seconds. The trash is folded at the bottom of the list: restore one, delete one for ever, or empty it; what sits there 30 days is deleted on its own. Nothing else is ever deleted: no expiry, no limit. The page is [Projects and scratches](/recordings).
