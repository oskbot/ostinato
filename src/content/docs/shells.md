---
title: "Page shells"
description: "The frame every page shares, and the four layouts a page can be: entry, index, prose, workspace."
---

Every page sits in one frame: the bar at the top (where you are, the menu with search in it), the content band, and the dock with the keys. The content band fills everything between the bar and the dock, at every size. It is a size container named `band`, so a page can ask how much room it has with the keys open or folded (`@container band (…)`).

Every page is one of four shells, from `src/lib/Shell.svelte`, laid out in `src/lib/css/shells.css`. Places are attributes: `data-shell` on the page's `<article>`, `data-slot` on its parts. Pages of one shell put each slot at the same place, so moving between them moves only what's in the slots.

- **entry**: one thing to learn, a lesson step, a note, an interval, a chord, a chord kind, a scale. Slots: the head (label, name, one line), the stage, a `<quest-list>` as the side card, the Next row (`next`), the `rail`.
- **index**: lists to open, the lessons, the library's lists, search, favourites, progress. Its plain lists become as many columns as fit.
- **prose**: text to read, docs and about, with "on this page" (`rail`) made from its headings at build time.
- **workspace**: a tool that takes the whole band, marked `data-slot="tool"`.

## Entry

The head is always the same three lines: a small label ("Step 2 of 3", "Chord"), the name, one line. The stage, the thing to see and hear, starts right under it. On a wide screen the card goes to a side column level with the label, the Next row under it; on a very wide one a rail at the far left lists where this sits among its kind (the steps of the stage, the twelve chords of a kind, all scales), in the margin, so the page itself never moves for it. On a phone the card comes right under the name and holds to the top as you scroll, and the Next row holds above the keys; in a short band both sit in the page.

## Workspace

Home is a workspace too: the scratch fills the band, with the piano already open for a first touch and a link to the lesson road.

A tool page wraps itself in `<Shell shell="workspace" title="…">`; as markdown it says `shell: workspace` in its frontmatter (then the bar shows its title as the last place in "you are in"). Its head takes no room: the name is in the bar, the `<h1>` stays for screen readers and the outline. Its tool is one element marked `data-slot="tool"`: it gets the band's whole width and all its height, sizes itself to that box and scrolls inside itself if it must. No second `<h1>`, no viewport units.

The music gets the screen: a tool's controls are one row of 44px icon buttons at most (the [sketchpad](/docs/components/sketch-pad)'s is 44px under the bar), never stretched on a wide screen; a status line floats over the tool instead of taking a row; and the tempo is the bar's, never a second one.

## Sizes

All in rem off the root size: the text column is 38rem, the side 22rem, the rail 14rem. Together they fit the band of a 1280 screen, so a page looks the same from there up, and a bigger root size (stage mode) enlarges a page whole.
