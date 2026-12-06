---
title: "Colors"
description: "Light, dark, and colors made for reading and for colour blindness, from the Modus themes."
---

Pick them in the ☰ menu. **Look** is light, dark, or Auto to follow your device. **Colors** changes the palette:

| Colors | For |
| --- | --- |
| Standard | white paper, black ink |
| Warm | a softer, ochre paper; a night-sky blue in the dark |
| Red–green safe | deuteranopia and protanopia: done is blue, wrong is orange |
| Blue–yellow safe | tritanopia: the keys to play light up pink-red, done is cyan |

The colors come from Protesilaos Stavrou's [Modus themes](https://protesilaos.com/emacs/modus-themes), made for Emacs to the highest contrast standard (WCAG AAA, 7:1 for text) and tuned for colour blindness. The piano keeps its own black and white keys in every one.

Colour never carries meaning on its own here: done steps also get a ✓, the current one a ▸, wrong answers say so in words, and screen readers hear all of it.

## For developers

Everything uses the CSS variables in `src/lib/css/variables.css` (`--color-text`, `--color-bg`, `--color-hint`…), set from `html[data-theme]` and `html[data-colors]`. That file is generated from the Modus palettes by `tools/modus.mjs`; don't edit it by hand.
