---
title: "<progress-view>"
description: "Steps done, a Start over, and what you've found, by day."
---

[Your progress](/progress): a meter and "N of M steps done", a Start over at the bottom (a native dialog says what it clears, lesson progress, your last step and what you've found, and what stays, scratches, projects, favourites and settings; after it, an Undo toast lasts the visit), its two sections each with their own small clear too (lessons, found), and [what you've found](/docs/data) (every chord, interval and scale you've played), by day, newest first.

```html
<progress-view data-total="14"></progress-view>
```

`data-total` is the number of lesson steps there are, baked in at build time (`tools/gen-lesson-list.mjs` writes it, kept in step with [`<lesson-list>`](/docs/components/lesson-list)'s), so the first line shows at once; the done count and what you've found come from reading [your progress and finds](/docs/data), kept on this device. No events.
