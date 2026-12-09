---
title: "<progress-view>"
description: "What you've found, and the clears, right after the lesson list."
---

[Your progress](/progress) is the same [`<lesson-list>`](/docs/components/lesson-list) `/ex` has (done marks, counts, no separate meter), then `<progress-view>`: [what you've found](/docs/data) (every chord, interval and scale you've played, by day, newest first, one [`<entry-card>`](/docs/components/entry-card) each, the [`<favourites-list>`](/docs/components/favourites-list) look), and the clears. A small trash icon shows under the lessons once any are done ("Clear lessons") and under found once there's any ("Clear found"); "Start over" at the bottom clears both. Each acts at once, with an inline "Cleared · Undo" for the visit, the same wording and six seconds as a scratch going to trash on [Projects and scratches](/recordings): no confirm dialog.

```html
<progress-view></progress-view>
```

No attributes or events: it reads [your progress and finds](/docs/data), kept on this device.
