const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./Cb4eJLRt.js","./DbV0yl__.js","../entry/payload.DSmR2FwN.js","./BQ3v0usz.js","./B20rPE3z.js","./C3-DIem_.js","./BT5JyE-M.js","./DGzeX1-v.js","./D00mNoEy.js","./DO9GwMbt.js","./lLGdSnQX.js","./C3hmfCgA.js","./BHPjK4YS.js","./r8uNZtZt.js","./BrjzBQEc.js","./SDDiPAR2.js","./GRSxHRgS.js","./Cv48had0.js","./CpQwIHd1.js","./BF7sIcWK.js","./CQu4vP-O.js","./xihZhYs_.js","./CgRq04Si.js","./2guJpETD.js","./BGXZSFZe.js","./BBJtn-ne.js","./B01jaFJz.js","./CDxhYj7Y.js","./GEZjUExd.js","./Db315vz6.js","./D1NV4rsu.js","./CdDEZiYE.js","./CBuvPtb-.js","./CnUQU9mj.js","./Dhg_iIKZ.js","./BgQOzjiC.js","./BDKsbc3d.js","./CC3K1GM1.js","./BYsaUx1r.js","./c7KGItnb.js","./CnQ2cInd.js","./ECqpJxej.js","./C8p8lK7U.js","./BqJjTNf6.js","./C2Pc80ae.js","./b9XbV-0O.js","./DdDWszA6.js","./BjS6JcYg.js","./BC5S4sCx.js","./CVUL-6oe.js","./lRYlBTa0.js","./BkkokFGs.js","./CJaJsVoN.js","./BepMZACJ.js","./BLkA7q4D.js","./C686a5qG.js","./BZia5N7o.js","./BBdh3yvF.js","./Cqyl1fas.js","./hMbGcWpW.js","./CLkVrD8z.js","./CpXIYKvj.js","./Dn7kg_eu.js","./DgTtTKbC.js","./BJhtvKB3.js","./DYPclVvB.js","./DAP1up1y.js","./D67E7mhN.js","./Cibh_Ep-.js","./DoWjpM9n.js","./DnnwWFfc.js","./D_orQ800.js","./BYwlDpqx.js","./CYRtgHuK.js","./DOf87LR1.js","./BkgJvhs2.js","./BfDJlDux.js","./BCx5sQH0.js","./C3dR2GMb.js","./r-7cw_9M.js","./jpLPSLAe.js","./DwPfuNJV.js","./DGgOxX49.js","./CM7g9qGX.js","./qLAR-hVA.js","./g5l0jtQE.js","./BJ5rRnG_.js","./Op5dVOHV.js","./DgE152xn.js","./bhTj_SAF.js","./CRziPQTB.js","./BU6gGbIA.js"])))=>i.map(i=>d[i]);
import{t as e}from"./P3Pd_6ND.js";import"./DMXslLys.js";import{t}from"./DUTjbZNf.js";var n="---\ntitle: \"Clips and links\"\ndescription: \"The clip: notes in time and what plays them. How clips are written in a link, so anyone can write another editor or player for them.\"\n---\n\nA clip is a few bars of notes and what plays them. The [sketchpad](/tools/sketchpad) records, edits and shares one. It is plain data, kept in `src/lib/music/clip.js`, with nothing in it about pianos or pages:\n\n```js\n{ bpm: 90, beats: 4, steps: 16, bars: 4, swing: 0.5,\n  program: 0, drums: false, sound: null, muted: false,\n  notes: [{ midi: 57, step: 0, len: 16, vel: 80 }, …] }\n```\n\n| Field | |\n| --- | --- |\n| `bpm` | tempo, beats per minute (20 to 300) |\n| `beats` | beats in a bar: 4 in 4/4, 3 in 3/4 |\n| `steps` | steps in a bar, a whole number in each beat: 16 is sixteenths in 4/4, 12 triplet eighths in 4/4 or sixteenths in 3/4 |\n| `bars` | how many bars (1 to 8) |\n| `swing` | where the off-beat half of each beat lands, as a part of the beat: 0.5 straight, 0.67 a triplet swing (the band's grooves use the same) |\n| `program` | the [General MIDI](https://en.wikipedia.org/wiki/General_MIDI) program: 0 piano, 24 nylon guitar, 33 bass |\n| `drums` | the channel 10 kit instead: `midi` is then the GM drum key (36 kick, 38 snare) |\n| `sound` | one of our own synths by id (`fm-epiano`, `pad`, `bell`), or none. A player without it plays `program` instead; the sketchpad does that today, so a clip recorded on one of them is heard as a piano |\n| `notes` | `midi` (60 is middle C), `step` where it starts and `len` how long, both in steps, and `vel`, MIDI velocity 1 to 127 (100, the keys' own, when left out) |\n\n## In a link\n\nThe link carries clips in its hash, after `#`. Nothing is kept on a server.\n\n```\n#1/<bpm>/<beats>.<steps in a beat>/<bars>[/<header option>…]/<clip>/<clip>…\nclip:   p<program> or d (drums)  [/<clip option>…]  /<group>/<group>…\ngroup:  <step>-<len>-<note>.<note>…    notes that start and end together\nnote:   <midi> or <midi>v<velocity>\n```\n\n| Option | Where | |\n| --- | --- | --- |\n| `s<n>` | header | swing, in hundredths of a beat: `s67`. Left out when straight |\n| `b<n>` | clip | its own bars, when not the header's: a one-bar drum loop under four bars of chords is `d/b1` |\n| `n<id>` | clip | one of our synths by id: `p4/nfm-epiano` |\n| `m` | clip | muted: kept and shown, not heard (a track switched off in the sketchpad): `p33/m` |\n\nAm, F, C and G on the piano, a bar each:\n\n```\n#1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62\n```\n\nThe same with a one-bar kick and snare, the snare softer, and swing:\n\n```\n#1/90/4.4/4/s67/p0/0-16-57.60.64/…/d/b1/0-1-36/4-1-38v70/8-1-36/12-1-38\n```\n\n## Rules for readers, so links keep working\n\n- The first field is the version. Another version opens nothing (\"this link isn't one this version can open\"), never something wrong.\n- A word `p<n>` or `d` starts a clip. A player that shows one clip, like the sketchpad, keeps the others and writes them back out untouched.\n- Any other word that starts with a letter is an option. One you don't know, skip it and keep it: write it back in the same place (the header's, or its clip's) when you write the link again. That is how later options (a key, a chord name, an effect) can arrive without a new version.\n- Only letters, digits, `-`, `.` and `/`: chat apps and share sheets leave them alone. Anything after the last letter or digit (a `.` or `)` a chat app stuck on) is ignored, and a percent-encoded link reads the same.\n\n## How long\n\nA link is at most 2000 characters after the `#`, and 8 bars: enough for a four-chord loop (about 70 characters) or a busy eight-bar melody (about 1000), not a whole song. The sketchpad stops recording at 8 bars, and says so when a clip is too busy to fit; nothing is cut without telling you.\n",r='---\ntitle: "Colors"\ndescription: "Light or dark as your device is set, and colour that never carries meaning on its own."\n---\n\nostinato is light or dark the way your device is set.\n\nThe interface is ink on paper, kept quiet so the music stands out. Text sits at 7:1 contrast or more, the strictest web standard (WCAG AAA), in the spirit of Protesilaos Stavrou\'s [Modus themes](https://protesilaos.com/emacs/modus-themes).\n\nThe piano has its own colours, the same in light and dark: a warm black body, ivory and black keys, and yellow for the keys to play.\n\nColour never carries meaning on its own here: done steps also get a ✓, the current one a ▸, wrong answers say so in words, and screen readers hear all of it.\n\n## For developers\n\nEverything uses the CSS variables in `src/lib/css/variables.css`: `--color-text`, `--color-bg`, `--color-surface`… for the interface, `--color-piano`, `--color-note-white`, `--color-note-black`, `--color-hint` for the piano. `html[data-theme]` is light or dark; without it the device decides.\n',i=`---
title: "<ai-chat>"
description: "Talk with an AI you bring. It plays and lights keys, reads the page and opens lessons."
---

\`\`\`html
<ai-chat></ai-chat>
\`\`\`

In the ☰ menu: **Ask the AI**. It opens at the top, so the piano stays in reach below.

Bring your own [OpenRouter](https://openrouter.ai/keys) key; the free models work. The key is kept on this device only and goes straight from your browser to OpenRouter. ostinato has no server and never sees it. "Forget my key" in AI settings removes it.

The AI can use the site's tools: play notes or a chord, light keys for you to find, read the page you're on, list the lessons and open one. Ask "show me an A minor chord" and it plays it on the piano.

Answers can be read aloud with your browser's own voice (AI settings, "Read answers aloud"). That needs no key and stays on the device.

Free models have limits: if one is busy, wait a minute or pick another in AI settings.

Reflects \`ready\` once there's a key and \`busy\` while it thinks. Settings are kept as \`ostinato:ai\` ([your data](/docs/data)). The tools live in \`src/lib/ai/tools.js\`, one set for every AI that will use them.
`,a=`---
title: "<band-intro>"
description: "A lesson step's intro line, folded to one row on a phone with a More to read the rest."
---

Right before a step's [\`<jam-band>\`](/docs/components/jam-band), the intro sentence used to push the band
far down a phone screen. This shows it as one line with a **More** button; the full text is always in
the DOM, so a screen reader reads all of it whether or not it's open. Only the picture is clipped for
sighted readers, and only when the line doesn't fit.

\`\`\`html
<band-intro>Enough drills. Press play, the band counts you in. Yellow keys are the chord, blue is the bass.</band-intro>
\`\`\`

<band-intro>Enough drills. Press play, the band counts you in. Yellow keys are the chord, blue is the bass.</band-intro>

Attribute \`open\` reflects whether the full text is showing (set by the button; no attribute to set
yourself). No events out.
`,ee='---\ntitle: "<beat-tap>"\ndescription: "Keep time: a click or drums, you tap along, and each tap is drawn where it was heard."\n---\n\nA pulse plays, a click or a drum pattern, and you tap along on any key or on the pad. Each tap is a\nstrip in its bar, under the beat it was aimed at. When the bars are over it says whether you stayed\nwith it, rushed (earlier tap after tap) or dragged (later and later). A constant delay from speakers\nor keys is never called late: only how your taps move.\n\n```html\n<beat-tap bpm="80" bars="2" on="2 4" rows="36:X.......X......." you="38"></beat-tap>\n```\n\n<beat-tap bpm="80" bars="2" on="2 4" rows="36:X.......X......." you="38"></beat-tap>\n\nThe kit shows as a read-only [`<step-grid>`](/docs/components/jam-band), the beats numbered over it; under it one lane per bar, each beat\'s line right under its first step, your taps drawn where they were heard. A tap that doesn\'t count says why at once, under the lanes.\n\nAttributes: `bpm` (set on Play unless you changed the bar\'s tempo here; there is one tempo, the\nbar\'s), `beats` (4), `bars` (4), `on` (the beats you tap, 1-based; every beat when left out), `rows`\n(drums instead of the click: a pattern id like `rock`, or rows as `<step-grid>` takes them), `you` (a\nGM drum key the pad sounds). Reflects `playing` and `done`.\n\nEvents: `jam:end { bars, full, passed, verdict, dropped }` when it stops. `passed` is three taps of every four\nbeats you were to tap. The judging is `tempoJudge` in `ui/jam-judge.js`, tested in `tests/tempo-judge.js`.\n\n## A tune to copy\n\nWith `notes`, it is a one-bar tune to copy instead, one thing at a time: **watch** (▶ plays it, each\nbeat lit, on the keys too), **your turn** (a bar counted in, then you tap it on any key or the pad; a\nhand and an outline sit on the beat to tap now and on its key), and **what I heard** (your taps played\nback, each beat marked: tapped, a rest kept silent, a rest you filled, a note you missed; the wrong beat\nshakes and ▶ shows it again). Your delay is taken out first, so a late sound is never a mistake.\n\n```html\n<beat-tap notes="60" rest="3" bpm="80" move after="That silence is a rest."></beat-tap>\n```\n\n<beat-tap notes="60" rest="3" bpm="80" move after="That silence is a rest."></beat-tap>\n\nAttributes: `notes` (MIDI, one per beat; one number for every beat), `rest` (the silent beats,\n1-based), `bpm`, `move` (tap a beat to put the rest there; the tune plays again so), `after` (words\nshown once it\'s played right; with `move`, only once the rest has moved), `keep` (a concept, `rest`: played right, your tune is kept as your own project, "Saved" said only once it\'s stored), `bare` (nothing lit on the keys, no hand). Reflects `phase` (`watch`,\n`turn`, `heard`) and `playing`. Events: `jam:end { passed, plan, states, offset, notes, rest }` after\neach turn, `tune:change { notes, rest }` when the rest moves, `tune:kept { concept, id }` once it\'s stored. Judged by `tuneJudge` in\n`ui/jam-judge.js`, tested in `tests/tune-judge.js`.\n',te=`---
title: "<chord-shapes>"
description: "Every chord a step needs, side by side before you play: see, hear and try each."
---

What a step asks of your hands, all together before you press Play: each chord as a small picture of keys with its name, in order. Tap one to hear it; its keys stay lit on the dock so you can find and try it there.

\`\`\`html
<chord-shapes chords="Am F C G"></chord-shapes>
\`\`\`

<chord-shapes chords="Am F C G"></chord-shapes>

| Attribute | |
| --- | --- |
| \`chords\` | chord symbols in order, space separated or JSON; each drawn as the band voices it, a repeat once |

Property \`shapes = [{ caption, midi, marks }]\` instead of \`chords\`: exact keys, for the band's own voicings and a riff's notes. Every picture spans the same keys, so you can see what moves.

[\`<jam-band>\`](/docs/components/jam-band) shows one above its Play, made from its chords (or its riff) and the parts you play, so a lesson with a band needs nothing more. A lesson with a loop and no band declares one.

Events out: \`notes:play { midi }\` from each [\`<key-map>\`](/docs/components/key-map), \`notes:show { midi }\`.
`,ne=`---
title: "<chord-view>"
description: "A chord: its name, its notes, a small keyboard, and buttons to hear it."
---

\`\`\`html
<chord-view name="Dm7"></chord-view>
\`\`\`

<chord-view name="Dm7"></chord-view>

\`name\` is a chord symbol: C, Am, G7, Fmaj7, Dm7, F#m, Bm7b5… Its buttons send \`notes:play { midi, gap }\`, so the dock plays it and lights the keys.
`,re='---\ntitle: "<device-panel> & <device-params>"\ndescription: "Device controls and parameter tables generated from one declaration."\n---\n\nEvery device (input, note effect, instrument, audio effect) declares its parameters once as data via `registerDevice()` in `src/lib/audio/devices.js`: `{ id, label, kind, range, default, unit?, midi? }`. Audio effects live in their own plugin folders under `src/lib/plugins/audio-fx/<id>/` (see [Plugins](/docs/plugins)).\n\n`<device-panel device="reverb">` renders the live controls in the dock\'s device row ([`<piano-app>`](/docs/components/piano-app)), persists non-default values to `ostinato:devices` (`src/lib/store/devices.js`), emits `device:param { device, param, value, source }` on `document`, and stays in sync when a MIDI controller moves the mapped CC.\n\n```html\n<device-panel device="reverb"></device-panel>\n<device-params device="reverb"></device-params>\n```\n\nIn a lesson, put the panel on the page and have a quest wait on it with `param="<device>.<param>"` and `min` or `max`: [The room](/ex/practice/002-the-room) does this with reverb. On a phone the panel moves up with the task card, so the knob, the task and the keys are on screen together. Every registered device needs a lesson like that (`tests/content.js`).\n\n## Reverb parameters (generated from declaration)\n\n<device-params device="reverb"></device-params>\n\n## Live panel\n\n<device-panel device="reverb"></device-panel>\n',ie=`---
title: "<ear-quiz>"
description: "Ear training: it plays a chord you can't see, you say what it was."
---

\`\`\`html
<ear-quiz kinds="major minor" rounds="8"></ear-quiz>
\`\`\`

<ear-quiz kinds="major minor" rounds="4"></ear-quiz>

A wrong answer plays both chords side by side, so you hear the difference.

| Attribute | |
| --- | --- |
| \`kinds\` | what to tell apart: \`major minor 7 maj7 m7\` (default "major minor") |
| \`rounds\` | how many in a go (8) |

Events out: \`notes:play { midi, gap, hidden: true }\` (the dock plays without lighting keys), and \`quiz:end { right, total, passed }\`, passed at 3 out of 4 or better.
`,ae=`---
title: "<entry-card>"
description: "A library card with quick actions: play it where it is, or open its menu."
---

A card in the library. The link inside opens the entry; along its foot, ▶ plays it right there and ⋯ opens its menu. A right click (or a long press on a phone) opens the same menu where you pressed.

\`\`\`html
<entry-card notes="57 60 64" label="A minor">
  <a href="/library/chords/Am"><strong>Am</strong><small>A C E</small></a>
</entry-card>
\`\`\`

<entry-card notes="57 60 64" label="A minor"><a href="../../library/chords/Am"><strong>Am</strong> A C E</a></entry-card>

## Attributes

| Attribute | |
| --- | --- |
| \`notes\` | what it plays, as midi numbers (60 is middle C) |
| \`gap\` | milliseconds between notes for ▶; 0 (default) plays them together |
| \`label\` | what the buttons call it, for screen readers |

## The menu

Play, One by one, Loop, Show on the keys, Open, Copy link. With no link inside (a sound with no page), there is no Open or Copy link. It is a native popover: Escape or a tap anywhere else closes it.

## Events

\`card:play { midi, gap }\` bubbles before it plays. It plays through \`notes:play\`, as a demo, so it never counts for a quest or your collection.
`,oe=`---
title: "<favourites-list>"
description: "Everything you kept, newest first, with ▶ and a page to open."
---

[Your favourites](/favourites): every chord, scale, interval or set of notes you kept, newest first, as an [\`<entry-card>\`](/docs/components/entry-card) with a ✕ to drop it.

\`\`\`html
<favourites-list></favourites-list>
\`\`\`

No attributes or events: it reads and writes [your favourites](/docs/data), kept on this device. Starts with the fresh-visitor text ("Nothing kept yet"), the same CSS shows before its script runs (\`favourites-list:not(:defined)\`), so there's nothing to flash in.
`,se='---\ntitle: "<gm-sounds>"\ndescription: "Every General MIDI sound by family; tap one and the dock plays with it."\n---\n\n```html\n<gm-sounds family="organ"></gm-sounds>\n```\n\n<gm-sounds family="organ"></gm-sounds>\n\nThe 128 General MIDI programs and the drum kit, synthesized, no recordings. `family` shows one family only: piano, organ, brass, drums… The sound in use has `[selected]`.\n\nEvents out: `sound:select { id }`, which [`<piano-audio>`](/docs/components/piano-audio) listens for, then `notes:play` to hear it. All of them are on [the sounds page](/tools/sounds).\n',ce=`---
title: "Groovebox parts"
---

The pieces \`<jam-band>\` is made of, usable on their own. Each is plain
HTML: attributes in, DOM events out. The patterns are data in
\`src/lib/music/patterns.js\`.

\`<note-view>\`'s and \`<piano-roll>\`'s \`view\` picks how notes are written for
that one; left out, it follows the app-wide setting (the same one the dock's
⚙ and \`<jam-band>\` change), live, on every page.

### \`<note-view>\`: notes, written four ways

\`\`\`html
<note-view notes="A C E" view="names"></note-view>
<note-view notes="B D F G" view="chord"></note-view>
<note-view notes="B C E G" chord="Cmaj7" view="staff"></note-view>
<note-view notes="C E G" view="midi"></note-view>
\`\`\`

<note-view notes="A C E" view="names"></note-view>
<note-view notes="B D F G" view="chord"></note-view>
<note-view notes="B C E G" chord="Cmaj7" view="staff"></note-view>
<note-view notes="C E G" view="midi"></note-view>

A bar of walking bass on the bass clef. Timed notes are \`midi@step+length\`, 16 steps to the bar (4 is a quarter note):

\`\`\`html
<note-view chord="Dm7" clef="bass" view="staff"
  notes="38@0+4 41@4+4 45@8+4 42@12+4"></note-view>
\`\`\`

<note-view chord="Dm7" clef="bass" view="staff" notes="38@0+4 41@4+4 45@8+4 42@12+4"></note-view>

### \`<step-grid>\`: a drum machine

Each row is \`key:steps\`, by General MIDI percussion key; \`.\` rest, \`x\` hit, \`X\` accent,
\`o\` ghost. Tap a step to toggle it: it fires \`step:toggle { key, step, on, rows }\`.

\`\`\`html
<step-grid rows="42:X.x.X.x.X.x.X.x. 38:....X.......X... 36:X.....x.X......." step="4"></step-grid>
\`\`\`

<step-grid rows="42:X.x.X.x.X.x.X.x. 38:....X.......X... 36:X.....x.X......." step="4"></step-grid>

### \`<piano-roll>\`: one bar, folded

\`\`\`html
<piano-roll chord="Am" step="9" notes="45@0+6 45@8+6 41@14+2"></piano-roll>
\`\`\`

<piano-roll chord="Am" step="9" notes="45@0+6 45@8+6 41@14+2"></piano-roll>

### \`<jam-band>\`: all of it, playing

\`\`\`html
<jam-band chords='["Dm7","G7","Cmaj7","Cmaj7"]' feel="swing" voice-lead notation="staff" mute="" open></jam-band>
\`\`\`

<jam-band chords='["Dm7","G7","Cmaj7","Cmaj7"]' bpm="90" feel="swing" voice-lead notation="staff" mute="" open></jam-band>
`,le='---\ntitle: "Components"\ndescription: "The web components ostinato is made of: plain HTML elements, attributes in, DOM events out."\nline: "The elements ostinato is made of."\n---\n\nEvery part of ostinato is a custom HTML element: attributes in, DOM events out, styled by tag and state attributes, no shadow DOM, no framework inside. They\'re meant to work on any page, and to be published on npm.\n\n## The instrument\n\n- [`<piano-app>`](/docs/components/piano-app): the dock at the bottom, keys across the screen\n- [`<piano-vst>`](/docs/components/piano-vst): a keyboard wired to a synth and a MIDI picker\n- [`<piano-layout>`](/docs/components/piano-layout): a playable keyboard, made of `<piano-octave>` and `<piano-note>`\n- [`<piano-audio>`](/docs/components/piano-audio): the sound, all 128 General MIDI programs and drums\n- [`<piano-midi>`](/docs/components/piano-midi): pick a MIDI keyboard and output\n\n## Lessons\n\n- [`<entry-card>`](/docs/components/entry-card): a library card with ▶ and a ⋯ menu\n- [`<quest-list>`](/docs/components/quest-list): an exercise, with `<quest-item>`s\n- [`<quest-practice>`](/docs/components/quest-practice): Again, Loop, Next key and Every root inside a library `<quest-list>`\n- [`<ai-chat>`](/docs/components/ai-chat): talk with an AI you bring; it plays keys and opens lessons\n- [`<input-pick>`](/docs/components/input-pick): what do you play on? Opens the piano\n- [`<tone-shift>`](/docs/components/tone-shift): move one key of a sounding chord or interval\n- [`<chord-shapes>`](/docs/components/chord-shapes): every chord a step needs, side by side before you play\n- [`<key-map>`](/docs/components/key-map): a picture of keys with notes marked\n- [`<chord-view>`](/docs/components/chord-view): a chord, seen and heard\n- [`<scale-view>`](/docs/components/scale-view): a scale in any key\n- [`<scale-chords>`](/docs/components/scale-chords): the chords built on each degree of a scale\n- [`<ear-quiz>`](/docs/components/ear-quiz): hear a chord, name it\n\n## The band\n\n- [`<jam-band>`](/docs/components/jam-band): a band that loops your chords\n- [`<band-intro>`](/docs/components/band-intro): a step\'s intro, folded to one line on a phone\n- [`<beat-tap>`](/docs/components/beat-tap): tap along to a click or drums and see if you rush or drag\n- [Groovebox parts](/docs/components/groovebox): `<step-grid>`, `<piano-roll>`, `<note-view>`\n- [`<sketch-pad>`](/docs/components/sketch-pad): record a few bars, fix them, share them as a link ([clips and links](/docs/clips))\n- [`<note-fall>`](/docs/components/note-fall): notes as bars over the keys, rising as you play or falling onto them\n- [`<gm-sounds>`](/docs/components/gm-sounds): every sound, by family\n- [`<device-panel>`](/docs/components/device-panel): device controls and `<device-params>` tables generated from one declaration\n\n## Around the site\n\n- [`<link-preview>`](/docs/components/link-preview): cards for links in text\n- [`<key-shortcuts>`](/docs/components/key-shortcuts): the page\'s accesskey shortcuts\n- [`<note-scratch>`](/docs/components/note-scratch): Home\'s workspace, play and keep the last phrase\n- [`<recording-list>`](/docs/components/recording-list): Projects and scratches, everything you played\n- [`<favourites-list>`](/docs/components/favourites-list): everything you kept, newest first\n- [`<progress-view>`](/docs/components/progress-view): steps done and what you\'ve found\n- [`<lesson-list>`](/docs/components/lesson-list): the path, by stage\n',ue=`---
title: "<input-pick>"
description: "Asks what you play on: the keys on the screen, a MIDI keyboard, or the computer keys. Opens the piano for you."
---

\`\`\`html
<input-pick></input-pick>
\`\`\`

<input-pick></input-pick>

The first lesson asks this, once. Until you answer, the piano at the bottom stays closed, so the first thing a new person sees is a question, not a wall of keys.

The keys on the screen are always offered first: a phone or tablet with nothing plugged in is a full way to learn here. A MIDI keyboard shows only where the browser has Web MIDI (not on iPhone or iPad); the computer keys only with a real keyboard and mouse.

Choosing opens the piano. MIDI also asks the browser for permission and opens the piano settings, where you see your keyboard arrive.

Reflects \`picked\` once chosen. Fires \`input:change { input }\` on document; kept as \`input\` in \`ostinato:device\` ([your data](/docs/data)).
`,de='---\ntitle: "<jam-band>"\ndescription: "A small band that loops your chords: drums, bass and piano you can see into, with feedback on what you played."\n---\n\nA backing band that loops a chord progression. You play along on the dock; it lights the chord now and next, and when you stop it tells you how it went. Open "The band" to see each part as data: drums on a step grid you can edit, bass and piano as a piano roll and as notes.\n\n```html\n<jam-band chords=\'["Am","F","C","G"]\' bpm="70"></jam-band>\n<jam-band chords=\'["Dm7","G7","Cmaj7","Cmaj7"]\' feel="swing" voice-lead></jam-band>\n```\n\n<jam-band chords=\'["Am","F","C","G"]\' bpm="70"></jam-band>\n\n## Attributes\n\n| Attribute | |\n| --- | --- |\n| `chords` | JSON list of chord symbols, one bar each |\n| `bpm`, `beats` | tempo, and beats in a bar (4) |\n| `feel` | `rock` (default), `swing` or `house`: picks the patterns and sounds |\n| `riff` | a riff from a song, as clips (`src/lib/music/riffs.js`, say `gypsy-woman`): the band plays its bass and keys note for note over its drums, instead of patterns on chords. The lit keys are the next notes of the parts you play, the chord line follows the changes inside a bar, and after a round your notes are drawn as strips in the part\'s roll, under the band\'s, with no word on timing. Its fold adds the looped bars to your sketch |\n| (any) | its fold opens this band in the [sketchpad](/tools/sketchpad), every part a track (organ or piano, bass, drums), the part you play muted, the chords over the bars (`?song=` or `?jam=`) |\n| `bars` | with `riff`: the bars to loop, `1 3` or `1-4` (all when left out) |\n| `voice-lead` | each chord in the shape nearest the one before |\n| `drums`, `bass`, `piano` | pattern ids, to choose other than the feel\'s |\n| `notation` | how notes are written: `names`, `chord`, `staff`, `midi`; left out, it follows (and changes) the app-wide setting the dock\'s ⚙ has |\n| `mute` | parts that stay quiet, space separated (default `piano`: that\'s you; with `riff`, `bass` too can be yours) |\n| `open` | the band\'s parts shown |\n\nAbove its Play it shows what you play as [`<chord-shapes>`](/docs/components/chord-shapes): each chord of the parts you play (or, with `riff`, each shape and the bass notes), to see, hear and try first.\n\nReflects `playing`. Methods `start()` and `stop()`; Space plays.\n\n## Events\n\n`jam:end { bars, full, passed }` when it stops; `passed` is a full round with every chord found. `notes:show` on start, so the dock moves to the chords. `pattern:change { part, pattern }` when a drum step is tapped.\n\nIt\'s built from the [groovebox parts](/docs/components/groovebox); the patterns are data in `src/lib/music/patterns.js`.\n',fe='---\ntitle: "<keep-list>"\ndescription: "Your favourites from the dock: practise one on the keys, open its page, add it to the sketch."\n---\n\nYour favourites, one tap from the dock. The dock\'s door (a starred square at the start of its bar) opens a list just above the keys, newest first. Each row has:\n\n- ▶ to practise it: the list closes, the keys show and play it once and stay lit. Play it yourself, in any octave with the kept bass lowest (C/E wants E at the bottom), and the keys turn green for a beat and go out. Nothing is counted. ▶ is pressed while you practise; press it again to stop. Leaving the page, or a lesson\'s quests starting, ends it quietly.\n- its name, a link to its library page when it has one\n- + Sketch: adds it to the sketch in progress, in a new bar after the last (a chord held a bar; a scale or an interval one note after another). On the Sketchpad it goes straight into the pad (`clip:add`); anywhere else onto the end of your stored sketch, and you stay where you are: the row says so, with the Sketchpad a tap away.\n\n```html\n<piano-app favourites="favourites"></piano-app>\n<keep-list panel="favourites" base="/"></keep-list>\n```\n\n| Attribute | |\n| --- | --- |\n| `panel` | the id of its popover; the dock\'s `favourites` attribute names the same id |\n| `base` | the site\'s root, for the links to library pages |\n| `practising` | set by it: the name you\'re practising |\n\nEvents, on `document`: `notes:show`, `notes:play` and `notes:hint { kind: "keep", midi, state, label }` to the dock (it lights the keys as `keep-hint`, `keep-hint="done"` when played, and says `label` in its bar); `clip:add { midi }` or `{ notes }` from + Sketch (only when a `<sketch-pad>` is on the page). It reads [your favourites](/favourites), kept on this device ([your data](/docs/data)).\n',o='---\ntitle: "<key-map>"\ndescription: "A picture of a few piano keys with notes marked, to show a chord or a hand shape. Tap to hear it."\n---\n\nSome piano keys with notes marked: for showing, not playing. Tap it to hear them on the dock.\n\n```html\n<key-map notes="A C E" marks="root 3rd 5th"></key-map>\n<key-map notes="G B D F" marks="1 3 5 ♭7" play="notes"></key-map>\n<key-map notes="C E G" view="text"></key-map>\n```\n\n<key-map notes="A C E" marks="root 3rd 5th"></key-map>\n<key-map notes="G B D F" marks="1 3 5 ♭7" play="notes"></key-map>\n<key-map notes="C E G" view="text"></key-map>\n\n| Attribute | |\n| --- | --- |\n| `notes` | names, low to high; each is the next key up with that name, so "G B D F" climbs. A midi number is that exact key: `52 55 60` |\n| `marks` | a word under each marked key; `_` leaves one blank |\n| `from` | the first key drawn (default the C at or below the first note) |\n| `octaves` | how many to draw (default what the notes need) |\n| `labels` | white keys named: `marked` (default), `all`, `none` |\n| `view` | `keys` (drawn), `text` (the same, as text you can copy), `names` (just the notes) |\n| `play` | `chord` (default), `notes` one by one, `none` |\n| `caption` | a name above the keys |\n| `compact` | smaller keys, for shapes side by side ([`<chord-shapes>`](/docs/components/chord-shapes)) |\n\nEvent out: `notes:play { midi, gap }` on tap. Lessons use it instead of ASCII drawings.\n',s='---\ntitle: "<key-shortcuts>"\ndescription: "Reads src/lib/ui/shortcuts.js, writes the real accesskey/aria-keyshortcuts onto each [shortcut] element, dispatches the rest, and can list them."\n---\n\n```html\n<key-shortcuts list></key-shortcuts>\n<button shortcut="play">▶ Play</button>\n```\n\nA button never carries its own key: it names the action with `shortcut="play"`, and [src/lib/ui/shortcuts.js](https://github.com/radio4000/sctlib-piano/blob/main/src/lib/ui/shortcuts.js) is the one list of action → key. `<key-shortcuts>` (wherever it sits; one on the page is enough) writes the key onto every `[shortcut]` element it finds, from then on and as more appear:\n\n- a plain letter, or `,` `.`: as `accesskey`. The browser presses it with its own modifier (Alt in Chrome on Windows and Linux, Alt+Shift in Firefox, Control+Option on a Mac); nothing else to do. Plain letters alone still only ever play the piano.\n- anything else (an arrow, a Ctrl/⌘ combo): as `aria-keyshortcuts`, for screen readers, and dispatched by `<key-shortcuts>` itself on a matching keydown — it clicks the element, unless a field, a select, a range, an open dialog or popover, or anyone who already handled the key (by calling `preventDefault`) owns it instead. A Ctrl/⌘ combo still works while typing in a field, since it can\'t collide with what you type; a bare arrow can\'t, so it leaves text fields and the on-screen keyboard\'s own arrows alone.\n\n`list` shows the shortcuts actually on the page right now as a `<dl>`, with the modifier for this browser, and keeps it fresh. The site\'s own are on [computer keys](/docs/keys).\n',c=`---
title: "<lesson-list>"
description: "The path, by stage: real links from the start, done marks and up next once it reads your progress."
---

[The lessons page](/ex): every stage, its steps as real links already in the markup (\`tools/gen-lesson-list.mjs\` writes them from the lesson files, so a fresh visitor sees the real list at once, nothing built in the browser), enhanced with ✓ on done steps and "up next" once it reads [your progress](/docs/data).

\`\`\`html
<lesson-list>
	<section>
		<h2><small>1</small> Find your way <span data-ui data-count>0 of 3</span></h2>
		<p>Make a sound, read the black keys like a map, name every white key.</p>
		<ol>
			<li><a href="/ex/intro/001-make-a-sound">Make a sound</a></li>
		</ol>
	</section>
</lesson-list>
\`\`\`

A stage still to come has no \`<ol>\` and carries \`data-soon\`. Re-run \`node tools/gen-lesson-list.mjs\` after adding, removing or renaming a lesson step; it writes the same \`<lesson-list>\` into [Your progress](/progress) too, right above [\`<progress-view>\`](/docs/components/progress-view).
`,l=`---
title: "<link-preview>"
description: "Wikipedia-style cards for links in running text: a page's title, its keys and a line about it."
---

\`\`\`html
<link-preview></link-preview>
\`\`\`

One per page, anywhere. Hover a link with a mouse, or tap it on a phone, and a card shows where it goes without leaving. On touch the first tap previews; the card's link opens the page. Try [E minor](/library/chords/Em).

It reads the linked page itself (same site only):

| From | Shown as |
| --- | --- |
| \`<meta property="og:title">\`, else the first h1 | the title |
| \`<meta name="description">\`, else the first paragraph | the line |
| \`<meta name="ostinato:notes" content="E G B">\` | keys, with [\`<key-map>\`](/docs/components/key-map) |

\`links\` is a CSS selector for which links preview (default: links in running text, not in menus or cards). Events out: \`preview:open { href }\`, and \`notes:play\` from the card's keys.
`,u='---\ntitle: "<loop-toggle>"\ndescription: "↻ beside a Play: every playable sound can loop."\n---\n\nThe one loop control, beside every Play for a sound: a 44px ↻ named "Loop: A minor". Pressed, the keys at the bottom repeat the sound at the bar\'s tempo, and it is lit while that runs. It stops from here, from the bar\'s stop, or when another sound takes the loop over.\n\n```html\n<loop-toggle notes="57 60 64" gap="0" label="A minor"></loop-toggle>\n```\n\nAttributes: `notes` (midi numbers), `gap` (ms between notes, 0 together), `duration` (ms each, default 1400), `label` (what loops: its name and the bar\'s stop). Reflects `on`. It sends `notes:play` with `loop: true` and `label`, and `notes:stop`; it listens for `player:state`.\n\nWhere: [`<chord-view>`](/docs/components/chord-view) beside Hear it, every playable [`<key-map>`](/docs/components/key-map) in its top-right corner (over the keys, so the picture is no taller; `loop="off"` when its page has its own), and the note and interval pages beside their Play buttons. Cards loop from their ⋯ menu. A tap that just plays, like a key press, has none.\n',d='---\ntitle: "<note-fall>"\ndescription: "Notes as bars over the keys, like falling-notes piano videos: what you just played rising, or a clip falling onto the keys."\n---\n\nBars in columns over the keys, a bar as long as the note. [Home](/) shows what you play rising from the keys; the [sketchpad](/tools/sketchpad) shows its clip falling onto them (choose Falling notes beside Undo). It is a view only: it plays nothing and keeps nothing.\n\n```html\n<note-fall direction="down" notes="1/90/4.4/2/p0/0-4-60/4-4-64/8-4-67/12-4-72/16-16-48.55.64"></note-fall>\n```\n\n<note-fall direction="down" notes="1/90/4.4/2/p0/0-4-60/4-4-64/8-4-67/12-4-72/16-16-48.55.64"></note-fall>\n\n## One input\n\nNotes in time: `[{ midi, on, off, vel }]`, `on` and `off` in ms from the start; a note with no `off` is still held. That is how a performance is kept, in free time, as played. A [clip](/docs/clips) (on a grid) comes in through `timed(clip)` from `src/lib/music/clip.js`, quantise\'s way back, with tempo and swing applied, so a recording and a clip go through the same view.\n\n## Attributes\n\n| Attribute | |\n| --- | --- |\n| `direction` | `up` (default): a bar grows from its key while held, then drifts up and away. `down`: bars fall onto the keys, what\'s coming |\n| `live` | the clock is now (`performance.now()` minus the `origin` property); without it the page sets `time` |\n| `seconds` | how many seconds the height holds (5) |\n| `for` | the keyboard to line up with, an id or a selector (`piano-app`, the dock). Its keys give the columns, measured again as it scrolls or changes size. When it shows no keys, the notes\' own range fills the width |\n| `notes` | the notes as JSON, or a clip in its link form |\n\nProperties: `notes`, `time` (ms), `origin`. Reflects `empty`. Event: `note:select { index, note }` when a bar is tapped.\n\n## Motion and screen readers\n\nOne transform per frame moves every bar; bars are made when they come on screen and dropped when they leave. With reduced motion nothing drifts: live notes leave a still trace, and playback shows one still page of notes at a time. It is `role="img"`, labelled with the last notes played by name, in your note names; it doesn\'t speak by itself (the dock\'s bar already says what sounds).\n',f=`---
title: "<note-scratch>"
description: "Home is a scratch: what you play rises over the keys and is saved on this device."
---

Home's tool, the whole band's first touch: the piano is already open, and home is a scratch. Everything you play there (and on any page) is this opening's recording, saved on this device as you play, never overwritten and never deleted but by you. A reload carries on with it; coming back after a gap (its last note over 30 minutes ago, or on another day) opens a fresh one, and the old one stays in All.

\`\`\`html
<note-scratch data-slot="tool"></note-scratch>
\`\`\`

One attribute, \`flow\` (home has it): play a phrase and pause, and it loops it; play over it and that pass is a layer; stop playing and it lets go ([how](/docs/components/scratch-loop)). Without it (a studio lesson) ↻ loops on a tap. Home is the canvas whole: "Play any key" over its top left until your first note, and the view button in its top right corner. The rest is in the site's top bar, the same on every page: [↻ loop](/docs/components/scratch-loop) in its loop slot (this element moves it there while it's on the page, beside its own tools where there's no such bar), and Project, this take in the [Sketchpad](/docs/components/sketch-pad) (\`?r=\`), once it has a note of yours. Both slots keep their place before they show, so nothing moves. All your scratches are in the menu ([Projects and scratches](/recordings)). A saved scratch (\`?r=\`, reflects \`saved\`) keeps a row over its notes: its name, All scratches and Play.

- how to show your notes, one [\`<view-pick>\`](/docs/components/view-pick) button opening the five: Falling notes ([\`<note-fall>\`](/docs/components/note-fall), rising from the keys); Names and MIDI (the same, each note's name or number over its key, large while it's new); Chords and Staff ([\`<note-trail>\`](/docs/components/note-trail): the chord now, big and centred, the last few behind it; or a staff, now at the centre, scrolling). Each follows what you play, and on a saved scratch the replay's playhead. Picking Names, Chords, Staff or MIDI changes the app-wide notation; the view also goes in the address (\`?view=staff\`, beside \`?r=\`), replaced, not added to history, so a link opens a scratch as its sender saw it: the link wins for that page, the setting stays as it is. Before the first note only "Play any key" shows: the view keeps its place, unseen, so nothing moves when it appears.

Edit in Sketchpad takes the notes since your last pause (4 s of silence), quantised to the sixteenth, adds them as a new bar in [the sketchpad](/tools/sketchpad)'s clip (its last 8 bars, if it ran long) and opens it. It never says no: when the sketch is full, the phrase starts a new sketch and the full one is kept with the recording, one tap away in the list. Each phrase taken is kept with the recording too.

The app's own sounds (a card, a lesson's Play, the dock's loop and home's ↻ loop, on every pass for 2 minutes from its start) land in the scratch too, as \`source: "app"\` with their label, and show in every view: hollow, dashed bars in the falling view (names and MIDI too) and hollow heads on the staff, yours filled. The line's count, Edit in Sketchpad and "Play any key" go by your own notes; a scratch with only the app's sounds isn't saved. Hidden notes (an ear quiz's answer) and a replay are never recorded.

Screen readers hear "Recording" once, when your first note starts it, never per note.

With \`?r=<id>\` in the address it shows that saved recording instead (keys you play there go to today's scratch), with Play: it plays again on the keys, in the time you played it, as demo notes, so it isn't recorded twice.

The way into lessons isn't on the canvas: on home, the top bar holds it (Start here, to the first step, before you've started one; then Continue lesson; Lessons once every step is done).
`,p='---\ntitle: "<note-trail>"\ndescription: "What you just played, written large, and what came before trailing off: the chord now, or a staff that scrolls."\n---\n\nA view for playing: what you just played, large, with what came before trailing off behind it. Like [`<note-fall>`](/docs/components/note-fall), it plays nothing and stores nothing.\n\n```html\n<note-trail view="chord" live></note-trail>\n```\n\n- `view="chord"`: the chord sounding now (notes held together; an arpeggio held down becomes its chord), or its notes when they make no chord, big and centred; the few before it smaller, to its left, fading.\n- `view="staff"`: a staff across the width, a clef at its left; each note a head at its time, now at the centre, earlier ones scrolling left. Free time, so heads only, no note values.\n\nInput: `.notes = [{ midi, on, off? }]` (ms, no `off` while held). `live` runs the clock from `.origin`; without it the page sets `.time`, a replay\'s playhead. `seconds` is how much time the staff\'s width holds (default 3.5). Reduced motion: nothing scrolls; time stands at the last note. Screen readers: `role="img"`, labelled with the last few moments, as `<note-fall>` is.\n\nOn [home](/docs/components/note-scratch) it draws the Chords and Staff views; Names and MIDI are `<note-fall labels="names|midi">`, each note\'s name over its key.\n',m='---\ntitle: "<piano-app>"\ndescription: "The keyboard dock at the bottom of every page: keys across the width, octaves, sound and MIDI settings."\n---\n\nThe instrument dock: thumb-sized keys across the full width of the screen with `‹` `›` octave buttons on the left and right edges, a 57px bar to see what sounds, open tempo/metronome, fold the keys, and open the device-chain settings (Input → Note effect → Instrument → Audio effect) behind ⚙︎. The site has one, at the bottom, kept between pages.\n\n```html\n<piano-app></piano-app>\n```\n\nButtons you put inside join its bar; anything else joins the end of its settings. The settings are a device row, like Ableton\'s device view: not a dialog but a region that opens above the bar (the bar and keys stay where they are, and keep playing), with the devices side by side in signal order: **Input** (MIDI keyboard, hidden when Web MIDI is unsupported), **Note effect** (Transpose, shifting screen, computer keys and MIDI keyboards alike), **Instrument** (Sound, Silent keys, and MIDI output when connected), and **Audio effect** ([`<device-panel>`](/docs/components/device-panel) for each registered effect, starting with Reverb on CC91). Only the row scrolls sideways: on a phone one device fills it and the next peeks in; from 48rem wide the Instrument stays at the left while the effects scroll past it. ⚙︎ (`S`) or Escape closes it; ⚙︎ always opens it on the Instrument, the thing you hear, with its neighbours peeking in; the transposed badge in the bar opens it on its Note effect (`tools/device-row-check.mjs` pins both). A slider in the row keeps its arrow keys. App-wide settings (Language, Write the notes as, Keyboard shortcuts and help links) live in the site menu (`☰`).\n\n## Attributes\n\n| Attribute | |\n| --- | --- |\n| `root-octave` | the octave the ‹ › edge buttons and computer keys are on (4: Q plays MIDI 48) |\n| `transpose` | semitones every key (screen, computer keys, and MIDI in; drums ch 10 untouched) plays above itself, -11 to 11 |\n| `octaves` | show exactly this many, instead of fitting the screen |\n| `folded` | only the bar shows |\n| `quiet` | set by it: Silent keys in its settings; what you play makes no sound, lessons and the band still do (`quiet` in `ostinato:device`) |\n| `chord` | set by it: the chord you hold, like `Am`, shown big in the bar |\n| `held` | set by it: the midi numbers the bar shows, when two or more (`52 55 60`) |\n| `keep` | show ☆ in the bar while it shows two notes or more |\n| `kept` | ☆ shows pressed (filled): what the bar shows is kept already. The page sets it |\n| `favourites` | the id of a popover with your favourites ([`<keep-list>`](/docs/components/keep-list)\'s panel): a door to it, a starred square, starts the bar |\n| `chord-library` | path to the chord library, including the site\'s base path if needed; defaults to `/library/chords` |\n| `settings` | the device row is open, on the device it names (`input`, `note-fx`, `audio-fx`), else on the Instrument, in the middle |\n\nTap a chord name to open its library page. Chords without a page show as plain text. If you hold three or more notes the dock doesn\'t recognize as a chord, it shows “no name yet” after the notes.\n\nWhen you let go of two notes or more, the bar keeps showing them (and the chord name) for 3 s, to read, open or keep.\n\nThe bar is one row of one height whatever it shows, on a phone too: its buttons are 44 px, and the notes sit between them on one line that ends in … when the bar is narrow, the chord\'s name first. With `keep`, ☆ keeps its place while it\'s away, so nothing moves when a chord comes.\n\nIt reflects `from` (MIDI number of the first key on screen) and `keys` (white keys on screen). It shows about one key per 48 px, and moves by itself to keys a lesson lights, never while you hold one.\n\n## Events\n\n`noteon` / `noteoff` bubble up from its keyboard. It listens on `document`:\n\n```js\n// play notes on the dock, one after the other, lit as they sound\ndocument.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], gap: 300, duration: 1400 } }));\n// hidden: true plays without lighting (ear training)\n// move the dock so these keys are on screen\ndocument.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [57, 60, 64] } }));\n// unfold: false moves the keys there but leaves a folded dock folded\ndocument.dispatchEvent(new CustomEvent("notes:show", { detail: { midi: [57, 60, 64], unfold: false } }));\n```\n\n## Hold\n\n`notes:play { midi, hold: owner }` holds keys down until that owner says otherwise, for a sound that stays while a page changes it (a chord moving one voice at a time). The owner is whoever asks, the element itself or a string. Each call is the whole shape it holds now: the dock lets go of what\'s gone, presses what\'s new, and a note in both rings on without being struck again. `midi: []` lets go of all of it.\n\n```js\ndocument.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 64, 67], hold: this } }));\ndocument.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [60, 65, 69], hold: this } })); // C rings on\ndocument.dispatchEvent(new CustomEvent("notes:play", { detail: { midi: [], hold: this } })); // let go, on disconnect too\n```\n\nA page that holds notes is its own keyboard, so holding never opens a folded dock or moves its keys (send `notes:show` with `unfold: false` if you want them there). Held notes are demos: they light the keys, and lessons don\'t count them. You can still play the same keys: a lesson hears your note, and the key rings until both you and the hold let go. The window losing focus lets go of your keys, not of a hold; folding the keys lets go of every hold. Holds don\'t loop and never loop.\n\n## Keep\n\nWith `keep`, ☆ shows in the bar while it shows two notes or more, held or just let go. A tap fires `notes:keep { midi, keep }` (bubbling): `keep` is true to keep those exact notes, false to let them go (when `kept` is set). The page stores them and sets `kept`; ostinato keeps them in your [favourites](/favourites) ([your data](/docs/data)).\n\n## Hints\n\n`notes:hint { kind, midi, state, label }` on `document` lights keys as the dock\'s own state: each gets `kind-hint="state"` (`keep-hint`, `keep-hint="done"`), an empty `midi` clears that kind, and `label` is what the bar says while nothing sounds ("Play C/E: E G C"). A lesson\'s own lit keys win when both light at once. `<keep-list>` uses it to practise a favourite; lessons and the band will move to it.\n\n## Loop\n\nThe bar never starts a loop: that is on the thing that loops (a card\'s ⋯ Loop, a practice bar\'s Loop). Send `notes:play` with `loop: true`, and `label` naming what it is: the sound repeats at the bar\'s tempo, and a lit ■ shows in the bar, only while it runs, as its stop ("Stop loop: C major", or "Stop loop" with no label). It stops there, on folding the keys, or when a page sends `notes:stop`. A new sound while it loops takes over the loop (unless sent with `again: true`, as a replay does). The player says it with `player:state`.\n\nNotes it plays this way carry `demo: true`, so exercises don\'t count them as yours. Shortcuts are on [computer keys](/docs/keys).\n',h=`---
title: "<piano-audio>"
---

The piano-audio generates the sound(s) for the "piano keyboard".

This element

### default

When inserted in a page's HTML, by default, it shows a HTML select element, to chose the from the available sounds.

\`\`\`html
<piano-audio></piano-audio>
\`\`\`

<piano-audio></piano-audio>

It is now possible to start using the element to play notes as audio, and stop them.

\`\`\`html
<piano-audio></piano-audio>
<script>
const $pianoAudio = document.querySelector("piano-audio");
const note = { octave: 3, midi: 46, note: "A#" }
$pianoAudio.playNote(note);
setTimeout(() => {
	$pianoAudio.stopNote(note);
}, 500)
<\/script>
\`\`\`

### General MIDI

All 128 General MIDI programs and the drum kit are built in, synthesized with the Web Audio API (no recordings). Pick one with an attribute:

\`\`\`html
<piano-audio program="40"></piano-audio> <!-- Violin -->
<piano-audio sound="gm-drums"></piano-audio> <!-- the channel 10 kit on the keys -->
\`\`\`

From any page: \`document.dispatchEvent(new CustomEvent("sound:select", { detail: { program: 40 } }))\`. When the sound changes, \`<piano-audio>\` fires \`sound:change { id, program, name, family }\`.

Raw MIDI, on any of the 16 channels, goes in through \`midiMessage\`:

\`\`\`js
$pianoAudio.midiMessage([0xc1, 56]);      // channel 2: Trumpet
$pianoAudio.midiMessage([0x91, 67, 90]);  // play G4, velocity 90
$pianoAudio.midiMessage([0x99, 38, 120]); // channel 10: acoustic snare
$pianoAudio.midiMessage([0xb1, 64, 127]); // sustain pedal down
$pianoAudio.midiMessage([0xe1, 0, 96]);   // pitch bend up
$pianoAudio.midiMessage([0xb1, 123, 0]);  // all notes off, held ones too
\`\`\`

Understood: note on/off with velocity, program change, channel 10 drums, CC1 modulation, CC7 volume, CC10 pan, CC11 expression, CC64 sustain, CC91 reverb, CC120/123 all off, CC121 reset, RPN 0 bend range, pitch bend. Every sound is listed on [the sounds page](/tools/sounds).
`,g=`---
title: "<piano-layout>"
---

The piano-layout generates the visual layout of a piano.

### default

When inserted in a page's HTML, by default, it shows one octave of the piano, from \`C\` to \`C\`.

\`\`\`html
<piano-layout></piano-layout>
\`\`\`

<piano-layout></piano-layout>

### \`show-octaves\`

Will show the index number of the octaves displayed.

\`\`\`html
<piano-layout
	show-octaves="true"
	octaves="2"
	></piano-layout>
\`\`\`

<piano-layout
	show-octaves="true"
	octaves="2"
	></piano-layout>

- Also accessible via the shortcur \`ArrowUp\` and \`ArrowDown\`

### \`show-notes\`

Will show the "name" of the note.

\`\`\`html
<piano-layout
	show-notes="true"
	octaves="2"
	></piano-layout>
\`\`\`

<piano-layout
	show-notes="true"
	octaves="2"
	></piano-layout>

### \`naming convention\`

By default \`english\`, the \`naming-convention\` can also be \`latin\`

Here in latin.

\`\`\`html
<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	convention="latin"
	></piano-layout>
\`\`\`

<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	convention="latin"
	></piano-layout>

### root-octave

A number to increase or decrease the root octave, base root note of the piano-layout.

Also accessible via the keyboard shortcut \`ArrowDown\` and \`ArrowUp\`.

### modal-shift

A number, to increase or decrease the root note as played when
touching the original note with any user input. The number is a "semitone value".

So as the root note of the layout is always \`C\`, a \`modal-shift\` of \`1\` will
make the \`C#\` note being played when the \`C\` note is pressed (mouse, touch, keyboard).

Also accessible via the keyboard shortcut \`Shift + ArrowLeft\` and \`Shift + ArrowRight\`.

It for example allows to play all the note from a major scale, while only playing the white notes.

\`\`\`html
<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	modal-shift="1"
	input-mouse="true"
	></piano-layout>
\`\`\`

<piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	modal-shift="3"
	input-mouse="true"
	></piano-layout>
`,_='---\ntitle: "<piano-midi>"\ndescription: "Pick the MIDI keyboard that plays, and the output that hears what you play."\n---\n\nThe MIDI settings: a button to ask the browser for MIDI, a picker for the keyboard that plays and one for an output, and a line saying how it\'s going. It lives in the dock\'s settings; setting up a keyboard is in [A MIDI keyboard](/docs/midi).\n\n```html\n<piano-midi></piano-midi>\n```\n\nNo attributes to set. It never asks for permission by itself, only from the button; once allowed, it connects on its own next time.\n\n## State\n\n| Attribute | |\n| --- | --- |\n| `mode` | optional: `in` (input status, connect, input port, last note) or `out` (output port only); omit to show both |\n| `state` | `unsupported` (no Web MIDI), `idle`, `pending`, `denied`, `failed`, `ready` |\n| `inputs` | how many keyboards are plugged in |\n| `has-output` | set when `state` is `ready` and at least one MIDI output port exists |\n| `pedal` | while the sustain pedal is down |\n\nInside: `<p name="status">`, `<button name="connect">`, `<select name="input">`, `<select name="output">`, `<output name="last">` (the last note and its velocity).\n\n## Events\n\n`midi:change { state, inputs, input, output }` whenever any of it changes: plugging, unplugging, picking.\n\nOne Web MIDI connection serves the whole page: every `<piano-layout input-midi="true">` plays from the keyboard picked here, and `output-midi="true"` sends to the output. Keyboards come and go while you play; one unplugged mid-note has its notes let go, so nothing hangs. The choice is kept on this device as `midiIn` and `midiOut` in `ostinato:device`.\n',v='---\ntitle: "<piano-vst>"\ndescription: "A keyboard wired to a synth and a MIDI picker: the instrument inside the dock."\n---\n\nA [`<piano-layout>`](/docs/components/piano-layout) wired to a [`<piano-audio>`](/docs/components/piano-audio) synth, with [`<piano-midi>`](/docs/components/piano-midi) to pick a keyboard. Drop it in a page and you have an instrument; [`<piano-app>`](/docs/components/piano-app) is built on it.\n\n```html\n<piano-vst></piano-vst>\n```\n\nPut your own `<piano-layout>`, `<piano-audio>` or `<piano-midi>` inside to set their attributes; it makes the ones missing.\n\nKeys from the screen, the computer or code reach the synth as notes. A MIDI keyboard\'s raw messages go straight to the synth (velocity, pedal, program changes, pitch bend). It hears every note first, on `window` in the capture phase, so sound never waits on a lesson. It wakes the audio on the first touch anywhere, and on iPhone it plays through the silent switch.\n\n`panic()` stops everything, held notes and pedal included.\n',y=`---
title: "<progress-view>"
description: "What you've found, and the clears, right after the lesson list."
---

[Your progress](/progress) is the same [\`<lesson-list>\`](/docs/components/lesson-list) \`/ex\` has (done marks, counts, no separate meter), then \`<progress-view>\`: [what you've found](/docs/data) (every chord, interval and scale you've played, by day, newest first, one [\`<entry-card>\`](/docs/components/entry-card) each, the [\`<favourites-list>\`](/docs/components/favourites-list) look), and the clears. A small trash icon shows under the lessons once any are done ("Clear lessons") and under found once there's any ("Clear found"); "Start over" at the bottom clears both. Each acts at once, with an inline "Cleared · Undo" for the visit, the same wording and six seconds as a scratch going to trash on [Projects and scratches](/recordings): no confirm dialog.

\`\`\`html
<progress-view></progress-view>
\`\`\`

No attributes or events: it reads [your progress and finds](/docs/data), kept on this device.
`,b='---\ntitle: "<quest-list>"\ndescription: "An exercise: things to play, one at a time, that light their keys and know when you\'ve done them."\n---\n\nAn exercise. It shows one task at a time, lights its keys on the dock, listens to what you play, and moves on when you\'ve done it.\n\n```html\n<quest-list title="Find it">\n  <quest-item type="pressNoteName" name="E">Find E</quest-item>\n  <quest-item type="chord" notes="E G B" window-ms="1200">Play E minor</quest-item>\n  <quest-item type="sequence" notes="C D E">C, D, then E</quest-item>\n</quest-list>\n```\n\n<quest-list title="Find it">\n<quest-item type="pressNoteName" quest-id="doc-e" name="E">Find E</quest-item>\n<quest-item type="chord" quest-id="doc-em" notes="E G B" window-ms="1200">Play E minor</quest-item>\n<quest-item type="sequence" quest-id="doc-ced" notes="C D E">C, D, then E</quest-item>\n</quest-list>\n\n## Quests\n\n| `type` | Done when you | Attributes |\n| --- | --- | --- |\n| `pressAnyNote` | play any key | |\n| `pressNoteName` | play that note, any octave, on its own | `name`: "G#" |\n| `pressNote` | play that exact key, on its own | `note`: "C4" |\n| `sequence` | play these in order, starting on its own | `notes`: "C D E" |\n| `studio` | do that in the studio: loop a phrase (`loop`), record a layer (`layer`), give a track notes (`track`), play every track back (`play`), share it (`share`) or save it (`save-midi`, `save-audio`). The tools say so with `studio:do` (`src/lib/studio.js`); reading never does | `do`: one or more, any of them; `drums`: a kit track; `tracks`: at least that many playing |\n| `chord` | play these together, and nothing else | `notes`, `window-ms` (how close in time, 1000) |\n\nIt listens for someone doing the exercise, not someone playing around, so noodling on the keys doesn\'t tick steps by chance (the rules are in `ui/quest-match.js`, tested in `tests/quest-match.js`):\n\n- "On its own": no other key held, and none struck in the 0.4 s before it.\n- A sequence starts over on a wrong note; striking the last right one again is fine.\n- A chord counts when the keys held (plus any struck in the last 0.4 s) are its notes and no others, so you can keep two fingers down and move the third. One key at a time, as with a mouse, the keys played in the last `window-ms` count instead. A doubled note of the chord is fine.\n\nThe text inside a `<quest-item>` is what it asks, short; `tip` is how, a line shown under it while it is the current step; `quest-id` keeps its id steady. Note names climb: in "G B D F" each is the next key up with that name. Notes the app plays itself (a demo) don\'t count.\n\n## The list\n\n| Attribute | |\n| --- | --- |\n| `title` | its heading (default "Your turn") |\n| `after` | a line the card shows once every step is done: what that was ("That was a C major scale: do re mi."). Words that are only true after playing go here, not in the page |\n| `no-hints` | don\'t light the keys; follows the app\'s "Light the keys" switch in ⋯ |\n| `complete` | reflected once every quest is done |\n| `measuring` | set for a moment while it measures its steps |\n\nA step you finish stays up, ticked, for a beat (0.9 s) before the next one shows; nothing is lit and nothing counts in that beat. The card is the task and nothing over it: the step, its tip, and a dot per step (done, now, to come). Its title and the count are there for screen readers only. Its ⋯ menu has "Light the keys" and, once a step is done, "Back a step" and "Start again"; with nothing to offer, there is no ⋯. A hidden `role="status"` line tells screen readers how it\'s going: "Yes. Next: …", or "Back to: …".\n\n## On the page\n\nOn a lesson step or a library entry (the [entry shell](/docs/shells)) the list is the page\'s task. On a phone it comes right under the name and holds to the top of the page as you scroll, with the Next row held above the keys; where the page is short of room (the keys open on a small phone) both simply sit in the page. On a wide screen it takes the side column, level with the name, the Next row under it. Anywhere else (a docs page) it stays in the text.\n\nIt holds still. It lays out each of its steps once, as the current one, and keeps the height of the tallest (`--steps-h`, measured again when its width changes), so the card and the Next row under it don\'t move from step to step: not for a longer tip, the ✓ beat, or all done. On a wide screen a lesson page starts at the top instead of centred, and the card is at least tall enough for a two-line tip, so it sits in the same place from one lesson to the next. Pressing Next, the card and the Next row cross-fade where they are (view transitions `quest` and `steps`, 200 ms, none with reduced motion) while the reading changes beside them.\n\n## Events\n\n`quest:done { id }` for each, then `quests:complete`. A lesson page turns its Next button on with it. With `then="57 60 64"` (midi numbers, `then-gap` ms apart, 0: together) the step ends on music: a beat after the last quest those notes play on the keys (`notes:play`), the chord or loop you just learned. `again()` starts it over; `back()` undoes the last step.\n\n## Compact\n\n`<quest-list compact>` is the one-line card of a lesson on a workspace page (the studio lessons): the step now and the count, its tip folded under it, unfolded with a tap; all done, the last step stays, ticked. Put it in `<div data-slot="card">` with a sound to hear first (a `<loop-toggle>`), the tool under it as `data-slot="tool"`, so the card never takes the tool\'s room: 46 px at 320.\n',x='---\ntitle: "<quest-practice>"\ndescription: "Post-completion practice controls inside a <quest-list>: Again, Loop, Next key, Every root and Up & down."\n---\n\n```html\n<quest-list title="Your turn">\n  <quest-item type="sequence" notes="C D E F G A B C">Play C major up</quest-item>\n  <quest-practice kind="scale" id="major" root="C"></quest-practice>\n</quest-list>\n```\n\n<quest-list title="Your turn">\n  <quest-item type="sequence" notes="C D E F G A B C">Play C major up: C D E F G A B C</quest-item>\n  <quest-practice kind="scale" id="major" root="C"></quest-practice>\n</quest-list>\n\n| Attribute | |\n| --- | --- |\n| `kind` | `scale`, `chord`, or `interval` |\n| `id` | scale id, chord kind id, or interval id |\n| `root` | starting key (`C`, `Eb`, `F#`…) |\n\nSits inside `<quest-list>` and reserves room for its three-button bar (Again, Loop, Next key) so completing an exercise never shifts the card. Adds Every root (circle of fourths, with a 12-dot ring and spoken key readout while on) and Up & down (scales and intervals) to the card\'s `⋯` menu. Events out: `notes:show`, `root:change`, and `scale:root` (for scales).\n',S='---\ntitle: "<recording-list>"\ndescription: "Projects and scratches: everything you played, saved on this device."\n---\n\nEverything you played, as you played it: one scratch each time you open the app, kept in IndexedDB on this device (`src/lib/store/recordings.js`, the `recording` document in [your data](/docs/data)). Named ones, the projects, come first, then the scratches, newest first. Each row shows its date, how long it is and how many notes; it opens on Home, where it plays again, and the sketches cut from it open in [the sketchpad](/tools/sketchpad).\n\n```html\n<recording-list></recording-list>\n```\n\nNo attributes. Under the projects and scratches, **Songs and jams**: the band\'s built-in ones (every riff and every chord loop a lesson plays, `BUILT_INS` in `src/lib/music/projects.js`), each opening in the Sketchpad as tracks, yours at the first change; a song or jam made yours lists as "Song · 3 tracks". Each row opens in the [Sketchpad](/docs/components/sketch-pad) too (its loop and layers as tracks, edits saved back). ✎ names one (a name makes a scratch a project; an empty name makes it a scratch again). 🗑 moves it to the trash, with "Moved to trash · Undo" for a few seconds. The trash is folded at the bottom of the list: restore one, delete one for ever, or empty it; what sits there 30 days is deleted on its own. Nothing else is ever deleted: no expiry, no limit. The page is [Projects and scratches](/recordings).\n',C='---\ntitle: "<scale-chords>"\ndescription: "The chords built on each degree of a scale: seen, heard, playable on the dock, and linked to the chord library."\n---\n\n```html\n<scale-chords scale="tizita-minor" root="G"></scale-chords>\n```\n\n<scale-chords scale="tizita-minor" root="G"></scale-chords>\n\n| Attribute | |\n| --- | --- |\n| `scale` | an id from the [library](/library/scales): major, double-harmonic, tizita-minor, blues… |\n| `root` | the key: C, Eb, G, F#… |\n| `base` | site root for chord links (default `/`) |\n\nReflects `empty` (on scales with no chords, like chromatic) and `practising` while listening on the dock. Events out: `notes:play`, `notes:show`, and `notes:hint { kind: "scale", midi, state, label }`. Derived from `chordsOf()` in `src/lib/music/scales.js`.\n',w='---\ntitle: "<scale-view>"\ndescription: "A scale in any key: its keys, notes, degrees and step pattern, and buttons to hear it."\n---\n\n```html\n<scale-view scale="dorian" root="D"></scale-view>\n```\n\n<scale-view scale="dorian" root="D"></scale-view>\n\n| Attribute | |\n| --- | --- |\n| `scale` | an id from the [library](/library/scales): major, dorian, blues, tizita-minor… |\n| `root` | the key: C, Eb, F#… |\n| `keys` | `1` hides the key picker |\n\nEvents out: `notes:play { midi, gap }`, and `scale:root { root }` when you pick another key (the attribute changes too). Scales are data in `src/lib/music/scales.js`, where a scale is only its steps.\n',T=`---
title: "<scratch-loop>"
description: "Home's ↻: loop a phrase of the scratch at once, keep it, share it."
---

In the site's top bar, in its loop slot, while [home](/docs/components/note-scratch) (or a studio step with it) is on the page, once the scratch has a phrase of yours (3 notes). While it loops, its popover starts with Stop loop (the piano bar has no stop of its own on this site; the top bar's loop slot is the stop for any loop).

On home (\`<note-scratch flow>\`) it answers by itself: play a phrase and stop, and after 1.2 s of quiet it loops that phrase (3 notes or more, over 0.6 s to 12 s; not while the band or a lesson keeps the clock). A pass you play in becomes a layer; back-to-back passes are one solo, the latest pass replacing the layer it started, and after a pass you sat out the next one adds a layer. Two passes you sit out (5 s or more) and it lets go. A strip over the canvas shows the loop's span, its playhead and its layers stacked, its length ("2 bars · 1 layer") and Undo for the last layer; the button is then only the stop, and a phrase it stopped on isn't answered again.

In a lesson (a scratch without \`flow\`) a tap loops the last phrase you played (your own notes; a 4 s silence ends a phrase) at once on the shared transport, and keeps it in the recording, track 1's \`clips\` (see [your data](/docs/data)).

- **Off the click** (as most playing at home is), the loop is the phrase as you played it: free timing, from its first onset to the end of its last note. The tempo is set so the loop is whole beats, and every note sounds at its own time. The grid version is kept beside it.
- **On the click**, the notes snap to the click's own grid, sixteenths from its downbeat, and that is what loops.

The take itself is never touched: the loop keeps \`from\` and \`to\` (ms into it). Tapped while it loops, ↻ opens a popover: Start and End a note earlier or later, As played / Edited (once it was edited in the Sketchpad: both kept, this picks which plays), Record a layer, the layers, Loop the last phrase, Share (opening Share the link, Save as MIDI, Save as audio, as the Sketchpad's share does).

**Record a layer**: one pass of the loop from now; what you play over it becomes a layer, its own track (\`role: "layer"\`, one clip \`{ kind: "layer", of: <loop id>, from, len, play, free, grid }\`, a cut of the take, which stays whole), folded onto the loop where you played it, and it plays with the loop at once, the same timing rule as the loop's (free, or the click's grid). ↻ wears a red ring while it records. Each layer is listed with ✕ to drop it, Undo for a few seconds. The link carries the loop and each layer as clips; the Sketchpad plays them all together.

**Save as MIDI** downloads a type-1 Standard MIDI File named after the scratch (\`src/lib/music/midi-file.js\`, no dependencies): track 0 the name, tempo and time signature, then a track per track, the loop and each layer, its program and its notes on its own channel. A free loop is written at its real times on the recording's tempo there (480 ticks a beat); a click loop on its grid.

 Share gives a [Sketchpad](/tools/sketchpad) link of the loop on its grid (\`#1/…\`), so it opens and plays on any device; a loop too long for a link (about 2000 characters) says so in words, and no link is handed out. Stopping is the piano bar's: its stop, named by the scratch, "Stop loop: 10:46 AM" (or the scratch's name) (\`player:state\`); \`notes:stop\` stops it. After a reload the kept loop plays again on the first tap. Reflects \`playing\`.

\`\`\`html
<scratch-loop></scratch-loop>
\`\`\`

**Save as audio** renders the same tracks as Save as MIDI offline (\`src/lib/audio/render.js\`): an OfflineAudioContext at 44.1 kHz, stereo, through the same instruments (\`band/sounds.js\`), the same effects as the keys at their current settings (the reverb, through \`audio/fx-bus.js\`), the same main gain and limiter, one pass plus 2 s for the reverb, written as a 16-bit WAV named after the scratch. Muted layers are left out.
`,E=`---
title: "<sketch-pad>"
description: "Record a few bars from the keys, fix them by touch, play them back and share them as a link."
---

The [sketchpad](/tools/sketchpad): one tap records what you play in the dock, after a bar of four clicks; one tap stops. What you played shows as a piano roll, where a tap adds a note, a drag moves one and a drag on its right edge makes it longer. Play loops it. Share sends a link with the notes in it.

\`\`\`html
<sketch-pad clip="1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62"></sketch-pad>
\`\`\`

<sketch-pad clip="1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62" share-to="../../tools/sketchpad"></sketch-pad>

It records whatever sends \`noteon\` and \`noteoff\` on the page: the keys on screen, computer keys, a MIDI keyboard, or another instrument in the dock, with each note's velocity. It never listens to a keyboard by name. Notes the page plays itself (\`demo\`) are not recorded. It records on the dock's sound: a GM program, the drum kit, or one of our own synths by name (played back as its GM program).

A link with several clips is a project of tracks, one clip each. The Track button in the row shows what the track you edit sounds like ("Piano", "Bass", "Drums"), and opens the tracks: pick the one to edit (the others play along, drawn hollow and dashed in the roll), mute one (kept and shown, not heard: an \`m\` on its clip in the link), remove one, add one, and choose the edited track's sound (a GM program, or the drum kit). With \`link\` (the tool), the dock takes the sound of the track you edit: picking a track sets it, changing the sound in the dock changes the track (saved with the project), so the keys sound like the track and record into it. The dock's Instrument says whose it is ("Instrument: Bass"), and leaving the page gives the dock back to your own piano setting. Record records into the track you edit while the others play along, keeping its sound. Undo steps back across tracks. Options this version doesn't know go back out untouched. A drum track's rows are the kit's pads by name (Kick, Snare, Closed hat…), and its Track button shows a drum.

With \`?song=<riff>&bars=1+3\` or \`?jam=Am.F.C.G&feel=rock\` (a lesson's band: "Open in the Sketchpad") it opens the band's music as tracks, built from the same data \`<jam-band>\` plays (\`src/lib/music/projects.js\`): organ or piano, bass and drums, the chords over the bars in a row at the top of the roll, and the part the lesson leaves you (\`mute=bass\`) muted, so you play it. Built in until you change something: the first change makes it yours, a project in Projects and scratches named like a scratch ("Gypsy Woman, 11:40 AM"), and the address becomes its \`?r=\`.

With \`?r=<id>\` (the top bar's Project, or a row in [Projects and scratches](/recordings)) it opens that scratch as a project: its newest loop and that loop's layers, a track each, or with no loop yet the last phrase you played. Edits are saved back into the same clips, as an edited version beside the one as played (\`edited\`, and \`use: "edited"\`); the take is never touched. On home, ↻ then plays the edited version, and its popover switches between As played and Edited, both kept until a new edit replaces the edited one. Share opens three ways out: the link; Save as MIDI, a type-1 file with a track per clip on the sketch's tempo and metre; Save as audio, the same tracks rendered offline through the same sounds and reverb into a WAV (muted tracks left out).

## Attributes

| Attribute | |
| --- | --- |
| \`clip\` | a clip in its link form (see [clips and links](/docs/clips)) |
| \`link\` | read the clip from the page's address, and keep the address up to date as it changes: the address is always the link |
| \`bpm\` | tempo of a new recording (the bar's tempo) |
| \`share-to\` | without \`link\`: the page a shared link opens (\`/tools/sketchpad\`) |

Reflects \`counting\` (the count-in), \`recording\`, \`playing\`, \`empty\`, and \`fresh\` (opened from a link and not changed or played yet). Record is the main button on an empty pad and while it records; otherwise Play is. A link never plays by itself.

## Events

\`clip:change { clip, text }\` on every change: the clip, and its link text.

Listens on document for \`clip:add\`: notes from elsewhere join the clip. \`{ midi: [57, 60, 64] }\` is a chord held for a bar; \`{ notes: [{ midi, step, len, vel }] }\` are timed from step 0. \`at: "end"\` (the default) puts them in a new bar after the last note, \`at: "selected"\` in the selected note's bar. Undo takes them back out.

## The tools

Everything sits in one row of 44 px icon buttons above the music, never wider than it needs: Play, Record and Share, or, while a note is selected, its tools in the place of Record and Share (shorter, longer, delete); on the right, undo and the view. What to do now is one short line over the foot of the music, there only while it says something: news (copied, undone) goes after 5 s, and it grows to the right, so nothing moves.

There is one tempo, the [bar's](/docs/components/piano-app): a sketch sets it when it loads (and when you undo), and changing it in the bar changes the sketch. A new sketch takes the bar's tempo.

Choose the piano roll, a note list or [falling notes](/docs/components/note-fall): three views of the same clip, in the same space. In Falling notes the notes fall onto the dock's keys during playback and rise from them during recording. The roll shows the whole clip: when every key won't fit, only the keys that play (and one above and below), with a dashed line where keys are left out.

## Recording

The tempo is the only clock. A bar of clicks counts in; then a soft click on each beat. Notes go to the nearest sixteenth; a note shorter than a sixteenth (a grace note) keeps a sixteenth of its own where it began, so it sits before the note it leads into instead of on top of it. Recording stops itself at 8 bars. Stopping just after a barline, with nothing played in the new bar, leaves that bar out. The count-in is seen as well as heard (a big number, still with reduced motion), and screen readers hear it once. Silent keys mutes your keys, not the clicks or playback.

## Editing without a pointer

Each note in the roll is a button. On a focused note: ↑ ↓ change its pitch (Shift: an octave), ← → move it, Shift+← → change its length, Delete removes it, Escape lets go. Ctrl+Z (⌘Z) undoes. Letter keys always play the piano. The List view has every note with buttons to change it, for screen readers and anyone who prefers a list.

## Parts

Plays on the [GM sounds](/docs/components/piano-audio) through \`src/lib/band/sounds.js\`, like the band. The roll is [\`<piano-roll edit>\`](/docs/components/groovebox); the data is a clip from \`src/lib/music/clip.js\`.
`,D='---\ntitle: "<tone-shift>"\ndescription: "Move one key of a sounding chord or interval and hear what changes."\n---\n\nSlide the upper note of this third to F. C stays down as E moves: the name is now a fourth.\n\n<tone-shift notes="C E" selected="1" compare="raise" base="../.."></tone-shift>\n\n```html\n<tone-shift notes="C E" selected="1" compare="raise"></tone-shift>\n<tone-shift notes="C E G" selected="1" compare="lower"></tone-shift>\n```\n\nHold a marked key to sound the shape. Drag along the key fronts, or onto the black key itself. You can also tap the neighbour of the selected key, or select a note button and press either arrow button. On a focused note button, the left and right arrow keys lower and raise it. On the dock or a MIDI keyboard, play a chord tone to select it, then its neighbour to move it. Demo notes never edit the shape.\n\nIn a chord, the line under the name gives the selected tone\'s interval above the lowest one, linked ("C to E♭: Minor third"). The element follows `root:change` (a root picker, Next key): it moves its starting shape to the new root, nearest first, and sounds it while on screen.\n\nWith `ear` and `compare`, a Listen button appears once you have moved a tone and heard both shapes. It plays one of them, the start or the suggested move, without lighting the keys; the moved tone\'s two places wait as dashed keys and as two buttons, and you choose one (or play it on the dock). Then the shape you heard shows and sounds, with "Yes: C minor." or "You heard C major." Nothing is scored; Listen asks again.\n\nA screen reader hears the change and its result, for example “E to E flat. C minor.” At the last free key it also hears “Lower limit reached” or “Upper limit reached”; the corresponding step button is disabled. Tones cannot cross or coincide. A recognised name opens its library entry. “No name yet” is not a link.\n\n| Attribute | Meaning |\n| --- | --- |\n| `notes` | A space-separated set of note names ascending from middle C, or exact MIDI pitches (0–127). Default `C E G`. |\n| `selected` | Starting tone index, counting from zero; defaults to the second tone. |\n| `compare` | Optional `lower` or `raise`: suggest the first half-step move using both note names. |\n| `base` | Path to the site root for library links, default `/`. Use `../..` on a page three levels deep. |\n| `ear` | Optional, with `compare`: add Listen, which asks which of the two shapes you heard. |\n\n`tone:change` bubbles from the element with `midi` (the new pitches, low to high) and `index` (the tone moved). For sound it sends `notes:show` and `notes:play` to the dock; the `hold` owner keeps the other notes sounding until release.\n',O='---\ntitle: "<view-pick>"\ndescription: "How to show notes, as one button that opens the choices."\n---\n\nOne 44px button showing the current view\'s picture, named "View: Falling notes". It opens a popover under it, the same look as the piano bar\'s tempo, with the views as a radio group, picture and word. Picking one closes it.\n\n```html\n<view-pick views="fall names chord staff midi" value="fall"></view-pick>\n```\n\nAttributes: `views` (ids in order: `fall`, `names`, `chord`, `staff`, `midi`), `value`. Event: `view:change { view }`. It stores nothing: the page decides what a choice changes. On [home](/docs/components/note-scratch) a notation choice is the one app-wide setting.\n',k="---\ntitle: \"Your data\"\ndescription: \"Everything ostinato remembers stays in your browser. No account, no server.\"\n---\n\nThere is no account and no server keeping anything about you. What the app remembers, it keeps in your browser's storage (localStorage, and IndexedDB for recordings), on this device only. Each is one JSON document with its type (`$type`, an AT Protocol name under `org.internet4000.ostinato`) and a version (`v: 1`):\n\n| What | Stored as | `$type` |\n| --- | --- | --- |\n| lessons done, where you are | `ostinato:progress` | `…progress` |\n| chords, intervals and scales you found, and when (the timeline on [Your progress](/progress)) | `ostinato:found` | `…found` |\n| your [favourites](/favourites): notes you kept as you played them (a one-bar clip), and library entries (which one) | `ostinato:favourites` | `…favourite` |\n| your settings: language and note names from the ☰ menu (`auto`: your device's), lighting the keys in exercises, how fast a loop goes (0.5 to 2), the sound you picked | `ostinato:settings` | `…settings` |\n| this device only, never to be copied elsewhere: what you play on (screen, MIDI or computer keys), the MIDI keyboard and output you picked, silent keys | `ostinato:device` | `…device` |\n| device effect parameters (only values you changed from their default, such as Reverb) | `ostinato:devices` | `…devices` |\n| your AI, this device only: OpenRouter key, model, read aloud (the key is sent only to OpenRouter) | `ostinato:ai` | `…ai` |\n| what you play, as you played it, and the app's sounds on the keys marked as the app's (never a quiz's hidden answer): each opening of the app is one scratch on [Projects and scratches](/recordings) (a name makes it a project), with the sketches cut from it. In IndexedDB (database `ostinato`, store `recordings`), not localStorage: an hour of playing is about 400 KB. Kept until you delete it: delete moves one to the trash, emptied after 30 days | `recordings` (IndexedDB) | `…recording` |\n| your last [sketch](/tools/sketchpad), as its link text (a link you send carries its own notes) | `ostinato:sketch` | (link text, starting `1/`) |\n\nBefore these documents (December 2026) the app kept the same things in other keys. The first visit after the update copies them over once and leaves them where they were: `org.internet4000.ostinato.progress`, `org.internet4000.ostinato.collection`, `org.internet4000.ostinato.favourites`, `org.internet4000.ostinato.sound`, `org.internet4000.ostinato.midi`, `ostinato:lang`, `ostinato:names`, `ostinato:hints`, `ostinato:speed`, `ostinato:instrument`, `ostinato:quiet`.\n\n[Start over](/progress) clears only the first two rows (lessons done and what you found); scratches, projects, favourites and settings stay. Clearing the site's data in the browser forgets all of it.\n\n## On another device\n\nLater, signing in with an AT Protocol account (like Bluesky) will be able to keep this in your own space, under `org.internet4000.ostinato`, if you want it to. Nobody needs an account to use the app.\n",A="---\ntitle: \"Events\"\ndescription: \"Every event the app sends between its parts: its detail, who sends it and who listens.\"\n---\n\nThe parts of ostinato talk with DOM events: attributes in, events out. This is all of them. Each line is the event, its `detail`, where it's sent (on `document`, on `window`, or bubbling up from the element), the files that send it and the files that listen, by their path under `src/lib` (or `src` for routes). `tests/events.js` reads the code and fails when this list and the code disagree: an event sent but not here, here but never sent, a sender or listener missing, or an event nobody hears that isn't an element's own (the last list). `node tools/events.mjs` prints what the code sends and hears.\n\n## Playing\n\n- `noteon` `{ name, octave, midi, velocity, channel, source, demo }` bubbles: from `piano/components/piano-layout`, `piano/components/piano-app-play`; to `piano/components/piano-app`, `piano/components/piano-vst`, `store/found`, `store/recordings`, `ui/beat-tap`, `ui/jam-band`, `ui/keep-list`, `ui/quest-list`, `ui/quest-match`, `ui/scale-chords`, `ui/sketch-pad`, `ui/tone-shift`, `routes/+layout`, `routes/library/scales/+page`.\n- `noteoff` (same detail) bubbles: from `piano/components/piano-layout`, `piano/components/piano-app-play`; to `piano/components/piano-app`, `piano/components/piano-vst`, `store/found`, `store/recordings`, `ui/jam-band`, `ui/keep-list`, `ui/quest-list`, `ui/scale-chords`, `ui/sketch-pad`.\n- `sustainon` `{ channel, input, data, value }` bubbles: from `piano/components/piano-layout`; to `piano/components/piano-app`, `piano/components/piano-vst`.\n- `sustainoff` (same detail) bubbles: from `piano/components/piano-layout`; to `piano/components/piano-app`, `piano/components/piano-vst`.\n- `midimessage` `{ data, input, synthetic }` bubbles, the raw bytes before anything else: from `piano/components/piano-layout`; to `piano/components/midi-access`, `piano/components/piano-vst`.\n\n## The dock\n\n- `notes:play` `{ midi, gap, duration, hidden, loop, label, by, follow, velocity }` (by: who asked, handed back in `player:state`; follow: the loop `by` started plays these notes from its next pass, as set, and nothing starts if none runs) or `{ midi, hold }` on document: from `ai/tools`, `ui/chord-view`, `ui/ear-quiz`, `ui/entry-card`, `ui/gm-sounds`, `ui/keep-list`, `ui/key-map`, `ui/loop-toggle`, `ui/note-scratch`, `ui/piano-roll`, `ui/quest-list`, `ui/scale-chords`, `ui/scale-view`, `ui/tone-shift`, `routes/library/intervals/[slug]/+page`, `routes/library/notes/[note]/+page`; to `piano/components/piano-app`, `store/recordings`.\n- `notes:show` `{ midi, unfold }` on document: from `ai/tools`, `ui/chord-shapes`, `ui/entry-card`, `ui/jam-band-play`, `ui/keep-list`, `ui/quest-practice`, `ui/scale-chords`, `ui/tone-shift`, `routes/+layout`; to `piano/components/piano-app`, `routes/+layout`.\n- `notes:hint` `{ kind, midi, state, label }` on document: from `ui/beat-tap-tune`, `ui/keep-list`, `ui/scale-chords`; to `piano/components/piano-app`.\n- `notes:stop` on document, ends a loop: from `piano/components/piano-app`, `routes/+layout`, `ui/loop-toggle`; to `audio/session`, `piano/components/piano-app`, `ui/scratch-loop`.\n- `player:state` `{ owner, project, label, playing, looping, by }` on document, when a loop starts, is taken over or stops: the dock's phrase loop (owner `phrase`, project `notes:…`, `by` the element that asked) and home's loop (owner `scratch-loop`, project `take:<id>`): from `audio/player-state`; to `piano/components/piano-app`, `routes/+layout`, `ui/loop-toggle`, `ui/sketch-pad`.\n- `notes:keep` `{ midi, keep }` bubbles from the dock's ☆: from `piano/components/piano-app`; to `routes/+layout`.\n- `sound:select` `{ id }` or `{ program }` on document: from `ui/gm-sounds`; to `piano/components/piano-audio`.\n- `sound:change` `{ id, program, name, family }` bubbles: from `piano/components/piano-audio`; to `piano/components/piano-app` (its sound button names it), `ui/gm-sounds`, `ui/sketch-pad` (the track you edit takes the dock's new sound).\n- `sound:lend` `{ label }` on document, while a page lends the dock's sound to something (the Sketchpad's edited track; label its name, empty when given back): from `piano/components/piano-audio`; to `piano/components/piano-app` (the Instrument says whose it is).\n- `device:param` `{ device, param, value, source }` on document: from `store/devices`; to `piano/components/piano-audio`, `ui/device-panel`.\n\n## Studio and Sketchpad\n\n- `studio:do` `{ action, … }` on document (`loop`, `layer`, `track`, `play`, `share`, `save-midi`, `save-audio`): from `studio`; to `ui/quest-list`.\n- `save:state` `{ id, state, error? }` on document (`saving`, `saved` once the write has committed, `failed`): from `store/recordings`; to `ui/sketch-pad`.\n- `clip:add` `{ midi }` or `{ notes }` on document: from `ui/keep-list`; to `ui/sketch-pad`.\n- `note:select` `{ index, note }` bubbles: from `ui/note-fall`, `ui/piano-roll`; to `ui/sketch-pad`.\n- `notes:change` `{ notes, note }` bubbles: from `ui/piano-roll`; to `ui/sketch-pad`.\n- `view:change` `{ view }` bubbles: from `ui/view-pick`; to `ui/note-scratch`.\n- `step:toggle` `{ key, step, on, rows }` bubbles: from `ui/step-grid`; to `ui/jam-band`, `ui/sketch-pad-simple`.\n\n## Lessons\n\n- `quest:add` `{ …quest, from }` on document: from `ui/quest-list`; to `ui/keep-list`, `ui/quest-list`.\n- `quest:remove` `{ from }` on document: from `ui/quest-list`; to `ui/quest-list`.\n- `quest:done` `{ id }` bubbles: from `ui/quest-list`; to `store/found`.\n- `quests:complete` bubbles: from `ui/quest-list`; to `ui/quest-list`, `ui/quest-practice`, `routes/[...path]/+page`.\n- `jam:end` `{ bars, full, passed }` bubbles: from `ui/beat-tap`, `ui/beat-tap-tune`, `ui/jam-band-play`; to `routes/[...path]/+page`.\n- `tune:change` `{ notes, rest }` bubbles from `<beat-tap move>` when you put the rest on another beat: from `ui/beat-tap-tune`; to nobody.\n- `tune:kept` `{ concept, id }` bubbles from `<beat-tap keep>` once your version is stored as a project (store/mine.js): from `ui/beat-tap-tune`; to `routes/[...path]/+page`.\n- `quiz:end` `{ right, total, passed }` bubbles: from `ui/ear-quiz`; to `routes/[...path]/+page`.\n- `root:change` `{ root }` on document, the one root control: from `KeyPicker`, `ui/quest-practice`; to `KeyPicker`, `ui/quest-practice`, `ui/tone-shift`.\n- `scale:root` `{ root }` on document or bubbling: from `ui/quest-practice`, `ui/scale-view`; to `ui/quest-practice`, `ui/scale-chords`, `routes/library/scales/[slug]/+page`.\n- `site:open` `{ path }` on document, the AI moving you: from `ai/tools`; to `routes/+layout`.\n\n## Settings and what's kept\n\n- `lang:change` `{ lang }` on document: from `store/lang`; to `piano/components/piano-app`, `piano/components/piano-audio`, `piano/components/piano-layout`, `piano/components/piano-midi`, `ui/ai-chat`, `ui/band-intro`, `ui/device-panel`, `ui/keep-list`, `ui/key-shortcuts`, `ui/link-preview`, `ui/loop-toggle`, `ui/note-fall`, `ui/quest-practice`, `ui/scale-chords`, `ui/tone-shift`, `ui/view-pick`, `routes/+layout`.\n- `names:change` `{ names }` on document: from `store/lang`, `store/names`; to `piano/components/piano-app`, `ui/keep-list`, `ui/key-map`, `ui/quest-practice`, `ui/scale-chords`, `ui/tone-shift`.\n- `notation:change` `{ notation }` on document: from `store/notation`; to `ui/jam-band`, `ui/note-scratch`, `ui/note-view`, `ui/piano-roll`, `routes/+layout`.\n- `hints:change` `{ on }` on document: from `store/hints`; to `ui/jam-band`, `ui/more-menu`, `ui/quest-list`.\n- `input:change` `{ input }` on document: from `store/input`; to `routes/+layout`, `ui/jam-band`.\n- `found:new` `{ kind, id, key }` on document: from `store/found`; to `routes/+layout`.\n- `ostinato:found` (the whole store) on window, heard through the store's `subscribe`: from `store/found`; to `store/found`.\n- `ostinato:progress` (the whole store) on window, the same: from `store/progress`; to `store/progress`.\n- `ostinato:favourites` (the whole store) on window, the same: from `store/favourites`; to `store/favourites`.\n\n## Out to whoever uses the element\n\nNothing in the app listens to these yet; they are the element's own events, documented on its page, for a page or another app that uses it.\n\n- `card:play` `{ midi, gap }` bubbles: from `ui/entry-card`; to nobody.\n- `clip:change` `{ clip, text }` bubbles: from `ui/sketch-pad`; to nobody.\n- `midi:change` `{ state, inputs, input, output }` bubbles: from `piano/components/piano-midi`; to nobody.\n- `pattern:change` `{ part, pattern }` bubbles: from `ui/jam-band`; to nobody.\n- `preview:open` `{ href }` bubbles: from `ui/link-preview`; to nobody.\n- `tone:change` `{ midi, index }` bubbles: from `ui/tone-shift`; to nobody.\n",j=`---
title: "Docs"
description: "How ostinato works: setting up a MIDI keyboard, the computer keys, what stays on your device, and every web component."
line: "How ostinato works, and how it is built."
---

How the app works, and how it's built. If something here is wrong or missing, say so in [#ostinato:matrix.org](https://matrix.to/#/#ostinato:matrix.org).

## Using it

- [A MIDI keyboard](/docs/midi): plug one in, and what to do when it stays silent
- [Computer keys](/docs/keys): play with the letters, and the shortcuts
- [Colors](/docs/colors): light and dark, and colors for colour blindness
- [Your data](/docs/data): what stays on your device, and moving it to another one

## Building with it

- [Page shells](/docs/shells): the frame every page shares, and the four layouts a page can be
- [Plugins](/docs/plugins): how audio effects and devices register themselves into the host
- [Components](/docs/components): every element the site is made of, its attributes and events, with live examples
- [Events](/docs/events): every event the parts send each other, who sends it and who listens
`,M=`---
title: "Computer keys"
description: "Play the piano with your computer's letters, and the shortcuts for the dock and the lessons."
---

The letters of your computer keyboard play the dock from anywhere on the site, unless you're typing in a field.

<key-map notes="C D E F G A B C" marks="Q W E R T Y U I"></key-map>

**Q** is C, and the letters to its right climb the white keys up to **]**, a G. The **number row** above them plays the black keys: 2 is C♯, 3 is D♯, 5 is F♯ and so on. The bottom row carries on from there: **Z** is the A after that G, up to **/**, with the row above it (A, S, F, G…) as its black keys. Hold a few at once for chords.

## Shortcuts

Letters alone always play. Shortcuts use the browser's own modifier with a letter: **Alt** in Chrome on Windows and Linux, **Alt+Shift** in Firefox, **Control+Option** on a Mac.

| Key | What it does |
| --- | --- |
| H | hide or show the keys |
| S | piano settings: sound, note effects, MIDI |
| K | search: opens the menu with the search field ready. **Ctrl+K** (**⌘K** on a Mac) does too, without the modifier above, even while typing |
| , . | the keys an octave down or up |
| P | play: the band, a chord, a scale, the quiz |
| N | next step, in a lesson |
| Escape | close the settings or the menu |

← and → also move the keys an octave down or up, and **Shift+↑** / **Shift+↓** transpose a half step up or down, from anywhere on the page — no modifier, no need to click or tab to the keys first. Plain ↑ and ↓ are left alone, so the page still scrolls; a field, a select, an open dialog or popover, and anything else using its own arrows (tone-shift, a selected note in a piano roll) keep them too. The menu (☰) lists this page's shortcuts, under “Computer keys”.

## For developers

An element never carries a key: it names its action with \`shortcut="octave-up"\`, and [src/lib/ui/shortcuts.js](https://github.com/radio4000/sctlib-piano/blob/main/src/lib/ui/shortcuts.js) is the one list of action → key. [\`<key-shortcuts>\`](/docs/components/key-shortcuts) reads it, writes \`accesskey\` or \`aria-keyshortcuts\` onto the element, and dispatches the ones with no native mechanism (an arrow, Ctrl+K); \`list\` shows them.
`,N=`---
title: "A MIDI keyboard"
description: "Play ostinato from a real keyboard over USB or Bluetooth, and what to check when nothing happens."
---

Any MIDI keyboard can play the keys at the bottom of the screen: velocity, sustain pedal and all. Lessons hear it the same as a tap.

## Connect

1. Plug the keyboard in (USB, or pair it over Bluetooth MIDI).
2. Open the piano settings, the ⚙︎ on the dock, and press **Use a MIDI keyboard**.
3. Allow MIDI when the browser asks. From then on the site connects by itself.

The line under the button says what happened. With more than one keyboard, pick which one plays, or let them all.

Hearing every note twice, from the keyboard and from the laptop? Tick **Silent keys** in the piano settings. What you play stays quiet here; lessons, demos and the band still sound.

## Which browsers

| Browser | MIDI |
| --- | --- |
| Chrome, Edge, Opera, Brave on a computer or Android | yes |
| Firefox on a computer | yes, after installing a small site permission add-on it offers |
| Safari, and any browser on iPhone or iPad | no: Apple doesn't let the web use MIDI yet |

Without MIDI, the keys on screen and your [computer keys](/docs/keys) play as always.

## When nothing happens

**On Linux, is your browser a Snap?** Ubuntu installs Chromium and Firefox as Snaps, which are kept away from MIDI until you let them in. Check with \`snap list | grep -E "chromium|firefox"\`. If yours is there:

\`\`\`sh
sudo snap connect chromium:alsa
\`\`\`

(or \`firefox:alsa\`), then quit the browser completely (\`pkill -f chromium\`) and open it again.

**On Linux, also try this.** Many systems don't load the kernel's MIDI part until something asks for it, and browsers don't ask. In a terminal:

\`\`\`sh
sudo modprobe snd-seq
aconnect -i
\`\`\`

If your keyboard is in the list \`aconnect -i\` prints, the computer sees it. Now quit the browser completely (every window) and open it again: it looks for MIDI only once, when it starts. To load it at every start: \`echo snd-seq | sudo tee /etc/modules-load.d/midi.conf\`.

**"Waiting for the browser to allow MIDI…" and no question.** Firefox shows its question as a small icon at the left of the address bar, easy to miss. Click it and allow. Check that \`dom.webmidi.enabled\` is \`true\` in \`about:config\`; some Linux builds turn it off. Firefox may refuse MIDI altogether on shared addresses like \`github.io\`; Chrome or Edge work there.

**"MIDI was not allowed."** You, or the browser, said no once and it remembers. Open the site settings (the icon left of the address) and allow MIDI, then press the button again.

**"MIDI is on, but the browser sees no keyboard."** The browser can't see the device:

- On Linux, browsers installed as a Flatpak or a Snap are kept away from MIDI devices. Install the browser from your distribution's packages or the maker's .deb or .rpm, or give the Flatpak access to devices (\`flatpak override --user --device=all com.google.Chrome\`).
- Check that the computer sees it at all: \`aconnect -l\` on Linux, Audio MIDI Setup on a Mac. If it isn't there, try another cable or port; some cables only charge.
- Another program holding the keyboard (a DAW, a synth) can keep it from the browser on some systems. Close it and reload.

**"The browser couldn't reach the computer's MIDI system"**, or Chrome's \`InvalidStateError: Platform dependent initialization failed\`. On Linux, browsers talk to MIDI through the ALSA sequencer, the file \`/dev/snd/seq\`. If \`ls -l /dev/snd/seq\` says it isn't there, its kernel module isn't loaded: \`sudo modprobe snd-seq\` loads it now, and \`echo snd-seq | sudo tee /etc/modules-load.d/midi.conf\` at every start. Then quit the browser completely and open it again. Firefox needs it too, and without it may never ask at all. A Flatpak or Snap browser can't see it even when it's there.

**"The browser couldn't open MIDI (…)."** The words in brackets come from the browser. Share them in the [Matrix room](https://matrix.to/#/#ostinato:matrix.org) and we'll look.

**It's connected but keys play nothing.** Check the keyboard is picked in the settings (not **None**), and that the keyboard's own local volume or MIDI out isn't off.

## The other way: ostinato as a keyboard

The settings also have an **Output**. Pick a MIDI device or another app there, and everything you play on the screen goes out to it too: ostinato becomes a MIDI keyboard for a synth, a DAW or another web page. On Linux and Windows, a virtual MIDI port (ALSA's \`snd-virmidi\`, or loopMIDI) connects two programs on the same computer.

## For developers

One Web MIDI connection serves the whole page, so the permission is asked once. See [\`<piano-midi>\`](/docs/components/piano-midi) for the settings element and its events.
`,P='---\ntitle: "Plugins"\ndescription: "How audio effects and devices plug into ostinato without modifying the host."\n---\n\nAn ostinato plugin is a self-contained folder under `src/lib/plugins/<role>/<id>/` that registers itself into a host slot (`audio-fx`, and later `input`, `note-fx`, `instrument`, `clip-view`). Removing a plugin\'s folder leaves the host running cleanly with no empty slot and no broken audio graph.\n\n## Host contract\n\n- **Registry** (`src/lib/audio/devices.js`): `registerDevice({ id, role, topology, label, params, createAudio })`.\n- **Audio bus** (`src/lib/audio/fx-bus.js`): `<piano-audio>` wires registered `audio-fx` devices between channel outputs and master gain (`topology: "send"` in parallel, `"insert"` in series). With no effects registered, channels pass straight through dry.\n- **Parameters & MIDI**: each parameter is declared once as `{ id, label, kind, range, default, unit?, midi? }`. From that declaration come `<device-panel>` controls, versioned `ostinato:devices` storage, `<device-params>` docs tables, and automatic MIDI CC routing.\n\n## Worked example: Reverb\n\n`src/lib/plugins/audio-fx/reverb/` contains `audio.js` (the 1.4 s stereo convolver send node) and `index.js` (the `registerDevice` call). `src/lib/plugins/index.js` discovers every `src/lib/plugins/*/*/index.js` automatically at build time.\n\n<device-params device="reverb"></device-params>\n',F=`---
title: "Page shells"
description: "The frame every page shares, and the four layouts a page can be: entry, index, prose, workspace."
---

Every page sits in one frame: the bar at the top (where you are, the menu with search in it), the content band, and the dock with the keys. The content band fills everything between the bar and the dock, at every size. It is a size container named \`band\`, so a page can ask how much room it has with the keys open or folded (\`@container band (…)\`).

Every page is one of four shells, from \`src/lib/Shell.svelte\`, laid out in \`src/lib/css/shells.css\`. Places are attributes: \`data-shell\` on the page's \`<article>\`, \`data-slot\` on its parts. Pages of one shell put each slot at the same place, so moving between them moves only what's in the slots.

- **entry**: one thing to learn, a lesson step, a note, an interval, a chord, a chord kind, a scale. Slots: the head (label, name, one line), the stage, a \`<quest-list>\` as the side card, the Next row (\`next\`), the \`rail\`.
- **index**: lists to open, the lessons, the library's lists, search, favourites, progress. Its plain lists become as many columns as fit.
- **prose**: text to read, docs and about, with "on this page" (\`rail\`) made from its headings at build time.
- **workspace**: a tool that takes the whole band, marked \`data-slot="tool"\`.

## Entry

The head is always the same three lines: a small label ("Step 2 of 3", "Chord"), the name, one line. The stage, the thing to see and hear, starts right under it. On a wide screen the card goes to a side column level with the label, the Next row under it; on a very wide one a rail at the far left lists where this sits among its kind (the steps of the stage, the twelve chords of a kind, all scales), in the margin, so the page itself never moves for it. On a phone the card comes right under the name and holds to the top as you scroll, and the Next row holds above the keys; in a short band both sit in the page.

## Workspace

Home is a workspace too: the scratch fills the band, with the piano already open for a first touch and a link to the lesson road.

A tool page wraps itself in \`<Shell shell="workspace" title="…">\`; as markdown it says \`shell: workspace\` in its frontmatter (then the bar shows its title as the last place in "you are in"). Its head takes no room: the name is in the bar, the \`<h1>\` stays for screen readers and the outline. Its tool is one element marked \`data-slot="tool"\`: it gets the band's whole width and all its height, sizes itself to that box and scrolls inside itself if it must. No second \`<h1>\`, no viewport units.

The music gets the screen: a tool's controls are one row of 44px icon buttons at most (the [sketchpad](/docs/components/sketch-pad)'s is 44px under the bar), never stretched on a wide screen; a status line floats over the tool instead of taking a row; and the tempo is the bar's, never a second one.

## Sizes

All in rem off the root size: the text column is 38rem, the side 22rem, the rail 14rem. Together they fit the band of a 1280 screen, so a page looks the same from there up, and a bigger root size (stage mode) enlarges a page whole.
`,I=`---
title: "Major or minor?"
---

A **[major](/library/chords/C)** chord sounds bright and settled. A **[minor](/library/chords/Cm)** chord sounds darker. Tap each to hear it.

<key-map notes="C E G" marks="root 3rd 5th"></key-map>

<key-map notes="C Eb G" marks="root 3rd 5th"></key-map>

Now only your ears: the keys stay dark.

<ear-quiz kinds="major minor" rounds="8"></ear-quiz>

<details>
<summary>What's the difference</summary>

One note. The middle one, the **third**, sits one key lower in minor. You played both in "change a third".

</details>
`,L=`---
title: "Distances between notes"
---

An **[interval](/library/intervals)** is the distance between two notes. Count every key, black ones too.

<quest-list title="Listen" after="Root and fifth with no third: neither major nor minor." then="60 63 60 64 60 67" then-gap="300">
<quest-item type="sequence" quest-id="major-third" notes="C E" tip="4 keys up, a major third: bright">C, then E</quest-item>
<quest-item type="sequence" quest-id="minor-third" notes="C D#" tip="3 keys up, a minor third: darker">C, then E♭</quest-item>
<quest-item type="sequence" quest-id="fifth" notes="C G" tip="7 keys up, a fifth: open and strong">C, then G</quest-item>
<quest-item type="chord" quest-id="power" notes="C G" window-ms="1200" tip="The fifth at once: a power chord on C">C and G together</quest-item>
</quest-list>

<details>
<summary>What's inside a chord</summary>

A major chord is a [major third](/library/intervals/major-3rd) with a [minor third](/library/intervals/minor-3rd) on top. Minor is the other way round. Both span a [fifth](/library/intervals/perfect-5th).

There are twelve of these distances in an octave. The [intervals](/library/intervals) page has them all, each with a tune you know.

</details>
`,R=`---
title: "Lessons"
description: "In order, at your own pace."
author: "sctlib"
---

<lesson-list>
<section>
<h2><small>1</small> Find your way <span data-ui data-count>0 of 3</span></h2>
<p>Make a sound, read the black keys like a map, name every white key.</p>
<ol>
	<li><a href="/ex/intro/001-make-a-sound">Make a sound</a></li>
	<li><a href="/ex/intro/002-twos-and-threes">Twos and threes</a></li>
	<li><a href="/ex/intro/003-the-white-keys">The white keys have names</a></li>
</ol>
</section>
<section>
<h2><small>2</small> Keep time <span data-ui data-count>0 of 7</span></h2>
<p>Tap along to a click, count a bar, copy a tune with a silent beat and move it, play a backbeat, keep time with the drums.</p>
<ol>
	<li><a href="/ex/time/001-tap-along">Tap along</a></li>
	<li><a href="/ex/time/002-count-to-four">Count to four</a></li>
	<li><a href="/ex/time/003-copy-the-tune">Copy the tune</a></li>
	<li><a href="/ex/time/004-move-the-gap">Move the gap</a></li>
	<li><a href="/ex/time/005-backbeat">Backbeat</a></li>
	<li><a href="/ex/time/006-with-the-band">Keep time with the band</a></li>
	<li><a href="/ex/time/007-place-a-rest" data-due="ex/time/004-move-the-gap" data-wait="1">Place a rest</a></li>
</ol>
</section>
<section>
<h2><small>3</small> First chords <span data-ui data-count>0 of 8</span></h2>
<p>One hand shape, four chords, and a band to play them with.</p>
<ol>
	<li><a href="/ex/practice/001-triad-c-major">C major triad</a></li>
	<li><a href="/ex/practice/002-the-room">The room</a></li>
	<li><a href="/ex/practice/003-change-a-third">Change a third</a></li>
	<li><a href="/ex/practice/004-triad-shape">One shape, four chords</a></li>
	<li><a href="/ex/practice/005-the-pull-home">The pull home</a></li>
	<li><a href="/ex/practice/006-two-hands">Two hands</a></li>
	<li><a href="/ex/practice/007-jam-with-the-band">Jam with the band</a></li>
	<li><a href="/ex/practice/008-e-minor">E minor</a></li>
</ol>
</section>
<section>
<h2><small>4</small> Build a groove <span data-ui data-count>0 of 4</span></h2>
<p>Loop a bass line you play, layer chords on it, add drums, keep it: your first track, start to end.</p>
<ol>
	<li><a href="/ex/studio/001-loop-a-bass-line">Build a groove: a bass line</a></li>
	<li><a href="/ex/studio/002-layer-chords">Build a groove: chords on top</a></li>
	<li><a href="/ex/studio/003-add-drums">Build a groove: drums</a></li>
	<li><a href="/ex/studio/004-keep-it">Build a groove: keep it</a></li>
</ol>
</section>
<section>
<h2><small>5</small> Hear it <span data-ui data-count>0 of 2</span></h2>
<p>Tell major from minor with your eyes shut. Intervals, the bricks chords are made of.</p>
<ol>
	<li><a href="/ex/ear/001-major-or-minor">Major or minor?</a></li>
	<li><a href="/ex/ear/002-intervals">Distances between notes</a></li>
</ol>
</section>
<section>
<h2><small>6</small> Into jazz <span data-ui data-count>0 of 3</span></h2>
<p>Seventh chords, the ii–V–I, and your first swing.</p>
<ol>
	<li><a href="/ex/sevenths/001-seventh-chords">Add a fourth note</a></li>
	<li><a href="/ex/sevenths/002-two-five-one">The ii–V–I</a></li>
	<li><a href="/ex/sevenths/003-swing-the-two-five-one">Swing with the band</a></li>
</ol>
</section>
<section>
<h2><small>7</small> Songs <span data-ui data-count>0 of 4</span></h2>
<p>Gypsy Woman's bass and organ riff, over a house beat, with both hands.</p>
<ol>
	<li><a href="/ex/songs/001-gypsy-woman-bass">Gypsy Woman: bass</a></li>
	<li><a href="/ex/songs/002-gypsy-woman-organ">Gypsy Woman: organ</a></li>
	<li><a href="/ex/songs/003-gypsy-woman-take-turns">Gypsy Woman: hands</a></li>
	<li><a href="/ex/songs/004-gypsy-woman-the-riff">Gypsy Woman: riff</a></li>
</ol>
</section>
<section data-soon>
<h2><small>8</small> Standards <span data-ui>coming</span></h2>
<p>Lead sheets, Autumn Leaves, the blues, left hand shells under a melody.</p>
</section>
<section data-soon>
<h2><small>9</small> Voicings <span data-ui>coming</span></h2>
<p>Rootless voicings, voice leading, playing with a bass player.</p>
</section>
<section data-soon>
<h2><small>10</small> Bill Evans <span data-ui>coming</span></h2>
<p>Waltz for Debby, Peace Piece: touch, space and reharmonisation.</p>
</section>
</lesson-list>
`,z=`---
title: "Make a sound"
---

<input-pick></input-pick>

<quest-list title="Your turn" then="60 64 67 72" then-gap="160">
<quest-item type="pressAnyNote" quest-id="first-sound" tip="There's no wrong note">Press any key</quest-item>
</quest-list>
`,B=`---
title: "Twos and threes"
---

The black keys come in twos and threes.

<quest-list title="Find them" after="From one C to the next is an octave." then="48 60 72" then-gap="350">
<quest-item type="sequence" quest-id="two-blacks" notes="C# D#" tip="Two black keys side by side">Play the two black keys</quest-item>
<quest-item type="sequence" quest-id="three-blacks" notes="F# G# A#" tip="The three right next to them">Play the three</quest-item>
<quest-item type="pressNoteName" quest-id="find-c" name="C" tip="The white key left of the two">Find a C</quest-item>
<quest-item type="sequence" quest-id="two-cs" notes="C4 C5" tip="Same note, one low, one high">A low C, then the next C up</quest-item>
<quest-item type="pressNoteName" quest-id="find-f" name="F" tip="The white key left of the three">Find an F</quest-item>
</quest-list>

The piano is the same twelve notes, over and over.
`,V=`---
title: "The white keys have names"
---

Seven names: A B C D E F G. Then they start again.

<quest-list title="Find them" after="That was a C major scale: do re mi." then="60 62 64 65 67 69 71 72 67 64 60" then-gap="140">
<quest-item type="pressNoteName" quest-id="find-d" name="D" tip="Between the two black keys">Find a D</quest-item>
<quest-item type="pressNoteName" quest-id="find-e" name="E" tip="Right of the two black keys">Find an E</quest-item>
<quest-item type="pressNoteName" quest-id="find-g" name="G" tip="Inside the three, on the left">Find a G</quest-item>
<quest-item type="pressNoteName" quest-id="find-a" name="A" tip="Inside the three, on the right">Find an A</quest-item>
<quest-item type="pressNoteName" quest-id="find-b" name="B" tip="Right of the three black keys">Find a B</quest-item>
<quest-item type="sequence" quest-id="c-to-c" notes="C D E F G A B C" tip="Every white key, one after the other">Walk up from C to C</quest-item>
</quest-list>

Every scale has a page: this one is [C major](/library/scales/major).
`,pe=`---
title: "Practice — C major triad"
---

Three notes at once make a chord. Tap these to hear [C major](/library/chords/C).

<key-map notes="C E G" view="names"></key-map>

<quest-list title="Your turn" then="60 64 67 72" then-gap="220">
<quest-item type="chord" quest-id="chord-c-major" notes="C4 E4 G4" window-ms="1200" tip="C, E and G together: skip a key between each">C major</quest-item>
<quest-item type="sequence" quest-id="chord-c-unfold" notes="C4 E4 G4" tip="C, then E, then G, slowly">Now one at a time</quest-item>
</quest-list>
`,me=`---
title: "Practice — the room"
---

Every sound rings in a room: turn this one up, play anything, let go, and listen to what's left.

<device-panel device="reverb"></device-panel>

<quest-list title="Your turn" then="60 64 67">
<quest-item type="pressAnyNote" quest-id="room-big" param="reverb.amount" min="100" tip="Slide Reverb all the way right, then play and let go">Play in a big room</quest-item>
<quest-item type="pressAnyNote" quest-id="room-dry" param="reverb.amount" max="8" tip="Slide Reverb all the way left: the sound stops when your hand does">Play in no room at all</quest-item>
<quest-item type="pressAnyNote" quest-id="room-yours" tip="Set it anywhere: it stays that way on every page">Pick the room you like and play</quest-item>
</quest-list>

<details>
<summary>What the room is doing</summary>

What you hear after you let go is **reverb**: the sound bouncing off walls,
floor and ceiling, thousands of echoes so close together they blur into one
tail. A small room gives a short tail, a church a long one. Sound with none
of it is called *dry*, with lots of it *wet*.

The knob sets how much of that tail joins the sound. A little makes the
piano feel like it's somewhere; a lot blurs one chord into the next, which
is lovely slow and muddy fast. It lives in the keyboard's settings too, and
a MIDI controller's effect knob turns it.

</details>
`,he=`---
title: "Practice — change a third"
---

<tone-shift notes="C E G" selected="1" compare="lower" ear base="../.."></tone-shift>

Hold C major, then slide its middle note one key down. Hear it turn dark.

<quest-list title="Your turn" then="60 64 67 60 63 67" then-gap="200">
<quest-item type="chord" quest-id="third-c-major" notes="C E G" window-ms="1200" tip="C, E and G together">C major</quest-item>
<quest-item type="chord" quest-id="third-c-minor" notes="C Eb G" window-ms="1200" tip="Keep C and G, move E one key down to E♭">C minor</quest-item>
<quest-practice kind="chord" id="minor" root="C"></quest-practice>
</quest-list>

Next key moves the chord to a new root: do it again there.

Listen plays one of the two with the keys dark. Pick the middle note you heard.

<details>
<summary>What changed</summary>

The middle note is the chord's **third**. From C up to E is a [major third](/library/intervals/major-3rd), four half steps: that makes [major](/library/chords/major). From C up to E♭ is a [minor third](/library/intervals/minor-3rd), three half steps: that makes [minor](/library/chords/minor). The root and the fifth stay where they are, on every root.

</details>
`,ge=`---
title: "Practice — one shape, four chords"
---

One hand shape makes all four of these chords: play a key, skip a key, play, skip, play.

<chord-shapes chords="Am F C G"></chord-shapes>

<quest-list title="Play the loop" then="57 60 64 53 57 60 48 52 55 55 59 62" then-gap="160">
<quest-item type="chord" quest-id="chord-a-minor" notes="A C E" window-ms="1200" tip="A, C, E. Let it ring">A minor</quest-item>
<quest-item type="chord" quest-id="chord-f-major" notes="F A C" window-ms="1200" tip="Keep A and C, move one finger down to F">F major</quest-item>
<quest-item type="chord" quest-id="chord-c-major-any" notes="C E G" window-ms="1200" tip="The same shape, from C">C major</quest-item>
<quest-item type="chord" quest-id="chord-g-major" notes="G B D" window-ms="1200" tip="The same shape, from G">G major</quest-item>
</quest-list>

**[A minor](/library/chords/Am), [F](/library/chords/F), [C](/library/chords/C), [G](/library/chords/G)**, round and round: a lot of songs are only this loop. Let each chord ring, and hum something over it.
`,_e=`---
title: "Practice — the pull home"
---

Swap one chord and the loop turns sadder: **[A minor](/library/chords/Am), [G](/library/chords/G), [F](/library/chords/F), [E major](/library/chords/E)**.

<chord-shapes chords="Am G F E"></chord-shapes>

<quest-list title="Your turn" after="Hear E major lean back toward A minor? That's the pull." then="57 60 64 55 59 62 53 57 60 52 56 59 57 60 64" then-gap="160">
<quest-item type="chord" quest-id="pull-am" notes="A C E" window-ms="1200" tip="A, C, E: home">A minor</quest-item>
<quest-item type="chord" quest-id="pull-g" notes="G B D" window-ms="1200" tip="Every finger one step down">G major</quest-item>
<quest-item type="chord" quest-id="pull-f" notes="F A C" window-ms="1200" tip="One more step down">F major</quest-item>
<quest-item type="chord" quest-id="pull-e" notes="E G# B" window-ms="1200" tip="E, G♯, B: the middle note is the black key between G and A">E major</quest-item>
</quest-list>

Go round again. Stop on E major, let it hang, then fall home to A minor.

Play it slow and soft. Sad music doesn't need to be loud.
`,ve=`---
title: "Practice — two hands"
---

A band splits the work: the bass plays one low note, the keys play the rest. Your two hands can do the same.

<chord-shapes chords="Am F C G"></chord-shapes>

<quest-list title="Hands apart" then="45 60 64 41 57 60 48 64 67 43 59 62" then-gap="200">
<quest-item type="sequence" quest-id="hands-bass" notes="A3 F3 C4 G3" tip="Left hand alone, one finger: the bottom note of each chord">Left hand: A, F, C, G</quest-item>
<quest-item type="chord" quest-id="hands-am" notes="A3 C4 E4" window-ms="1200" tip="Left hand A, right hand C and E, all at once">A minor, two hands</quest-item>
<quest-item type="chord" quest-id="hands-f" notes="F3 A3 C4" window-ms="1200" tip="Left hand F, right hand A and C">F major, two hands</quest-item>
<quest-item type="chord" quest-id="hands-c" notes="C4 E4 G4" window-ms="1200" tip="Left hand C, right hand E and G">C major, two hands</quest-item>
<quest-item type="chord" quest-id="hands-g" notes="G3 B3 D4" window-ms="1200" tip="Left hand G, right hand B and D">G major, two hands</quest-item>
</quest-list>

Then the left hand first and the right hand a moment later: bass, chord, bass, chord. That's what you'll play with the band next.
`,ye=`---
title: "Jam with the band"
---

<band-intro>Yellow: chord. Blue: bass.</band-intro>

<jam-band chords='["Am","F","C","G"]' bpm="70"></jam-band>

The band counts you in. Start with just the bass note, then add the
chord on beat one, the way you did with two hands. Miss one? The band
doesn't stop, so neither do you.
`,be=`---
title: "E minor"
description: "E minor and its power chord, then a two-chord jam."
---

Play the lowest E you can find and let it ring. Heavy guitar riffs keep coming home to that note.

<quest-list title="Find it" after="E and B with no G: that's a power chord." then="40 52 55 59 38 50 54 57 40 52 55 59" then-gap="160">
<quest-item type="pressNoteName" quest-id="em-root" name="E" tip="Right of the two black keys">Find E</quest-item>
<quest-item type="chord" quest-id="em-chord" notes="E G B" window-ms="1200" tip="E, G and B together: the A minor shape, moved">E minor</quest-item>
<quest-item type="chord" quest-id="em-power" notes="E B" window-ms="1200" tip="Drop the G: no light, no dark, just raw">E and B</quest-item>
<quest-item type="chord" quest-id="d-chord" notes="D F# A" window-ms="1200" tip="One step down: D, F♯, A">D major</quest-item>
</quest-list>

The G is what makes **[E minor](/library/chords/Em)** dark.

## Two chords and a band

<band-intro>Em, then D. Let each ring.</band-intro>

<jam-band chords='["Em","D"]' bpm="76"></jam-band>

When that sits, play only the low E on the E minor bars, over and over: that's a riff.
`,xe=`---
title: "Add a fourth note"
---

Put one more note on top of a chord and its colour changes. That note is the **seventh**. Tap each to hear it.

<chord-shapes chords="Cmaj7 Dm7 G7"></chord-shapes>

<quest-list title="Your turn" then="60 64 67 71">
<quest-item type="chord" quest-id="cmaj7" notes="C E G B" window-ms="1500" tip="C, E, G, B: soft and dreamy">Cmaj7</quest-item>
<quest-item type="chord" quest-id="dm7" notes="D F A C" window-ms="1500" tip="D, F, A, C: mellow">Dm7</quest-item>
<quest-item type="chord" quest-id="g7" notes="G B D F" window-ms="1500" tip="G, B, D, F: restless, it wants to go home">G7</quest-item>
</quest-list>

Now with your ears: **[Cmaj7](/library/chords/Cmaj7)**, **[Dm7](/library/chords/Dm7)** or **[G7](/library/chords/G7)**. Listen for the mood, not the notes. The restless kind is called **dominant**.

<ear-quiz kinds="maj7 m7 7" rounds="9"></ear-quiz>
`,Se=`---
title: "The ii–V–I"
---

Two notes of each chord are enough, and they hardly move.

<quest-list title="Guide tones" after="One finger at a time, one key down: that's voice leading." then="50 53 57 60 55 59 62 65 48 52 55 59" then-gap="140">
<quest-item type="chord" quest-id="ii" notes="F C" window-ms="1200" tip="Just F and C">Dm7</quest-item>
<quest-item type="chord" quest-id="v" notes="F B" window-ms="1200" tip="Keep F, move C down to B">G7</quest-item>
<quest-item type="chord" quest-id="i" notes="E B" window-ms="1200" tip="Keep B, move F down to E">Cmaj7</quest-item>
</quest-list>

Then add the root low in the left hand: D, then G, then C.

<details>
<summary>Why two–five–one</summary>

**[Dm7](/library/chords/Dm7) → [G7](/library/chords/G7) → [Cmaj7](/library/chords/Cmaj7)**: D, G and C are the 2nd, 5th and 1st notes of [the C major scale](/library/scales/major). Jazz tunes are full of this trip, chained in different keys.

The two notes you played are each chord's **third** and **seventh**. They say which chord it is; the bass can take the rest.

</details>
`,Ce=`---
title: "Swing with the band"
---

<band-intro>Dm7, G7, Cmaj7, Cmaj7.</band-intro>

<jam-band chords='["Dm7","G7","Cmaj7","Cmaj7"]' bpm="90" feel="swing" voice-lead guide-tones></jam-band>

The band swings now: a ride cymbal, and a bass that walks from chord to chord.

Play each chord on beat one, whole or with only its **third and seventh**: both count. Let the bass do the rest.

When that's easy, play the chord a little **after** the beat. Pianists call that comping.

<details>
<summary>Why the lit keys hardly move</summary>

The band shows each chord in the shape nearest the last one, the way a pianist would play it. Some have the root on top. That's fine: the bass has the root.

</details>
`,we=`---
title: "Gypsy Woman: bass"
description: "Crystal Waters' organ riff, starting with one finger on the bass."
line: false
---

<band-intro>Left hand: the lit key.</band-intro>

<jam-band riff="gypsy-woman" bars="1 3" bpm="96" mute="bass"></jam-band>

Tap the notes to hear them, then press play. Only three: **A**, then **B♭** right next to it, then **D**. Play
each one with the kick drum and hold it until the next. Listen to the
organ while you do: the same chords sound different over each bass
note.

To hear the whole riff first, tap **you play** next to Bass under the
band, and the band plays it too.
`,Te=`---
title: "Gypsy Woman: organ"
description: "Four right-hand shapes, in the order the riff plays them, then the band."
line: false
---

<band-intro>Right hand: four shapes, then play.</band-intro>

<jam-band riff="gypsy-woman" bars="1 3" bpm="96" mute="piano"></jam-band>

Tap each shape to hear it, try it, then press play: the band takes the bass.

From one shape to the next, most fingers stay put.

<details>
<summary>Why the shapes have those names</summary>

Hold G C E and watch the name above the keys: **C**. Add an A below it with your left hand and it turns into **Am7**. Swap the A for a C and it's plain C again. Your right hand didn't move; the bass decided. So each shape is named for the chord it makes with the band's bass.

</details>
`,Ee=`---
title: "Gypsy Woman: hands"
description: "Bass, organ, bass, organ: the hands take turns."
line: false
---

<band-intro>Left hand on blue, right on yellow.</band-intro>

<jam-band riff="gypsy-woman" bars="1 3" bpm="90" mute="bass piano"></jam-band>

Press play, listen once, then join in. The organ comes **just after** each bass note, never with it. Let your right hand answer your left.

On a phone you play one part and the band the other: tap **you play** next to a part under the band to hand it back.

When you stop, your notes show as blue strips under the band's.
`,De=`---
title: "Gypsy Woman: riff"
description: "Eight bars of Crystal Waters' organ riff with both hands."
line: false
---

<band-intro>Four bars now, both hands.</band-intro>

<jam-band riff="gypsy-woman" bars="1-4" bpm="96" mute="bass piano"></jam-band>

New: bar 2's two shapes and bass notes, and bar 4's bass walking down into bar 1.
Bar 2 is G B♭ D F over G, then G B♭ D E over C: move one finger. Bar 4 is bar 3 again,
with the bass stepping down D, B, B♭ so it lands on the A.

Then the second half. It starts like the first, and bar 6 slides: E7,
E♭7, then back home to Dm7, with the bass sliding E, D♯, D under it.

<jam-band riff="gypsy-woman" bars="5-8" bpm="96" mute="bass piano"></jam-band>

When it sits, play the bass in **octaves**: the same note with your
thumb and little finger, eight white keys apart. That's how the record
plays it. Then bring the tempo up toward 120.
`,Oe=`---
title: "Build a groove: a bass line"
description: "Two notes, low: play them along with the example, then loop what you played."
shell: workspace
line: false
---

<div data-slot="card">
<loop-toggle notes="45 45 40 40" gap="420" duration="380" program="33" label="the example bass line"></loop-toggle>
<quest-list compact title="Your turn">
<quest-item type="sequence" quest-id="groove-bass" notes="A A E E" tip="Tap ↻ beside this to hear the example. Play along low on the keys: A, A, E, E. Your own line is welcome too.">Play A A E E</quest-item>
<quest-item type="studio" do="loop" quest-id="groove-loop" tip="Stop the example, play your line once more, then tap ↻ in the top bar: it loops what you just played.">Loop it</quest-item>
</quest-list>
</div>

<note-scratch data-slot="tool" data-plays="always"></note-scratch>
`,ke=`---
title: "Build a groove: chords on top"
description: "Your bass line loops; play two chords over it and keep them as a layer."
shell: workspace
line: false
---

<div data-slot="card">
<loop-toggle notes="57 60 64" duration="900" label="A minor"></loop-toggle>
<quest-list compact title="Your turn">
<quest-item type="studio" do="loop" quest-id="groove-again" tip="Tap ↻ in the top bar: your bass line from the step before loops again.">Start your loop</quest-item>
<quest-item type="studio" do="layer" quest-id="groove-layer" tip="Tap ↻ again, then Record a layer, and over one pass play A minor (A C E), then E minor (E G B).">Layer Am, then Em</quest-item>
</quest-list>
</div>

<note-scratch data-slot="tool" data-plays="always"></note-scratch>
`,Ae=`---
title: "Build a groove: drums"
description: "Your bass and chords as tracks in the Sketchpad; add a drum track under them."
shell: workspace
line: false
---

<div data-slot="card">
<quest-list compact title="Your turn">
<quest-item type="studio" do="play" quest-id="groove-hear" tip="Tap ▶: your bass line and your chords play as two tracks.">Play your groove</quest-item>
<quest-item type="studio" do="track" drums quest-id="groove-drums" tip="Tap the track button, Add a track, pick Drums as its sound, then tap a Kick on 1 and 3 and a Snare on 2 and 4 in the roll.">Add drums</quest-item>
</quest-list>
</div>

<sketch-pad link scratch data-slot="tool"></sketch-pad>
`,je=`---
title: "Build a groove: keep it"
description: "Hear the whole groove, then send it as a link or save it as MIDI or audio."
shell: workspace
line: false
---

<div data-slot="card">
<quest-list compact title="Your turn">
<quest-item type="studio" do="play" tracks="3" quest-id="groove-all" tip="Tap ▶ and listen: bass, chords and drums together. Mute or change anything you like first.">Hear the whole groove</quest-item>
<quest-item type="studio" do="share save-midi save-audio" quest-id="groove-keep" tip="Share: send the link, or save it as MIDI (for another app) or as audio. It's also in Projects and scratches.">Share or save it</quest-item>
</quest-list>
</div>

<sketch-pad link scratch data-slot="tool"></sketch-pad>
`,Me=`---
title: "Tap along"
description: "A click, your taps, and where they land: with it, rushing or dragging."
---

<beat-tap bpm="80" bars="4"></beat-tap>

Press play. The click counts a bar, then keeps going: tap any key, or
the pad, on every click.

Each tap is a blue strip under its beat. Strips creeping left bar after
bar: you're **rushing**. Creeping right: **dragging**. Speakers add a
little delay, so a strip that's always a bit off is fine. What counts is
that it stays put.
`,Ne=`---
title: "Count to four"
description: "Four beats make a bar; the first one is the strongest. Tap only the ones."
---

<beat-tap bpm="80" bars="4" on="1"></beat-tap>

Listen: the first click of every four is higher. That's **one**, the
downbeat, and four beats from one to the next make a **bar**.

Count along out loud, "**one**, two, three, four", and tap only on one.
The quiet beats still count; you just keep them in your head.
`,Pe=`---
title: "Copy the tune"
description: "Four beats, one of them silent: watch it, then tap it back."
---

<beat-tap notes="60" rest="3" bpm="80" after="Four beats, and one of them silent."></beat-tap>
`,Fe=`---
title: "Move the gap"
description: "Tap a beat to make it the silent one, hear your tune, then play it."
---

<beat-tap notes="60" rest="3" bpm="80" move keep="rest" after="That silence is a rest: a beat you count and don't play."></beat-tap>

<details>
<summary>Why count a beat you don't play?</summary>

A rest keeps its place in the bar. The beat after it still lands on time,
so the silence is part of the tune, not a stop.
</details>
`,Ie=`---
title: "Backbeat"
description: "The kick on 1 and 3, your snare on 2 and 4."
---

<beat-tap bpm="80" bars="4" on="2 4" rows="36:X.......X......." you="38"></beat-tap>

The kick plays on **1** and **3**. You play the snare in between, on
**2** and **4**: tap the pad, or any key.

Kick, snare, kick, snare. That's the **backbeat**, under almost every
pop and rock song. The marked boxes are yours; your hits show where they
fell.
`,Le=`---
title: "Keep time with the band"
description: "A full drum groove, and you on every beat for four bars."
---

<beat-tap bpm="80" bars="4" rows="rock"></beat-tap>

Now the whole kit: hats, kick and snare. Tap every beat, on any key.
Find the snare on 2 and 4 and lean on it; the kick and hats will carry you.

Next come chords, and the band will wait for nobody. This is the habit
that keeps you with it.
`,Re=`---
title: "Place a rest"
description: "A new tune with no gap yet: put one where you like, then play it."
due: "ex/time/004-move-the-gap"
wait: 1
---

<beat-tap notes="64 62 60 62" bpm="72" move bare after="You placed a rest: a beat you counted and didn't play."></beat-tap>
`,ze=`---
title: "Favourites"
description: "Sounds you kept: chords, scales, intervals and voicings, as you played them. Kept on this device."
line: "Sounds you kept, newest first."
---

<favourites-list></favourites-list>
`,Be=`---
title: "Learn piano by playing"
description: "Short steps, each ending in music."
shell: workspace
---

<note-scratch data-slot="tool" data-plays="always" flow></note-scratch>
`,Ve=`---
title: "About"
description: "A free place to learn music by playing it, from the first note to jazz harmony."
---

Ostinato is a place to learn music by playing it, from your first note
to the harmony of Bill Evans. It starts with the piano. It's free, it
works on a phone, and your progress stays on your device: there is no
account.

Read where it is going in the [vision](/info/vision). No piano at
home? Try [without a piano](/info/without-a-piano).

The keyboard at the bottom of every page is a real instrument. Plug in
a MIDI keyboard on Android or a computer and it plays the app too
(iPhones and iPads can't use MIDI in the browser yet). The ⚙︎ button
on the keyboard picks the sound.

It's being built in the open, and a lot is still to come. If something
is wrong, unclear or missing, say so:

- Talk in the Matrix room, [#ostinato:matrix.org](https://matrix.to/#/#ostinato:matrix.org)
- Read and change the code on [GitHub](https://github.com/internet4000/ostinato), under the [GPLv3](https://www.gnu.org/licenses/gpl-3.0.en.html)
- The lessons and pictures are [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/)

How it works, from MIDI keyboards to the components: the [docs](/docs).

Ostinato grew out of [sctlib/piano](https://gitlab.com/sctlib/piano).
`,He=`---
title: "Vision"
---

Ostinato: Italian for "stubborn", the figure that keeps coming back
while everything else moves over it. That is how music is learned, by
coming back to a few bars until they sing.

Ostinato is a place to learn to play music by playing it, from the
first chord on, with a band around you. It starts with the piano, an
orchestra under ten fingers, and will grow to other instruments and
voices.

## From the first chord to Bill Evans

The aim is the whole road: someone who has never touched a keyboard,
playing and understanding music the way Bill Evans did, with rootless
voicings, voice leading, reharmonisation, and touch. That takes years.
The app can't shorten them, but it can make sure every one of those
years goes into what matters.

So ostinato is two things that point at each other.

**The library.** An index of what music is made of: notes, intervals,
chords, scales, voicings, progressions, rhythms, sounds. Every entry is
alive: you see it on the keys, hear it, play it, and see where it shows
up in real songs. One entry, many doors: C major links to its scale,
its chords, the songs that use it.

**The path.** A guided way through the library, in the order a player
needs it, as things to play: exercises, songs, jams with the band. Each
step says why it matters, links to the library entries it uses, and
ends with music, never with a quiz. Roughly:

1. **Hands on the keys.** The notes, the C trick, triads, Am F C G with
   the band; first songs from music you love.
2. **Hearing harmony.** Major and minor, the pull of V to I, the four
   chord families, bass and chords with two hands.
3. **Sevenths and the ii–V–I.** The engine of jazz: shell voicings
   (root, third, seventh), guide tones moving by step.
4. **Standards.** Learning tunes from the lead sheet: Autumn Leaves,
   Blue Bossa, All the Things You Are; comping with the band.
5. **Colour and voice leading.** Rootless A and B voicings, ninths and
   thirteenths, voices moving as little as possible.
6. **Bill Evans.** Waltz for Debby, Peace Piece, the voicings on
   Kind of Blue; reharmonisation, space, touch, and playing as a trio.

## A band, not a test

Today the app asks for a chord and ticks a box. It should feel like
playing with people instead: press play, a simple groove starts, the
keyboard softly lights the next chord just before it comes, and you play
along. Miss one and the band keeps going, as a real band would. Music
happens in time, with others; the app should feel like others.

## Principles

- **Songs first.** Start from music people love, and take it apart: the
  riff, the chords, the feel. Drills live inside songs, not the other
  way round.
- **Show, then let go.** Lit keys and note names at first; they fade as
  you get it, until you play from your ears.
- **Call and response.** The app plays a phrase, you answer. That's how
  ears get trained and how jazz has always been passed on.
- **Musical feedback, not points.** "You rushed the F" or "that was soft
  and even", never scores, streaks or guilt. Practice should pull you
  back on its own.
- **Hear yourself.** Record a jam, listen back, keep the good ones.
- **Leave space.** Fewer notes, better chosen; the app rewards listening
  as much as playing.
- **Small and open.** Plain web components, works with a mouse, a computer
  keyboard, a touchscreen or a real MIDI keyboard, no account needed.

## Milestones

The first milestones walk the first steps of the path, and grow the
library only as far as those steps need it.

1. **Jam on Am F C G.** A backing groove (drums, bass) at an easy tempo,
   the next chord glowing on the keyboard, the app listening and staying
   in time. Done when a beginner plays along for five minutes without
   reading anything and wants to keep going.
2. **Your first song.** Come As You Are: the riff in the left hand, E
   minor chords on top, over the band.
3. **Ears.** Call and response phrases, with lit keys fading out.
4. **Listen back.** Record a jam, play it back, keep it, share it.
5. **A teacher in the room.** Notes on each page that respond to how you
   played: timing, touch, space.

One loop that feels good beats ten features. Each milestone ships only
when it feels good to play.
`,Ue=`---
title: "Without a piano"
---

While you might not yet have a piano, it is possible to start
training, activate these connections between the brain and fingers.

### Exercise

This first exercise can have many variations; the idea, is to be able
to move every finger without moving the other ones, and to "cycle"
between fingers one by one.

Position:
- put both hands on a flat surface (ex: table, book), palm down, hand flat (palm touching surface)
- spread fingers (a bit) wide

Action:
- lift one finger, without moving the other ones
- put the finger down, "like tapping a key"

Movement:
- from left to right, lift every finger one by one
- then right to left, left every finger
- "cycle up and down" both hands

Contraint:
- only finger moves at a time
- the next finger can only move when the previous is back on the surface

Variations:
- hands are no more flat; but "imagine you have an apple under your
  palm", so only your fingertips are touching the surface.
- try lifting random fingers

> It is possible to practise this a bit everywhere and even for a brief moment.
> Also this can be used later on the keyboard.

<quest-list></quest-list>
<quest-item type="text" quest-id="finger-independence">Practice finger independence on a table</quest-item>
`,We=`---
title: "Your progress"
description: "What you've done, kept on this device."
---

<lesson-list>
<section>
<h2><small>1</small> Find your way <span data-ui data-count>0 of 3</span></h2>
<p>Make a sound, read the black keys like a map, name every white key.</p>
<ol>
	<li><a href="/ex/intro/001-make-a-sound">Make a sound</a></li>
	<li><a href="/ex/intro/002-twos-and-threes">Twos and threes</a></li>
	<li><a href="/ex/intro/003-the-white-keys">The white keys have names</a></li>
</ol>
</section>
<section>
<h2><small>2</small> Keep time <span data-ui data-count>0 of 7</span></h2>
<p>Tap along to a click, count a bar, copy a tune with a silent beat and move it, play a backbeat, keep time with the drums.</p>
<ol>
	<li><a href="/ex/time/001-tap-along">Tap along</a></li>
	<li><a href="/ex/time/002-count-to-four">Count to four</a></li>
	<li><a href="/ex/time/003-copy-the-tune">Copy the tune</a></li>
	<li><a href="/ex/time/004-move-the-gap">Move the gap</a></li>
	<li><a href="/ex/time/005-backbeat">Backbeat</a></li>
	<li><a href="/ex/time/006-with-the-band">Keep time with the band</a></li>
	<li><a href="/ex/time/007-place-a-rest" data-due="ex/time/004-move-the-gap" data-wait="1">Place a rest</a></li>
</ol>
</section>
<section>
<h2><small>3</small> First chords <span data-ui data-count>0 of 8</span></h2>
<p>One hand shape, four chords, and a band to play them with.</p>
<ol>
	<li><a href="/ex/practice/001-triad-c-major">C major triad</a></li>
	<li><a href="/ex/practice/002-the-room">The room</a></li>
	<li><a href="/ex/practice/003-change-a-third">Change a third</a></li>
	<li><a href="/ex/practice/004-triad-shape">One shape, four chords</a></li>
	<li><a href="/ex/practice/005-the-pull-home">The pull home</a></li>
	<li><a href="/ex/practice/006-two-hands">Two hands</a></li>
	<li><a href="/ex/practice/007-jam-with-the-band">Jam with the band</a></li>
	<li><a href="/ex/practice/008-e-minor">E minor</a></li>
</ol>
</section>
<section>
<h2><small>4</small> Build a groove <span data-ui data-count>0 of 4</span></h2>
<p>Loop a bass line you play, layer chords on it, add drums, keep it: your first track, start to end.</p>
<ol>
	<li><a href="/ex/studio/001-loop-a-bass-line">Build a groove: a bass line</a></li>
	<li><a href="/ex/studio/002-layer-chords">Build a groove: chords on top</a></li>
	<li><a href="/ex/studio/003-add-drums">Build a groove: drums</a></li>
	<li><a href="/ex/studio/004-keep-it">Build a groove: keep it</a></li>
</ol>
</section>
<section>
<h2><small>5</small> Hear it <span data-ui data-count>0 of 2</span></h2>
<p>Tell major from minor with your eyes shut. Intervals, the bricks chords are made of.</p>
<ol>
	<li><a href="/ex/ear/001-major-or-minor">Major or minor?</a></li>
	<li><a href="/ex/ear/002-intervals">Distances between notes</a></li>
</ol>
</section>
<section>
<h2><small>6</small> Into jazz <span data-ui data-count>0 of 3</span></h2>
<p>Seventh chords, the ii–V–I, and your first swing.</p>
<ol>
	<li><a href="/ex/sevenths/001-seventh-chords">Add a fourth note</a></li>
	<li><a href="/ex/sevenths/002-two-five-one">The ii–V–I</a></li>
	<li><a href="/ex/sevenths/003-swing-the-two-five-one">Swing with the band</a></li>
</ol>
</section>
<section>
<h2><small>7</small> Songs <span data-ui data-count>0 of 4</span></h2>
<p>Gypsy Woman's bass and organ riff, over a house beat, with both hands.</p>
<ol>
	<li><a href="/ex/songs/001-gypsy-woman-bass">Gypsy Woman: bass</a></li>
	<li><a href="/ex/songs/002-gypsy-woman-organ">Gypsy Woman: organ</a></li>
	<li><a href="/ex/songs/003-gypsy-woman-take-turns">Gypsy Woman: hands</a></li>
	<li><a href="/ex/songs/004-gypsy-woman-the-riff">Gypsy Woman: riff</a></li>
</ol>
</section>
<section data-soon>
<h2><small>8</small> Standards <span data-ui>coming</span></h2>
<p>Lead sheets, Autumn Leaves, the blues, left hand shells under a melody.</p>
</section>
<section data-soon>
<h2><small>9</small> Voicings <span data-ui>coming</span></h2>
<p>Rootless voicings, voice leading, playing with a bass player.</p>
</section>
<section data-soon>
<h2><small>10</small> Bill Evans <span data-ui>coming</span></h2>
<p>Waltz for Debby, Peace Piece: touch, space and reharmonisation.</p>
</section>
</lesson-list>

<progress-view></progress-view>
`,Ge=`---
title: "Projects and scratches"
description: "Everything you played, saved on this device: a scratch each time you open the app, a project once you name it."
line: "Saved on this device."
---

<recording-list></recording-list>
`,Ke=`---
title: "tools"
author: "sctlib"
---

Because this site is built using the open web APIs built-in most
web-browsers, as well as the [MIDI standard](https://en.wikipedia.org/wiki/MIDI), it is possible to use each
piano element as midi input and/or output, with other pages, or midi
devices detected by the browser.

### Sketchpad

The [sketchpad](/tools/sketchpad): play a few bars on the keys, fix them by touch, and send them to a friend as a link.

### MIDI

The midi settings are on the right edge of the piano layout:
- midi-input: the piano-layout will listen for incoming MIDI messages
  from the specified source
- midi-output: the piano-kayout will send MIDI messages to the
  specified destination

Don't hesitate to refresh each of the browser pages when midi
input/outputs are not working as expected (and open and let it be known).

### To record notes as MIDI

- https://pianito.netlify.app is a web-app that can be used to record
  the notes played on the piano, in MIDI format (and share it via a
  URL).

### To find out the keys from the notes

- https://partoche.netlify.app is a web-app, that works with midi inputs.

If you open the link above in an other page, you can you this current
page's piano as midi piano, to the \`partoche\` (and \`pianito\` apps).

For this, select these app's midi as \`output\` to this page's main
 \`piano-layout\` (at the bottom of the page).

### piano web-components

The pages of this document are built using the piano-layout web
component and the sounds from the web audio api(s). They are
available as [web-components](/docs/components) to re-use on other web-sites.
`,qe=`---
title: "Sketchpad"
description: "Play a few bars, fix them by touch, and send them to a friend as a link."
shell: workspace
line: "Play a few bars, fix them, send them as a link."
---

<sketch-pad link data-slot="tool"></sketch-pad>
`,Je=`---
title: "Sounds"
shell: workspace
---

Every sound the keyboard can make: the 128 instruments of [General MIDI](https://en.wikipedia.org/wiki/General_MIDI), from the grand piano to the gunshot, and the drum kit. They are all made from scratch in your browser, with no recordings.

Tap one to hear it. The keyboard at the bottom keeps that sound until you pick another one; you can also change it in ⚙.

<gm-sounds></gm-sounds>

With a MIDI keyboard or a sequencer plugged in, each of the 16 channels can play its own instrument (program change), and channel 10 plays the drums. Volume, pan, the sustain pedal, the modulation wheel and pitch bend work too.
`,Ye=e=>{let t=e.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);if(!t)return{metadata:{},body:e};let n={};for(let e of t[1].split(`
`)){let t=e.match(/^(\w+):\s*(.*)$/);if(!t)continue;let[,r,i]=t,a=i.trim();n[r]=/^".*"$/.test(a)?a.slice(1,-1).replace(/\\"/g,`"`):a===`true`||a!==`false`&&a}return{metadata:n,body:e.slice(t[0].length)}},H={"ex/intro/001-without-a-piano":`ex/intro/001-make-a-sound`,"ex/intro/002-piano-layout-introduction":`ex/intro/002-twos-and-threes`,"ex/intro/003-the-notes-and-the-keys":`ex/intro/003-the-white-keys`,"ex/intro/004-piano-keyboard-note-sound":`ex/intro/001-make-a-sound`,"ex/practice/002-c-major-scale":`ex/intro/003-the-white-keys`,"ex/practice/003-find-every-c":`ex/intro/002-twos-and-threes`,"ex/practice/005-four-chord-loop":`ex/practice/004-triad-shape`,"ex/practice/006-the-pull-home":`ex/practice/005-the-pull-home`,"ex/theory/001-intervals":`ex/ear/002-intervals`,"ex/time/003-backbeat":`ex/time/005-backbeat`,"ex/time/004-with-the-band":`ex/time/006-with-the-band`},Xe=e=>e&&H[e]||e,U=[{folder:`ex/intro`,title:`Find your way`,about:`Make a sound, read the black keys like a map, name every white key.`},{folder:`ex/time`,title:`Keep time`,about:`Tap along to a click, count a bar, copy a tune with a silent beat and move it, play a backbeat, keep time with the drums.`},{folder:`ex/practice`,title:`First chords`,about:`One hand shape, four chords, and a band to play them with.`},{folder:`ex/studio`,title:`Build a groove`,about:`Loop a bass line you play, layer chords on it, add drums, keep it: your first track, start to end.`},{folder:`ex/ear`,title:`Hear it`,about:`Tell major from minor with your eyes shut. Intervals, the bricks chords are made of.`},{folder:`ex/sevenths`,title:`Into jazz`,about:`Seventh chords, the ii–V–I, and your first swing.`},{folder:`ex/songs`,title:`Songs`,about:`Gypsy Woman's bass and organ riff, over a house beat, with both hands.`},{title:`Standards`,about:`Lead sheets, Autumn Leaves, the blues, left hand shells under a melody.`},{title:`Voicings`,about:`Rootless voicings, voice leading, playing with a bass player.`},{title:`Bill Evans`,about:`Waltz for Debby, Peace Piece: touch, space and reharmonisation.`}],W=e({pathSteps:()=>Q}),G=Object.assign({"/src/content/docs/clips.md":()=>t(()=>import(`./Cb4eJLRt.js`),__vite__mapDeps([0,1,2,3]),import.meta.url),"/src/content/docs/colors.md":()=>t(()=>import(`./B20rPE3z.js`),__vite__mapDeps([4,1,2,3]),import.meta.url),"/src/content/docs/components/ai-chat.md":()=>t(()=>import(`./C3-DIem_.js`),__vite__mapDeps([5,1,2,3]),import.meta.url),"/src/content/docs/components/band-intro.md":()=>t(()=>import(`./BT5JyE-M.js`),__vite__mapDeps([6,1,2,3]),import.meta.url),"/src/content/docs/components/beat-tap.md":()=>t(()=>import(`./DGzeX1-v.js`),__vite__mapDeps([7,1,2,3]),import.meta.url),"/src/content/docs/components/chord-shapes.md":()=>t(()=>import(`./D00mNoEy.js`),__vite__mapDeps([8,1,2,3]),import.meta.url),"/src/content/docs/components/chord-view.md":()=>t(()=>import(`./DO9GwMbt.js`),__vite__mapDeps([9,1,2,3]),import.meta.url),"/src/content/docs/components/device-panel.md":()=>t(()=>import(`./lLGdSnQX.js`),__vite__mapDeps([10,1,2,3]),import.meta.url),"/src/content/docs/components/ear-quiz.md":()=>t(()=>import(`./C3hmfCgA.js`),__vite__mapDeps([11,1,2,3]),import.meta.url),"/src/content/docs/components/entry-card.md":()=>t(()=>import(`./BHPjK4YS.js`),__vite__mapDeps([12,1,2,3]),import.meta.url),"/src/content/docs/components/favourites-list.md":()=>t(()=>import(`./r8uNZtZt.js`),__vite__mapDeps([13,1,2,3]),import.meta.url),"/src/content/docs/components/gm-sounds.md":()=>t(()=>import(`./BrjzBQEc.js`),__vite__mapDeps([14,1,2,3]),import.meta.url),"/src/content/docs/components/groovebox.md":()=>t(()=>import(`./SDDiPAR2.js`),__vite__mapDeps([15,1,2,3]),import.meta.url),"/src/content/docs/components/index.md":()=>t(()=>import(`./GRSxHRgS.js`),__vite__mapDeps([16,1,2,3]),import.meta.url),"/src/content/docs/components/input-pick.md":()=>t(()=>import(`./Cv48had0.js`),__vite__mapDeps([17,1,2,3]),import.meta.url),"/src/content/docs/components/jam-band.md":()=>t(()=>import(`./CpQwIHd1.js`),__vite__mapDeps([18,1,2,3]),import.meta.url),"/src/content/docs/components/keep-list.md":()=>t(()=>import(`./BF7sIcWK.js`),__vite__mapDeps([19,1,2,3]),import.meta.url),"/src/content/docs/components/key-map.md":()=>t(()=>import(`./CQu4vP-O.js`),__vite__mapDeps([20,1,2,3]),import.meta.url),"/src/content/docs/components/key-shortcuts.md":()=>t(()=>import(`./xihZhYs_.js`),__vite__mapDeps([21,1,2,3]),import.meta.url),"/src/content/docs/components/lesson-list.md":()=>t(()=>import(`./CgRq04Si.js`),__vite__mapDeps([22,1,2,3]),import.meta.url),"/src/content/docs/components/link-preview.md":()=>t(()=>import(`./2guJpETD.js`),__vite__mapDeps([23,1,2,3]),import.meta.url),"/src/content/docs/components/loop-toggle.md":()=>t(()=>import(`./BGXZSFZe.js`),__vite__mapDeps([24,1,2,3]),import.meta.url),"/src/content/docs/components/note-fall.md":()=>t(()=>import(`./BBJtn-ne.js`),__vite__mapDeps([25,1,2,3]),import.meta.url),"/src/content/docs/components/note-scratch.md":()=>t(()=>import(`./B01jaFJz.js`),__vite__mapDeps([26,1,2,3]),import.meta.url),"/src/content/docs/components/note-trail.md":()=>t(()=>import(`./CDxhYj7Y.js`),__vite__mapDeps([27,1,2,3]),import.meta.url),"/src/content/docs/components/piano-app.md":()=>t(()=>import(`./GEZjUExd.js`),__vite__mapDeps([28,1,2,3]),import.meta.url),"/src/content/docs/components/piano-audio.md":()=>t(()=>import(`./Db315vz6.js`),__vite__mapDeps([29,1,2,3]),import.meta.url),"/src/content/docs/components/piano-layout.md":()=>t(()=>import(`./D1NV4rsu.js`),__vite__mapDeps([30,1,2,3]),import.meta.url),"/src/content/docs/components/piano-midi.md":()=>t(()=>import(`./CdDEZiYE.js`),__vite__mapDeps([31,1,2,3]),import.meta.url),"/src/content/docs/components/piano-vst.md":()=>t(()=>import(`./CBuvPtb-.js`),__vite__mapDeps([32,1,2,3]),import.meta.url),"/src/content/docs/components/progress-view.md":()=>t(()=>import(`./CnUQU9mj.js`),__vite__mapDeps([33,1,2,3]),import.meta.url),"/src/content/docs/components/quest-list.md":()=>t(()=>import(`./Dhg_iIKZ.js`),__vite__mapDeps([34,1,2,3]),import.meta.url),"/src/content/docs/components/quest-practice.md":()=>t(()=>import(`./BgQOzjiC.js`),__vite__mapDeps([35,1,2,3]),import.meta.url),"/src/content/docs/components/recording-list.md":()=>t(()=>import(`./BDKsbc3d.js`),__vite__mapDeps([36,1,2,3]),import.meta.url),"/src/content/docs/components/scale-chords.md":()=>t(()=>import(`./CC3K1GM1.js`),__vite__mapDeps([37,1,2,3]),import.meta.url),"/src/content/docs/components/scale-view.md":()=>t(()=>import(`./BYsaUx1r.js`),__vite__mapDeps([38,1,2,3]),import.meta.url),"/src/content/docs/components/scratch-loop.md":()=>t(()=>import(`./c7KGItnb.js`),__vite__mapDeps([39,1,2,3]),import.meta.url),"/src/content/docs/components/sketch-pad.md":()=>t(()=>import(`./CnQ2cInd.js`),__vite__mapDeps([40,1,2,3]),import.meta.url),"/src/content/docs/components/tone-shift.md":()=>t(()=>import(`./ECqpJxej.js`),__vite__mapDeps([41,1,2,3]),import.meta.url),"/src/content/docs/components/view-pick.md":()=>t(()=>import(`./C8p8lK7U.js`),__vite__mapDeps([42,1,2,3]),import.meta.url),"/src/content/docs/data.md":()=>t(()=>import(`./BqJjTNf6.js`),__vite__mapDeps([43,1,2,3]),import.meta.url),"/src/content/docs/events.md":()=>t(()=>import(`./C2Pc80ae.js`),__vite__mapDeps([44,1,2,3]),import.meta.url),"/src/content/docs/index.md":()=>t(()=>import(`./b9XbV-0O.js`),__vite__mapDeps([45,1,2,3]),import.meta.url),"/src/content/docs/keys.md":()=>t(()=>import(`./DdDWszA6.js`),__vite__mapDeps([46,1,2,3]),import.meta.url),"/src/content/docs/midi.md":()=>t(()=>import(`./BjS6JcYg.js`),__vite__mapDeps([47,1,2,3]),import.meta.url),"/src/content/docs/plugins.md":()=>t(()=>import(`./BC5S4sCx.js`),__vite__mapDeps([48,1,2,3]),import.meta.url),"/src/content/docs/shells.md":()=>t(()=>import(`./CVUL-6oe.js`),__vite__mapDeps([49,1,2,3]),import.meta.url),"/src/content/ex/ear/001-major-or-minor.md":()=>t(()=>import(`./lRYlBTa0.js`),__vite__mapDeps([50,1,2,3]),import.meta.url),"/src/content/ex/ear/002-intervals.md":()=>t(()=>import(`./BkkokFGs.js`),__vite__mapDeps([51,1,2,3]),import.meta.url),"/src/content/ex/index.md":()=>t(()=>import(`./CJaJsVoN.js`),__vite__mapDeps([52,1,2,3]),import.meta.url),"/src/content/ex/intro/001-make-a-sound.md":()=>t(()=>import(`./BepMZACJ.js`),__vite__mapDeps([53,1,2,3]),import.meta.url),"/src/content/ex/intro/002-twos-and-threes.md":()=>t(()=>import(`./BLkA7q4D.js`),__vite__mapDeps([54,1,2,3]),import.meta.url),"/src/content/ex/intro/003-the-white-keys.md":()=>t(()=>import(`./C686a5qG.js`),__vite__mapDeps([55,1,2,3]),import.meta.url),"/src/content/ex/practice/001-triad-c-major.md":()=>t(()=>import(`./BZia5N7o.js`),__vite__mapDeps([56,1,2,3]),import.meta.url),"/src/content/ex/practice/002-the-room.md":()=>t(()=>import(`./BBdh3yvF.js`),__vite__mapDeps([57,1,2,3]),import.meta.url),"/src/content/ex/practice/003-change-a-third.md":()=>t(()=>import(`./Cqyl1fas.js`),__vite__mapDeps([58,1,2,3]),import.meta.url),"/src/content/ex/practice/004-triad-shape.md":()=>t(()=>import(`./hMbGcWpW.js`),__vite__mapDeps([59,1,2,3]),import.meta.url),"/src/content/ex/practice/005-the-pull-home.md":()=>t(()=>import(`./CLkVrD8z.js`),__vite__mapDeps([60,1,2,3]),import.meta.url),"/src/content/ex/practice/006-two-hands.md":()=>t(()=>import(`./CpXIYKvj.js`),__vite__mapDeps([61,1,2,3]),import.meta.url),"/src/content/ex/practice/007-jam-with-the-band.md":()=>t(()=>import(`./Dn7kg_eu.js`),__vite__mapDeps([62,1,2,3]),import.meta.url),"/src/content/ex/practice/008-e-minor.md":()=>t(()=>import(`./DgTtTKbC.js`),__vite__mapDeps([63,1,2,3]),import.meta.url),"/src/content/ex/sevenths/001-seventh-chords.md":()=>t(()=>import(`./BJhtvKB3.js`),__vite__mapDeps([64,1,2,3]),import.meta.url),"/src/content/ex/sevenths/002-two-five-one.md":()=>t(()=>import(`./DYPclVvB.js`),__vite__mapDeps([65,1,2,3]),import.meta.url),"/src/content/ex/sevenths/003-swing-the-two-five-one.md":()=>t(()=>import(`./DAP1up1y.js`),__vite__mapDeps([66,1,2,3]),import.meta.url),"/src/content/ex/songs/001-gypsy-woman-bass.md":()=>t(()=>import(`./D67E7mhN.js`),__vite__mapDeps([67,1,2,3]),import.meta.url),"/src/content/ex/songs/002-gypsy-woman-organ.md":()=>t(()=>import(`./Cibh_Ep-.js`),__vite__mapDeps([68,1,2,3]),import.meta.url),"/src/content/ex/songs/003-gypsy-woman-take-turns.md":()=>t(()=>import(`./DoWjpM9n.js`),__vite__mapDeps([69,1,2,3]),import.meta.url),"/src/content/ex/songs/004-gypsy-woman-the-riff.md":()=>t(()=>import(`./DnnwWFfc.js`),__vite__mapDeps([70,1,2,3]),import.meta.url),"/src/content/ex/studio/001-loop-a-bass-line.md":()=>t(()=>import(`./D_orQ800.js`),__vite__mapDeps([71,1,2,3]),import.meta.url),"/src/content/ex/studio/002-layer-chords.md":()=>t(()=>import(`./BYwlDpqx.js`),__vite__mapDeps([72,1,2,3]),import.meta.url),"/src/content/ex/studio/003-add-drums.md":()=>t(()=>import(`./CYRtgHuK.js`),__vite__mapDeps([73,1,2,3]),import.meta.url),"/src/content/ex/studio/004-keep-it.md":()=>t(()=>import(`./DOf87LR1.js`),__vite__mapDeps([74,1,2,3]),import.meta.url),"/src/content/ex/time/001-tap-along.md":()=>t(()=>import(`./BkgJvhs2.js`),__vite__mapDeps([75,1,2,3]),import.meta.url),"/src/content/ex/time/002-count-to-four.md":()=>t(()=>import(`./BfDJlDux.js`),__vite__mapDeps([76,1,2,3]),import.meta.url),"/src/content/ex/time/003-copy-the-tune.md":()=>t(()=>import(`./BCx5sQH0.js`),__vite__mapDeps([77,1,2,3]),import.meta.url),"/src/content/ex/time/004-move-the-gap.md":()=>t(()=>import(`./C3dR2GMb.js`),__vite__mapDeps([78,1,2,3]),import.meta.url),"/src/content/ex/time/005-backbeat.md":()=>t(()=>import(`./r-7cw_9M.js`),__vite__mapDeps([79,1,2,3]),import.meta.url),"/src/content/ex/time/006-with-the-band.md":()=>t(()=>import(`./jpLPSLAe.js`),__vite__mapDeps([80,1,2,3]),import.meta.url),"/src/content/ex/time/007-place-a-rest.md":()=>t(()=>import(`./DwPfuNJV.js`),__vite__mapDeps([81,1,2,3]),import.meta.url),"/src/content/favourites.md":()=>t(()=>import(`./DGgOxX49.js`),__vite__mapDeps([82,1,2,3]),import.meta.url),"/src/content/index.md":()=>t(()=>import(`./CM7g9qGX.js`),__vite__mapDeps([83,1,2,3]),import.meta.url),"/src/content/info/index.md":()=>t(()=>import(`./qLAR-hVA.js`),__vite__mapDeps([84,1,2,3]),import.meta.url),"/src/content/info/vision.md":()=>t(()=>import(`./g5l0jtQE.js`),__vite__mapDeps([85,1,2,3]),import.meta.url),"/src/content/info/without-a-piano.md":()=>t(()=>import(`./BJ5rRnG_.js`),__vite__mapDeps([86,1,2,3]),import.meta.url),"/src/content/progress.md":()=>t(()=>import(`./Op5dVOHV.js`),__vite__mapDeps([87,1,2,3]),import.meta.url),"/src/content/recordings.md":()=>t(()=>import(`./DgE152xn.js`),__vite__mapDeps([88,1,2,3]),import.meta.url),"/src/content/tools/index.md":()=>t(()=>import(`./bhTj_SAF.js`),__vite__mapDeps([89,1,2,3]),import.meta.url),"/src/content/tools/sketchpad.md":()=>t(()=>import(`./CRziPQTB.js`),__vite__mapDeps([90,1,2,3]),import.meta.url),"/src/content/tools/sounds.md":()=>t(()=>import(`./BU6gGbIA.js`),__vite__mapDeps([91,1,2,3]),import.meta.url)}),K=Object.fromEntries(Object.entries(Object.assign({"/src/content/docs/clips.md":n,"/src/content/docs/colors.md":r,"/src/content/docs/components/ai-chat.md":i,"/src/content/docs/components/band-intro.md":a,"/src/content/docs/components/beat-tap.md":ee,"/src/content/docs/components/chord-shapes.md":te,"/src/content/docs/components/chord-view.md":ne,"/src/content/docs/components/device-panel.md":re,"/src/content/docs/components/ear-quiz.md":ie,"/src/content/docs/components/entry-card.md":ae,"/src/content/docs/components/favourites-list.md":oe,"/src/content/docs/components/gm-sounds.md":se,"/src/content/docs/components/groovebox.md":ce,"/src/content/docs/components/index.md":le,"/src/content/docs/components/input-pick.md":ue,"/src/content/docs/components/jam-band.md":de,"/src/content/docs/components/keep-list.md":fe,"/src/content/docs/components/key-map.md":o,"/src/content/docs/components/key-shortcuts.md":s,"/src/content/docs/components/lesson-list.md":c,"/src/content/docs/components/link-preview.md":l,"/src/content/docs/components/loop-toggle.md":u,"/src/content/docs/components/note-fall.md":d,"/src/content/docs/components/note-scratch.md":f,"/src/content/docs/components/note-trail.md":p,"/src/content/docs/components/piano-app.md":m,"/src/content/docs/components/piano-audio.md":h,"/src/content/docs/components/piano-layout.md":g,"/src/content/docs/components/piano-midi.md":_,"/src/content/docs/components/piano-vst.md":v,"/src/content/docs/components/progress-view.md":y,"/src/content/docs/components/quest-list.md":b,"/src/content/docs/components/quest-practice.md":x,"/src/content/docs/components/recording-list.md":S,"/src/content/docs/components/scale-chords.md":C,"/src/content/docs/components/scale-view.md":w,"/src/content/docs/components/scratch-loop.md":T,"/src/content/docs/components/sketch-pad.md":E,"/src/content/docs/components/tone-shift.md":D,"/src/content/docs/components/view-pick.md":O,"/src/content/docs/data.md":k,"/src/content/docs/events.md":A,"/src/content/docs/index.md":j,"/src/content/docs/keys.md":M,"/src/content/docs/midi.md":N,"/src/content/docs/plugins.md":P,"/src/content/docs/shells.md":F,"/src/content/ex/ear/001-major-or-minor.md":I,"/src/content/ex/ear/002-intervals.md":L,"/src/content/ex/index.md":R,"/src/content/ex/intro/001-make-a-sound.md":z,"/src/content/ex/intro/002-twos-and-threes.md":B,"/src/content/ex/intro/003-the-white-keys.md":V,"/src/content/ex/practice/001-triad-c-major.md":pe,"/src/content/ex/practice/002-the-room.md":me,"/src/content/ex/practice/003-change-a-third.md":he,"/src/content/ex/practice/004-triad-shape.md":ge,"/src/content/ex/practice/005-the-pull-home.md":_e,"/src/content/ex/practice/006-two-hands.md":ve,"/src/content/ex/practice/007-jam-with-the-band.md":ye,"/src/content/ex/practice/008-e-minor.md":be,"/src/content/ex/sevenths/001-seventh-chords.md":xe,"/src/content/ex/sevenths/002-two-five-one.md":Se,"/src/content/ex/sevenths/003-swing-the-two-five-one.md":Ce,"/src/content/ex/songs/001-gypsy-woman-bass.md":we,"/src/content/ex/songs/002-gypsy-woman-organ.md":Te,"/src/content/ex/songs/003-gypsy-woman-take-turns.md":Ee,"/src/content/ex/songs/004-gypsy-woman-the-riff.md":De,"/src/content/ex/studio/001-loop-a-bass-line.md":Oe,"/src/content/ex/studio/002-layer-chords.md":ke,"/src/content/ex/studio/003-add-drums.md":Ae,"/src/content/ex/studio/004-keep-it.md":je,"/src/content/ex/time/001-tap-along.md":Me,"/src/content/ex/time/002-count-to-four.md":Ne,"/src/content/ex/time/003-copy-the-tune.md":Pe,"/src/content/ex/time/004-move-the-gap.md":Fe,"/src/content/ex/time/005-backbeat.md":Ie,"/src/content/ex/time/006-with-the-band.md":Le,"/src/content/ex/time/007-place-a-rest.md":Re,"/src/content/favourites.md":ze,"/src/content/index.md":Be,"/src/content/info/index.md":Ve,"/src/content/info/vision.md":He,"/src/content/info/without-a-piano.md":Ue,"/src/content/progress.md":We,"/src/content/recordings.md":Ge,"/src/content/tools/index.md":Ke,"/src/content/tools/sketchpad.md":qe,"/src/content/tools/sounds.md":Je})).map(([e,t])=>[e,Ye(t).metadata])),q=e=>e.replace(/^\/src\/content\//,``).replace(/\.md$/,``).replace(/(^|\/)index$/,``),J=Object.keys(G).map(e=>({path:q(e),file:e,title:K[e]?.title||q(e).split(`/`).at(-1),description:K[e]?.description||``})),Ze=async e=>{let t=J.find(t=>t.path===e);return t?G[t.file]():null},Y=e=>J.filter(t=>t.path.startsWith(e+`/`)&&t.path!==e).sort((e,t)=>e.path.localeCompare(t.path)),X=U.filter(e=>e.folder).map(e=>e.folder),Z=e=>U.find(t=>t.folder&&e.startsWith(t.folder+`/`)),Q=()=>X.flatMap(Y),Qe=e=>{let t=Q(),n=t.findIndex(t=>t.path===e?.last);if(n<0)return null;let r=t=>!!e.steps?.[t.path]?.done;return r(t[n])?t.slice(n+1).find(e=>!r(e))||null:t[n]},$=(e=``)=>e.replace(/^Practice —\s*/,``).replace(/^./,e=>e.toUpperCase()),$e=J.filter(e=>e.path&&!/^(de|fr)\//.test(e.path)).map(e=>{let t=Z(e.path);return{type:t?`lesson`:`page`,title:$(e.title),sub:t?.title||e.description||``,href:`/`+e.path,text:[e.description,e.path.split(`/`).join(` `)].join(` `)}});export{J as a,$e as c,H as d,U as f,Ze as i,Z as l,W as n,Y as o,Xe as p,Qe as r,Q as s,X as t,$ as u};