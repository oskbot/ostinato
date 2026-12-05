---
title: "Introduction to the (piano) keyboard layout"
---

A [piano](https://en.wikipedia.org/wiki/Piano), is a [musical keyboard](https://en.wikipedia.org/wiki/Musical_keyboard) that generates sounds when its keys are
pressed (the ones on this page do not).

### The piano layout

Here is the visual layout of the keys of a piano keyboard.

<piano-layout id="show-notes" show-notes="true" ></piano-layout>
<quest-list></quest-list>
<quest-item type="pressAnyNote" quest-id="play-one-note">Play one note of the global piano keys</quest-item>

<style>
blockquote {
    margin-bottom: 10px;
    padding: 10px;
    background-color: #FFF8DC;
    border-left: 2px solid #ffeb8e;
    border-left-color: rgb(255, 228, 102);
    display: block;
    margin-block-start: 1em;
    margin-block-end: 1em;
    margin-inline-start: 40px;
    margin-inline-end: 40px;
}
</style>

<svelte:head>
<style>
piano-layout#show-notes piano-note-info {
	opacity: 0;
}
piano-layout#show-notes piano-note:hover piano-note-info {
	opacity: 1;
}
</style>
</svelte:head>

> A piano layout of 12 keys (12 notes making 12 sounds), some on which
> are of the color black and of the color white.

### The piano layout is a pattern that repeats itself

We can repeat the pattern of the piano layout, for example 2 times.

<piano-layout octaves="2" show-octaves="true"></piano-layout>

> This layout, has twice the number of keys, 24. The same "pattern of keys" repeats twice.

## checkboxes

- [ ] do you see the pattern of black and white keys/notes, repeating itself?
- [ ] do you see the groups of 2 black notes, and the group of 3 black notes?
- [ ]
