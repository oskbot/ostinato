---
title: "Your data"
description: "Everything ostinato remembers stays in your browser. No account, no server."
---

There is no account and no server keeping anything about you. What the app remembers, it keeps in your browser's storage (localStorage, and IndexedDB for recordings), on this device only. Each is one JSON document with its type (`$type`, an AT Protocol name under `org.internet4000.ostinato`) and a version (`v: 1`):

| What | Stored as | `$type` |
| --- | --- | --- |
| lessons done, where you are | `ostinato:progress` | `…progress` |
| chords, intervals and scales you found, and when (the timeline on [Your progress](/progress)) | `ostinato:found` | `…found` |
| your [favourites](/favourites): notes you kept as you played them (a one-bar clip), and library entries (which one) | `ostinato:favourites` | `…favourite` |
| your settings: language and note names from the ☰ menu (`auto`: your device's), lighting the keys in exercises, how fast a loop goes (0.5 to 2), the sound you picked | `ostinato:settings` | `…settings` |
| this device only, never to be copied elsewhere: what you play on (screen, MIDI or computer keys), the MIDI keyboard and output you picked, silent keys | `ostinato:device` | `…device` |
| device effect parameters (only values you changed from their default, such as Reverb) | `ostinato:devices` | `…devices` |
| your AI, this device only: OpenRouter key, model, read aloud (the key is sent only to OpenRouter) | `ostinato:ai` | `…ai` |
| what you play, as you played it, and the app's sounds on the keys marked as the app's (never a quiz's hidden answer): each opening of the app is one scratch on [Projects and scratches](/recordings) (a name makes it a project), with the sketches cut from it. In IndexedDB (database `ostinato`, store `recordings`), not localStorage: an hour of playing is about 400 KB. Kept until you delete it: delete moves one to the trash, emptied after 30 days | `recordings` (IndexedDB) | `…recording` |
| your last [sketch](/tools/sketchpad), as its link text (a link you send carries its own notes) | `ostinato:sketch` | (link text, starting `1/`) |

Before these documents (December 2026) the app kept the same things in other keys. The first visit after the update copies them over once and leaves them where they were: `org.internet4000.ostinato.progress`, `org.internet4000.ostinato.collection`, `org.internet4000.ostinato.favourites`, `org.internet4000.ostinato.sound`, `org.internet4000.ostinato.midi`, `ostinato:lang`, `ostinato:names`, `ostinato:hints`, `ostinato:speed`, `ostinato:instrument`, `ostinato:quiet`.

[Start over](/progress) clears only the first two rows (lessons done and what you found); scratches, projects, favourites and settings stay. Clearing the site's data in the browser forgets all of it.

## On another device

Later, signing in with an AT Protocol account (like Bluesky) will be able to keep this in your own space, under `org.internet4000.ostinato`, if you want it to. Nobody needs an account to use the app.
