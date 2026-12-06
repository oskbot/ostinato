---
title: "Colors"
description: "Light, dark or auto, and colour that never carries meaning on its own."
---

Pick **Look** in the ☰ menu: light, dark, or Auto to follow your device.

The interface is ink on paper, kept quiet so the music stands out. Text sits at 7:1 contrast or more, the strictest web standard (WCAG AAA), in the spirit of Protesilaos Stavrou's [Modus themes](https://protesilaos.com/emacs/modus-themes).

The piano has its own colours, the same in light and dark: a warm black body, ivory and black keys, and yellow for the keys to play.

Colour never carries meaning on its own here: done steps also get a ✓, the current one a ▸, wrong answers say so in words, and screen readers hear all of it.

## For developers

Everything uses the CSS variables in `src/lib/css/variables.css`: `--color-text`, `--color-bg`, `--color-surface`… for the interface, `--color-piano`, `--color-note-white`, `--color-note-black`, `--color-hint` for the piano. `html[data-theme]` is light or dark; without it the device decides.
