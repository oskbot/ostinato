---
title: "Clips and links"
description: "The clip: notes in time and what plays them. How clips are written in a link, so anyone can write another editor or player for them."
---

A clip is a few bars of notes and what plays them. The [sketchpad](/tools/sketchpad) records, edits and shares one. It is plain data, kept in `src/lib/music/clip.js`, with nothing in it about pianos or pages:

```js
{ bpm: 90, beats: 4, steps: 16, bars: 4, swing: 0.5,
  program: 0, drums: false, sound: null, muted: false,
  notes: [{ midi: 57, step: 0, len: 16, vel: 80 }, …] }
```

| Field | |
| --- | --- |
| `bpm` | tempo, beats per minute (20 to 300) |
| `beats` | beats in a bar: 4 in 4/4, 3 in 3/4 |
| `steps` | steps in a bar, a whole number in each beat: 16 is sixteenths in 4/4, 12 triplet eighths in 4/4 or sixteenths in 3/4 |
| `bars` | how many bars (1 to 8) |
| `swing` | where the off-beat half of each beat lands, as a part of the beat: 0.5 straight, 0.67 a triplet swing (the band's grooves use the same) |
| `program` | the [General MIDI](https://en.wikipedia.org/wiki/General_MIDI) program: 0 piano, 24 nylon guitar, 33 bass |
| `drums` | the channel 10 kit instead: `midi` is then the GM drum key (36 kick, 38 snare) |
| `sound` | one of our own synths by id (`fm-epiano`, `pad`, `bell`), or none. A player without it plays `program` instead; the sketchpad does that today, so a clip recorded on one of them is heard as a piano |
| `notes` | `midi` (60 is middle C), `step` where it starts and `len` how long, both in steps, and `vel`, MIDI velocity 1 to 127 (100, the keys' own, when left out) |

## In a link

The link carries clips in its hash, after `#`. Nothing is kept on a server.

```
#1/<bpm>/<beats>.<steps in a beat>/<bars>[/<header option>…]/<clip>/<clip>…
clip:   p<program> or d (drums)  [/<clip option>…]  /<group>/<group>…
group:  <step>-<len>-<note>.<note>…    notes that start and end together
note:   <midi> or <midi>v<velocity>
```

| Option | Where | |
| --- | --- | --- |
| `s<n>` | header | swing, in hundredths of a beat: `s67`. Left out when straight |
| `b<n>` | clip | its own bars, when not the header's: a one-bar drum loop under four bars of chords is `d/b1` |
| `n<id>` | clip | one of our synths by id: `p4/nfm-epiano` |
| `m` | clip | muted: kept and shown, not heard (a track switched off in the sketchpad): `p33/m` |

Am, F, C and G on the piano, a bar each:

```
#1/90/4.4/4/p0/0-16-57.60.64/16-16-53.57.60/32-16-48.52.55/48-16-55.59.62
```

The same with a one-bar kick and snare, the snare softer, and swing:

```
#1/90/4.4/4/s67/p0/0-16-57.60.64/…/d/b1/0-1-36/4-1-38v70/8-1-36/12-1-38
```

## Rules for readers, so links keep working

- The first field is the version. Another version opens nothing ("this link isn't one this version can open"), never something wrong.
- A word `p<n>` or `d` starts a clip. A player that shows one clip, like the sketchpad, keeps the others and writes them back out untouched.
- Any other word that starts with a letter is an option. One you don't know, skip it and keep it: write it back in the same place (the header's, or its clip's) when you write the link again. That is how later options (a key, a chord name, an effect) can arrive without a new version.
- Only letters, digits, `-`, `.` and `/`: chat apps and share sheets leave them alone. Anything after the last letter or digit (a `.` or `)` a chat app stuck on) is ignored, and a percent-encoded link reads the same.

## How long

A link is at most 2000 characters after the `#`, and 8 bars: enough for a four-chord loop (about 70 characters) or a busy eight-bar melody (about 1000), not a whole song. The sketchpad stops recording at 8 bars, and says so when a clip is too busy to fit; nothing is cut without telling you.
