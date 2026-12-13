---
title: "Events"
description: "Every event the app sends between its parts: its detail, who sends it and who listens."
---

The parts of ostinato talk with DOM events: attributes in, events out. This is all of them. Each line is the event, its `detail`, where it's sent (on `document`, on `window`, or bubbling up from the element), the files that send it and the files that listen, by their path under `src/lib` (or `src` for routes). `tests/events.js` reads the code and fails when this list and the code disagree: an event sent but not here, here but never sent, a sender or listener missing, or an event nobody hears that isn't an element's own (the last list). `node tools/events.mjs` prints what the code sends and hears.

## Playing

- `noteon` `{ name, octave, midi, velocity, channel, source, demo }` bubbles: from `piano/components/piano-layout`, `piano/components/piano-app-play`; to `piano/components/piano-app`, `piano/components/piano-vst`, `store/found`, `store/recordings`, `ui/beat-tap`, `ui/jam-band`, `ui/keep-list`, `ui/quest-list`, `ui/quest-match`, `ui/scale-chords`, `ui/sketch-pad`, `ui/tone-shift`, `routes/+layout`, `routes/library/scales/+page`.
- `noteoff` (same detail) bubbles: from `piano/components/piano-layout`, `piano/components/piano-app-play`; to `piano/components/piano-app`, `piano/components/piano-vst`, `store/found`, `store/recordings`, `ui/jam-band`, `ui/keep-list`, `ui/quest-list`, `ui/scale-chords`, `ui/sketch-pad`.
- `sustainon` `{ channel, input, data, value }` bubbles: from `piano/components/piano-layout`; to `piano/components/piano-app`, `piano/components/piano-vst`.
- `sustainoff` (same detail) bubbles: from `piano/components/piano-layout`; to `piano/components/piano-app`, `piano/components/piano-vst`.
- `midimessage` `{ data, input, synthetic }` bubbles, the raw bytes before anything else: from `piano/components/piano-layout`; to `piano/components/midi-access`, `piano/components/piano-vst`.

## The dock

- `notes:play` `{ midi, gap, duration, hidden, loop, label, by, follow, velocity }` (by: who asked, handed back in `player:state`; follow: the loop `by` started plays these notes from its next pass, as set, and nothing starts if none runs) or `{ midi, hold }` on document: from `ai/tools`, `ui/chord-view`, `ui/ear-quiz`, `ui/entry-card`, `ui/gm-sounds`, `ui/keep-list`, `ui/key-map`, `ui/loop-toggle`, `ui/note-scratch`, `ui/piano-roll`, `ui/quest-list`, `ui/scale-chords`, `ui/scale-view`, `ui/tone-shift`, `routes/library/intervals/[slug]/+page`, `routes/library/notes/[note]/+page`; to `piano/components/piano-app`, `store/recordings`.
- `notes:show` `{ midi, unfold }` on document: from `ai/tools`, `ui/chord-shapes`, `ui/entry-card`, `ui/jam-band-play`, `ui/keep-list`, `ui/quest-practice`, `ui/scale-chords`, `ui/tone-shift`, `routes/+layout`; to `piano/components/piano-app`, `routes/+layout`.
- `notes:hint` `{ kind, midi, state, label }` on document: from `ui/beat-tap-tune`, `ui/keep-list`, `ui/scale-chords`; to `piano/components/piano-app`.
- `notes:stop` on document, ends a loop: from `piano/components/piano-app`, `routes/+layout`, `ui/loop-toggle`; to `audio/session`, `piano/components/piano-app`, `ui/scratch-loop`.
- `player:state` `{ owner, project, label, playing, looping, by }` on document, when a loop starts, is taken over or stops: the dock's phrase loop (owner `phrase`, project `notes:…`, `by` the element that asked) and home's loop (owner `scratch-loop`, project `take:<id>`): from `audio/player-state`; to `piano/components/piano-app`, `routes/+layout`, `ui/loop-toggle`, `ui/sketch-pad`.
- `notes:keep` `{ midi, keep }` bubbles from the dock's ☆: from `piano/components/piano-app`; to `routes/+layout`.
- `sound:select` `{ id }` or `{ program }` on document: from `ui/gm-sounds`; to `piano/components/piano-audio`.
- `sound:change` `{ id, program, name, family }` bubbles: from `piano/components/piano-audio`; to `piano/components/piano-app` (its sound button names it), `ui/gm-sounds`, `ui/sketch-pad` (the track you edit takes the dock's new sound).
- `sound:lend` `{ label }` on document, while a page lends the dock's sound to something (the Sketchpad's edited track; label its name, empty when given back): from `piano/components/piano-audio`; to `piano/components/piano-app` (the Instrument says whose it is).
- `device:param` `{ device, param, value, source }` on document: from `store/devices`; to `piano/components/piano-audio`, `ui/device-panel`.

## Studio and Sketchpad

