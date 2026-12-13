# For agents working on ostinato

Read the README first (what the app is, where things are, code style). This is how to work here.

For any learning concept, check [When a concept is done](README.md#when-a-concept-is-done).

## Your own checkout

Never edit the main checkout (`/home/osk/piano/sctlib-piano`, branch `jamal-chords`). Make your own with `node /home/osk/piano/sctlib-piano/tools/worktree.mjs <topic>` (it makes `/home/osk/piano/ostinato-<topic>` on branch `<topic>`, `node_modules` linked) and stay in the files your brief names.

## Checking your work

- Before you report: `node /home/osk/piano/sctlib-piano/tools/done.mjs <topic>`, one block, about 15 s: ava, build, and the pages you changed at 320/390 (overflow, taps, header-to-content px, layout shift, a 390 shot each in shots/<topic>/); it walks your changed lessons too when you touched lessons, the keys, dock, quests, bands or playing (about a minute more). After landing, `done.mjs <topic> live` puts the live numbers beside the preview's. Paste its block in your report.
- The full sweep and full walk run nightly on jamal-chords (`tools/nightly.mjs`); run them yourself only when something breaks or the change is big.
- `node /home/osk/piano/sctlib-piano/tools/preview.mjs` serves the `build/` of the checkout you're in, fresh from disk, on your branch's own port, and prints its `127.0.0.1` URL; add `stop` when you're done. It works from any branch (on an older one `npm run preview` is still a stale `vite preview`). Never write your own restart.
- `node tools/check.mjs <url> "<js body>" [shot.png]` (or a `.js` file as the body): run JS in headless Chrome, screenshot. Size, mobile, taps and real key presses are in the file's header.
- `node tools/sweep.mjs <url> changed 320,390` while working: sideways scroll, overflow, small taps on the pages you touched. `-` instead of `changed` sweeps every page (about a minute).
- `node tools/walk.mjs <your preview url> 320,390 changed [shots-dir]` walks the /ex stages your branch touched by touch alone (lit keys, sliders, bands, quizzes); a step name instead of `changed` walks the steps matching it, `""` every step (about 2 minutes on a preview). Run it after touching lessons, the dock, quests or bands. Sizes take `WxH` (`320x568`); env `FINGERS=1` (one finger only), `DAY=+1` (stored doneAt moved back a day), `LAG=150` (taps late), `NET=slow3g`.
- Screenshots go in `/home/osk/piano/shots/<topic>/`.

## Landing (only when your lead says so)

`node tools/deploy.mjs <topic>`: it waits its turn, merges your branch into `jamal-chords`, tests, builds, pushes, deploys and waits until the site serves it. If the merge conflicts it stops: merge `jamal-chords` into your branch, fix (a conflict in `src/lib/i18n/*.json`: `node tools/i18n-sort.mjs` keeps both sides), run it again. Then check your change on https://oskbot.github.io/ostinato/.

Your lead's go (Jamal's) is Oskar's approval to land with deploy.mjs to oskbot; origin and sctlib stay push-disabled.

## Gotchas

- Edit files with the edit tool, not sed or scripts. There's no python here.
- A file over 40KB: edit it with exact replacements only, never read-and-rewrite (the read tool truncates past 50KB, and a rewrite from a truncated read silently cuts the file; `tests/parse.js` catches that, but don't rely on it).
- `tools/flow.mjs` (with `FLOW=1 node tools/check.mjs`): tap/playNotes/captureSchedule/compare/readRecording for a check.mjs body that plays real notes and checks when they actually sounded.
- Anything that records or plays: test with flow.mjs tap, not synthetic events.
- Run tools from the main checkout; a fix to a tool goes in its own small branch and lands right away.
- `node tools/flow-suite.mjs https://oskbot.github.io/ostinato <your preview url>`: playing, the loop, a layer, the Sketchpad and the band, live against yours, note onsets compared; for a change that must not change how anything plays.
- Octave labels in quests run one higher than standard: MIDI 60 is `C5`.
- Plain letter keys play the piano everywhere but text fields, so shortcuts need a modifier. Accesskeys don't fire over CDP: say so and ask a person to press them.
- A long-running command: `setsid nohup … &` with a pid file; never kill by pattern (`pkill -f` matches your own shell).

## House rules

- Lesson and interface words follow [Writing a lesson](README.md#writing-a-lesson): read it before you touch `src/content/ex` or a tip, and read your step against it before you report.

- Components are classless custom elements in plain JS, styled by tag, `name` and state attributes: attributes in, events out.
- Interface words go through `src/lib/i18n` (en, de, fr). Screen readers first, 44px taps, nothing scrolls sideways at 320px.
- Small changes; update the docs when a documented thing changes.
