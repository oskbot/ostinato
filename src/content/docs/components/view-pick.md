---
title: "<view-pick>"
description: "How to show notes, as one button that opens the choices."
---

One 44px button showing the current view's picture, named "View: Falling notes". It opens a popover under it, the same look as the piano bar's tempo, with the views as a radio group, picture and word. Picking one closes it.

```html
<view-pick views="fall names chord staff midi" value="fall"></view-pick>
```

Attributes: `views` (ids in order: `fall`, `names`, `chord`, `staff`, `midi`), `value`. Event: `view:change { view }`. It stores nothing: the page decides what a choice changes. On [home](/docs/components/note-scratch) a notation choice is the one app-wide setting.
