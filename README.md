# ostinato

Learn to play music by playing it, with a band around you. It starts with the piano.
The why and where we're going: [src/content/info/vision.md](src/content/info/vision.md).
Chat with us in [#ostinato:matrix.org](https://matrix.to/#/#ostinato:matrix.org).

Forked from [sctlib/piano](https://gitlab.com/sctlib/piano); its history is kept, and the `sctlib-upstream` branch follows it.

## Develop

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in ./build
npm test
```

For GitHub Pages under a sub path: `BASE_PATH=/ostinato npm run build`.

## Where things are

- `src/content/**.md`: every page, in markdown plus our elements as plain HTML (`tools/md-plugin.mjs` turns each into a Svelte component at build time, with `marked`). The file path is the url: `src/content/ex/practice/007-jam-with-the-band.md` is `/ex/practice/007-jam-with-the-band`. Frontmatter `title` is the page title. `src/content/ex/index.md` and `progress.md`'s lesson list and step counts are written by `tools/gen-lesson-list.mjs` from the stages in `src/lib/stages.js`; re-run it after a lesson changes. A step you remove or rename goes in that file's `MOVED` (old path to new): its old address redirects and saved progress follows (a test checks every lesson git ever removed).
- `src/lib/piano/`: the instrument web components (`<piano-layout>`, `<piano-app>`, `<piano-vst>`, `<piano-audio>`, MIDI, synths).
- Sounds: `<piano-audio>` is a General MIDI synth made only of Web Audio nodes, no samples. The 128 programs are data, one patch each, in `src/lib/piano/synths/gm-patches.js`; `gm-voice.js` builds a note from a patch; `gm-dsp.js` renders plucked strings and the drum kit (channel 10, keys 35–81) in plain JS; names in `gm-names.js`. `<gm-sounds>` lists them all (page `/tools/sounds`); `sound:select { id | program }` on document switches the dock's sound. Raw MIDI goes to `$audio.midiMessage(bytes)`. `tests/gm-sounds.js` builds every voice; `bench/` measures render time, clicks and loudness in headless Chrome.
- `src/lib/ui/`: learning web components (`<quest-list>`, `<quest-item>`, `<jam-band chords feel="rock|swing" voice-lead drums bass piano notation mute>` (the band as a groovebox: each part shown while it plays), `<ear-quiz kinds rounds>`, `<key-map notes marks from octaves labels view="keys|text|names" play>` (pictures of keys in lessons: write `<key-map notes="C E G" marks="1 3 5">` instead of ASCII art), `<tone-shift notes selected compare base>` (drag a tone on a sounding chord or interval; [controls and events](src/content/docs/components/tone-shift.md)), `<scale-view scale root>`, `<link-preview>` (Wikipedia-style previews of links in running text; pages describe themselves with `og:title`, `description` and `ostinato:notes` meta tags), `<chord-view>`, `<checkbox-count>`, `<step-grid rows step labels>` (a drum machine grid, tap to toggle), `<piano-roll notes step chord view>` (one bar, folded to the pitches that play), `<note-view notes chord clef view="names|chord|staff|midi">` (notes as English names, jazz chord symbols and degrees, a staff drawn in SVG, or MIDI numbers)).
- `src/lib/music/`: music as data. `chords.js` parses, spells and voices chord symbols; `kinds.js` is the eight kinds of chord (major, minor, maj7…) with their recipes and how they relate; `library.js` builds every kind on every root (96 chords, the ones the lessons use with their own words); `notes.js` is the twelve notes and their names; `notation.js` writes notes down (spelling, chord symbols from notes, degrees, staff positions and note values).
- `src/lib/store/progress.js`: your progress, on this device (localStorage key `org.internet4000.ostinato.progress`). A step is done when its quests are, or after a full round with the band.
- Events between components: every one, with its detail, sender and listeners, is on [/docs/events](src/content/docs/events.md) (`tests/events.js` checks it against the code; add a line there when you add an event). The main ones: `noteon`/`noteoff` from the keyboard, `quest:done` and `quests:complete` from `<quest-list>`, `jam:end` and `pattern:change { part, pattern }` from `<jam-band>`, `step:toggle { key, step, on, rows }` from `<step-grid>`, `quiz:end` from `<ear-quiz>`, `notes:hint { kind, midi, state, label }` to the dock (it lights keys as `kind-hint`; `<keep-list>` practises favourites with it), `notes:keep { midi, keep }` from the dock's ☆ (kept in `src/lib/store/favourites.js`), `notes:play { midi, gap, hidden }` from anything that wants the keyboard at the bottom to play something (notes it plays are marked `demo` and do not count; `hidden` sounds them without lighting keys), and `notes:show { midi }` to move the keyboard so those notes are on screen. The computer keyboard plays the dock from anywhere on the page, except while typing in a field.
- Scales are data in `src/lib/music/scales.js`: a scale is only its steps (semitones above the root). Spelling in any key, degrees, the W–H pattern, its modes and relatives, its chords and the scale finder are all worked out from that, so adding a scale is adding one line. Tested in `tests/scales.js`.
- Grooves are data in `src/lib/music/patterns.js`: a drum pattern is one string per sound, keyed by General MIDI percussion key (36 kick, 38 snare, 42 closed hat…), one character per sixteenth (`.` rest, `x` hit, `X` accent, `o` ghost); bass and piano patterns are notes relative to the bar's chord (`[step, tone, length, level]`, tone `1 3 5 7 8`, `next`, `>` a half step into the next root, `chord`). A feel picks a drum, bass and piano pattern and the GM programs they play on. `<jam-band>` plays them on the same GM sound set as the keyboard (`src/lib/band/sounds.js` schedules the GM voices ahead on the audio clock) and lights each step in the animation frame where it's heard. Tested in `tests/patterns.js` and `tests/notation.js`.
- Riffs from songs are clips in `src/lib/music/riffs.js` (one per hand, with the chord names beside them): `<jam-band riff="gypsy-woman" bars="1 3">` plays them over its drums, lights your next notes and draws what you played under the band's part. Tested in `tests/riffs.js`.
- The path is `STAGES` in `src/lib/content.js`: one folder of lessons per stage, and the stages still to come.
- Languages: the interface speaks English, Deutsch and Français. Words live in `src/lib/i18n/{en,de,fr}.json` (same keys in all three, `tests/i18n.js` checks); call `ui(key, vars)` in components and `t(lang, key)` in the layout. You pick one at the foot of the ☰ menu, or the device's language is used (`src/lib/store/lang.js`, localStorage `ostinato:lang`). The language in use is always `<html lang>`: `src/app.html` sets it (and `html[data-names]`, the note names that follow it) before the page draws, so there's no English flash. A change fires `lang:change` on document; the layout redraws `#content` with `{#key lang}`, and elements outside it (the dock, the AI, link previews) listen themselves. There are no per-language urls, so pages are prerendered in English: in German or French, app.html keeps the interface words unpainted (`visibility`, nothing moves) until the layout has hydrated in that language, at most 4 s. What shows at once is the bar, the dock, `lang="en"` text and `translate="no"` symbols; an interface part inside English text carries `data-ui` (hidden), or `data-ui="box"` for a button whose box stays and whose words come later. Lesson and theory text is English for now: lesson pages carry `lang="en"` on their body and library text on its paragraphs, so it's read out in English; a lesson may carry `{ en, de, fr }` text (`pick()`).
- `src/lib/register.js`: defines every element; loaded once on the client.
- `src/routes/`: the SvelteKit shell (menu, page loader). Kept thin. The library: `/library/chords/<kind>` (`major-seventh`, lowercase words) and `/library/chords/<chord>` (`Dbmaj7`, `Fsharpm7`, starting with a capital) share one route; `/library/notes/<note>`, `/library/scales/<id>?key=`, `/library/intervals/<id>`.
- `static/`: files served as they are.
- The installable app: `static/manifest.webmanifest` and `static/icons/` (made from `favicon.svg` by `node tools/icons.mjs`). `src/service-worker.js` keeps each build, whole, in a cache named by its version (the commit, as in `version.txt`): pages come from the network first and fall back to it, so the app opens offline after one visit and a new deploy shows on the next open. `static/pwa.js` keeps the screen on while something plays, fits the shell above the phone's keyboard (`html[data-keyboard]`, `--vv-h`; the dock folds away) and reloads an app left open in the background when a new version is live.

## When a concept is done

A note, interval, chord, chord kind, scale, rhythm or new concept is done when all eight are true:
1. It has a page of its own, with its own address.
2. You can hear it on that page.
3. You can play it yourself; the app listens and answers.
4. You can move it to any of the twelve notes using the same root control everywhere.
5. The page links to what it is made of and what it is part of: an interval in a chord, a chord in a scale.
6. A lesson step introduces it. Its page starts there and lets you go deeper a little at a time.
7. You can play it again, then play it moved: again, loop, next key, every root. No counters or scores; you stop when you want.
8. It is tangible: tap a root, widen an interval or move one chord tone. You hear and see it change at once, with nothing to read or submit first.

The same goes for the studio: a device, effect or tool is done only when a lesson step teaches it by having you use it, sound first (`tests/content.js` checks that every registered device is named by a lesson, and that every studio feature, a loop, a layer, a track, playing it all back and sharing or saving, is done by a lesson step, each with a short list of known debts).

## Writing a page

Plain markdown, with the components dropped in as HTML. No CSS in pages: no `<style>`, `style=` or `class=` (`tests/content.js` checks). Pages look right because the app shell, the page shell and the components style themselves; if a page needs a look, it belongs in a component or the shell. The keyboard at the bottom is the instrument, so a lesson needs no keyboard of its own: the dock opens on pages that play (quests, the band, quizzes) and folds on pages you read.

```html
<quest-list></quest-list>
<quest-item type="chord" notes="A C E">Play A minor</quest-item>
<jam-band chords='["Am","F","C","G"]' bpm="70"></jam-band>
```

Quest types: `pressNote` (`note="C4"`), `pressNoteName` (`name="C"`), `sequence` and `chord` (`notes="A C E"`, any octave, or with one like `C4`; chords take `window-ms`), `pressAnyNote`, `text`, and `studio` (`do="loop"`, or `layer`, `track` (with `drums` for a kit), `play` (`tracks="3"`: at least that many), `share`, `save-midi`, `save-audio`; several means any of them): done when it happens in the studio, the tools saying so with `studio:do` (`src/lib/studio.js`), never by reading. On a workspace page (the studio lessons) the card is one line over the tool: `<div data-slot="card">` with a sound to hear and `<quest-list compact>`, the tool `data-slot="tool"` under it. Any quest can wait on a knob: `param="reverb.amount" min="100"` (or `max`) counts its notes only while the device's parameter is turned that far; put the `<device-panel>` it names on the page. Gotcha: the octave labels here run one higher than standard (MIDI 60 is `C5`).

## Writing a lesson

A lesson step is for ages 6 to 100, on a phone. Someone taps, hears something, and only then reads what it was. `tests/lessons.js` checks what a test can; the rest is read against this list.

- **One thing per step.** If the step is about pressing a key, the page is the key press.
- **One line, then the task.** At most one short line before the quest or the band. The quest says what ("Find a D"), its `tip` says how ("Between the two black keys"), and the page never says either again.
- **Sound before symbol.** Play it, then name it. A name that is only true after playing ("That was a C major scale") goes in `<quest-list after="…">`, which shows when the step is done. The why goes in a `<details>` at the end.
- **An instruction is a quest.** "Then play them one at a time" is a quest step, not a sentence. Never send someone to a menu or a setting.
- **One piano.** The keyboard at the bottom is the picture. A step that plays draws at most one more (`<chord-shapes>`, or a `<key-map>` to hear something first), and none that only repeats what the quest lights. `<key-map view="names">` plays without drawing keys.
- **Yellow means press.** Never "look at this".
- **Say what it sounds like, not who played it.** "No light, no dark, just raw" works for everyone; "grunge" and "Bill Evans" work for some. No "everyone knows", no "you already", no secrets or tricks.
- **No reassurance nobody asked for** ("you don't need to memorise…"), no praise that hasn't looked at what was played, nothing shown that says nothing (a count of one, a menu with no entries).
- **Short.** A step's own words (outside quests, tips and `<details>`) stay under 70.

To judge a step, read it aloud to a child and to a grandparent. A line either of them would skip goes.

## Code style: web components

The components are the product; the site is one place that uses them. We'll publish them on npm so anyone can use them in any page, with or without a framework.

- Every reusable piece is a custom element, written in plain JS (or Svelte compiled with `customElement`, no shadow DOM), with no dependency on SvelteKit.
- The API is HTML: attributes in, DOM events out (`noteon`, `quest:add`), properties for what can't be a string.
- Classless. Style elements by their tag and their state attributes: `jam-band[playing]`, `jam-beat[on]`, `piano-note[jam-hint="now"]`. Inner parts are named elements (`<jam-chord now>`) or native ones with `name` (`<button name="play">`), not classes.
- State that matters to styling is reflected as an attribute.
- Elements work in any order on the page and survive being removed and added again (client-side navigation does both).

### The dock: `<piano-app>`

One instrument for the whole site, mounted once in the layout. Keys about 48px wide fill the screen width (8 white keys on an upright phone, 18 on its side); on a short landscape screen its buttons move to a rail beside the keys.

- Attributes: `root-octave` (where ‹ › and the computer keys sit, default 4), `octaves` (show exactly this many), `folded`, `settings`. Reflects `from` and `keys`.
- Events: `noteon` / `noteoff` bubble up from the keys, MIDI keyboards and computer keys alike.
- Listens on document: `notes:play` `{ midi, gap, duration, hidden }`, `notes:show` `{ midi }`, and computer keys unless you're typing.
- Sound goes through `piano-audio`'s `midiMessage(bytes)` (16 channels, velocity, sustain, bend). Web MIDI works on Android and desktop; on iPhone and iPad the settings say it isn't there.
- The layout opens it on pages that play (the first lesson too, while it asks what you play on) and folds it on pages you read; folding it yourself sticks until you change page.
- It frames what to play now: a quest's lit keys (one key near middle C for a name; for a sequence only what's left), or the band's chord, with the bass when both fit. ‹ › move away from them until something new lights. `tests/fit.js` checks every lesson quest's next key fits 7 white keys (a phone at 320px).

## Sources

- [Open Music Theory](https://viva.pressbooks.pub/openmusictheory/) (Gotham, Gullings, Hamm, Hughes, Jarvis, Lavengood, Peterson; VIVA Pressbooks): a free, open music theory textbook, from fundamentals through jazz and pop harmony. Downloads: [PDF](https://viva.pressbooks.pub/openmusictheory/open/download?type=pdf), [WordPress XML](https://viva.pressbooks.pub/openmusictheory/open/download?type=wxr). Use it as inspiration and to check the library and the path; for now the app does not link to it. The book is CC BY-SA, with exceptions: "Composing with Twelve Tones" is all rights reserved, "Fragile, Absent, and Emergent Tonics" is CC BY-NC-SA, and many images and audio carry their own licenses. Our content is CC BY-NC-SA, and BY-SA text cannot be relicensed with NC, so we take facts and ideas and write our own words; no copied text, media or links. A local copy is in /home/osk/piano/sources on r4box.

## Licenses

Code: GPLv3. Content: CC BY-NC-SA 4.0.

## FAQ

Pressing many keys on the computer keyboard drops notes? Some keyboards limit [key rollover](https://en.wikipedia.org/wiki/Key_rollover).
