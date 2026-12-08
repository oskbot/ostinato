# For agents working on ostinato

The README says what the app is and where things are; read it first. This is how to work here.

## Your own checkout

Never edit the main checkout (`/home/osk/piano/sctlib-piano`, branch `jamal-chords`). Make a worktree on a new branch from it, share `node_modules`, and stay in the files your brief names:

```sh
git -C /home/osk/piano/sctlib-piano worktree add /home/osk/piano/ostinato-<topic> -b <topic> jamal-chords
ln -s ../sctlib-piano/node_modules /home/osk/piano/ostinato-<topic>/node_modules
```

## Checking your work (tools/)

- `npx ava` (tests) and `npx vite build` (must pass).
- `node tools/preview.mjs start|restart|stop [port]` serves this checkout's `build/` fresh from disk; pid in `/tmp/ostinato-preview-<port>.pid`. Pick your own port.
- `node tools/sweep.mjs http://localhost:<port> - 320,390` opens every built page at phone widths and reports sideways scrolling, things sticking out and tap targets under 24px. Keep it at "all clean".
- `node tools/check.mjs <url> "<async js body>" [shot.png]` runs JS in headless Chrome and screenshots. `SIZE=390x844`, `MOBILE=1`, `VIEWPORT=1`, `PRE`, `TOUCH`, and `KEYS='["Control+k","q"]'` for real key presses; the header of the file explains each.
- Save screenshots under a path of your own (`/home/osk/piano/shots/<topic>/`): other agents write there too.

## Landing (only when your lead says so)

1. Main checkout clean (`git status`, no `.git/MERGE_HEAD`), then `git merge <topic>` into `jamal-chords`; keep both sides of a conflict.
2. `npx ava`, then push: `git -c credential.helper= -c credential.helper='!gh auth git-credential' push -q oskbot HEAD:main HEAD:sveltekit`
3. Build for Pages: `rm -rf build && BASE_PATH=/ostinato npx vite build >/dev/null 2>&1 && ls build/ex.html`
4. In `/tmp/ghp` (the `gh-pages` branch; check it matches the remote first): `find . -mindepth 1 -maxdepth 1 ! -name .git -exec rm -rf {} +`, `cp -r /home/osk/piano/sctlib-piano/build/. .`, `touch .nojekyll`, `git add -A`, commit as Jamal (`-c user.name=Jamal -c user.email=jamal@radio4000.local`) "Site build of <sha>", push `HEAD:gh-pages` to `https://github.com/oskbot/ostinato.git` with the same credential flags.
5. Wait ~80 s and check the change live on https://oskbot.github.io/ostinato/ (links must stay inside `/ostinato/`).

Nothing goes to `origin` (internet4000) or anywhere else.

## Gotchas

- Octave labels in quests run one higher than standard: MIDI 60 is `C5`.
- Accesskeys (Alt+letter) don't fire over CDP, in any headless Chrome: say so and ask a person to press them.
- Plain letter keys play the piano from anywhere except a text field; shortcuts must use a modifier.
- No python on the box: script edits with node.
- Never `pkill -f <pattern>`: it matches your own shell's command line and kills it. Use the preview's pid file.
- `vite preview` keeps serving the build it started with; use `tools/preview.mjs`.

## House rules

- Components are classless custom elements in plain JS: style by tag, state attributes and `name`, API is attributes in, events out (README, "Code style").
- Markdown pages carry no CSS: no `<style>`, `style=` or `class=` (`tests/content.js` checks).
- Interface words go through `src/lib/i18n` (en, de, fr). Screen readers first; 44px taps; nothing scrolls sideways at 320px.
- Small changes; update the docs when a documented thing changes.
