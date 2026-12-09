---
title: "<recording-list>"
description: "Projects and scratches: everything you played, saved on this device."
---

Everything you played, as you played it: one scratch each time you open the app, kept in IndexedDB on this device (`src/lib/store/recordings.js`, the `recording` document in [your data](/docs/data)). Named ones, the projects, come first, then the scratches, newest first. Each row shows its date, how long it is and how many notes; it opens on Home, where it plays again, and the sketches cut from it open in [the sketchpad](/tools/sketchpad).

```html
<recording-list></recording-list>
```

No attributes. ✎ names one (a name makes a scratch a project; an empty name makes it a scratch again), 🗑 deletes it, with Undo. Nothing is deleted any other way: no expiry, no limit. The page is [Projects and scratches](/recordings).