- `studio:do` `{ action, … }` on document (`loop`, `layer`, `track`, `play`, `share`, `save-midi`, `save-audio`): from `studio`; to `ui/quest-list`.
- `save:state` `{ id, state, error? }` on document (`saving`, `saved` once the write has committed, `failed`): from `store/recordings`; to `ui/sketch-pad`.
- `clip:add` `{ midi }` or `{ notes }` on document: from `ui/keep-list`; to `ui/sketch-pad`.
- `note:select` `{ index, note }` bubbles: from `ui/note-fall`, `ui/piano-roll`; to `ui/sketch-pad`.
- `notes:change` `{ notes, note }` bubbles: from `ui/piano-roll`; to `ui/sketch-pad`.
- `view:change` `{ view }` bubbles: from `ui/view-pick`; to `ui/note-scratch`.
- `step:toggle` `{ key, step, on, rows }` bubbles: from `ui/step-grid`; to `ui/jam-band`, `ui/sketch-pad-simple`.

## Lessons

- `quest:add` `{ …quest, from }` on document: from `ui/quest-list`; to `ui/keep-list`, `ui/quest-list`.
- `quest:remove` `{ from }` on document: from `ui/quest-list`; to `ui/quest-list`.
- `quest:done` `{ id }` bubbles: from `ui/quest-list`; to `store/found`.
- `quests:complete` bubbles: from `ui/quest-list`; to `ui/quest-list`, `ui/quest-practice`, `routes/[...path]/+page`.
- `jam:end` `{ bars, full, passed }` bubbles: from `ui/beat-tap`, `ui/beat-tap-tune`, `ui/jam-band-play`; to `routes/[...path]/+page`.
- `tune:change` `{ notes, rest }` bubbles from `<beat-tap move>` when you put the rest on another beat: from `ui/beat-tap-tune`; to nobody.
- `tune:kept` `{ concept, id }` bubbles from `<beat-tap keep>` once your version is stored as a project (store/mine.js): from `ui/beat-tap-tune`; to `routes/[...path]/+page`.
- `quiz:end` `{ right, total, passed }` bubbles: from `ui/ear-quiz`; to `routes/[...path]/+page`.
- `root:change` `{ root }` on document, the one root control: from `KeyPicker`, `ui/quest-practice`; to `KeyPicker`, `ui/quest-practice`, `ui/tone-shift`.
- `scale:root` `{ root }` on document or bubbling: from `ui/quest-practice`, `ui/scale-view`; to `ui/quest-practice`, `ui/scale-chords`, `routes/library/scales/[slug]/+page`.
- `site:open` `{ path }` on document, the AI moving you: from `ai/tools`; to `routes/+layout`.

## Settings and what's kept

- `lang:change` `{ lang }` on document: from `store/lang`; to `piano/components/piano-app`, `piano/components/piano-audio`, `piano/components/piano-layout`, `piano/components/piano-midi`, `ui/ai-chat`, `ui/band-intro`, `ui/device-panel`, `ui/keep-list`, `ui/key-shortcuts`, `ui/link-preview`, `ui/loop-toggle`, `ui/note-fall`, `ui/quest-practice`, `ui/scale-chords`, `ui/tone-shift`, `ui/view-pick`, `routes/+layout`.
- `names:change` `{ names }` on document: from `store/lang`, `store/names`; to `piano/components/piano-app`, `ui/keep-list`, `ui/key-map`, `ui/quest-practice`, `ui/scale-chords`, `ui/tone-shift`.
- `notation:change` `{ notation }` on document: from `store/notation`; to `ui/jam-band`, `ui/note-scratch`, `ui/note-view`, `ui/piano-roll`, `routes/+layout`.
- `hints:change` `{ on }` on document: from `store/hints`; to `ui/jam-band`, `ui/more-menu`, `ui/quest-list`.
- `input:change` `{ input }` on document: from `store/input`; to `routes/+layout`, `ui/jam-band`.
- `found:new` `{ kind, id, key }` on document: from `store/found`; to `routes/+layout`.
- `ostinato:found` (the whole store) on window, heard through the store's `subscribe`: from `store/found`; to `store/found`.
- `ostinato:progress` (the whole store) on window, the same: from `store/progress`; to `store/progress`.
- `ostinato:favourites` (the whole store) on window, the same: from `store/favourites`; to `store/favourites`.

## Out to whoever uses the element

Nothing in the app listens to these yet; they are the element's own events, documented on its page, for a page or another app that uses it.

- `card:play` `{ midi, gap }` bubbles: from `ui/entry-card`; to nobody.
- `clip:change` `{ clip, text }` bubbles: from `ui/sketch-pad`; to nobody.
- `midi:change` `{ state, inputs, input, output }` bubbles: from `piano/components/piano-midi`; to nobody.
- `pattern:change` `{ part, pattern }` bubbles: from `ui/jam-band`; to nobody.
- `preview:open` `{ href }` bubbles: from `ui/link-preview`; to nobody.
- `tone:change` `{ midi, index }` bubbles: from `ui/tone-shift`; to nobody.
