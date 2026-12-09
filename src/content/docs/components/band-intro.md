---
title: "<band-intro>"
description: "A lesson step's intro line, folded to one row on a phone with a More to read the rest."
---

Right before a step's [`<jam-band>`](/docs/components/jam-band), the intro sentence used to push the band
far down a phone screen. This shows it as one line with a **More** button; the full text is always in
the DOM, so a screen reader reads all of it whether or not it's open. Only the picture is clipped for
sighted readers, and only when the line doesn't fit.

```html
<band-intro>Enough drills. Press play, the band counts you in. Yellow keys are the chord, blue is the bass.</band-intro>
```

<band-intro>Enough drills. Press play, the band counts you in. Yellow keys are the chord, blue is the bass.</band-intro>

Attribute `open` reflects whether the full text is showing (set by the button; no attribute to set
yourself). No events out.
