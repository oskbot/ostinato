---
title: "A MIDI keyboard"
description: "Play ostinato from a real keyboard over USB or Bluetooth, and what to check when nothing happens."
---

Any MIDI keyboard can play the keys at the bottom of the screen: velocity, sustain pedal and all. Lessons hear it the same as a tap.

## Connect

1. Plug the keyboard in (USB, or pair it over Bluetooth MIDI).
2. Open the piano settings, the ⚙︎ on the dock, and press **Use a MIDI keyboard**.
3. Allow MIDI when the browser asks. From then on the site connects by itself.

The line under the button says what happened. With more than one keyboard, pick which one plays, or let them all.

Hearing every note twice, from the keyboard and from the laptop? Tick **Silent keys** in the piano settings. What you play stays quiet here; lessons, demos and the band still sound.

## Which browsers

| Browser | MIDI |
| --- | --- |
| Chrome, Edge, Opera, Brave on a computer or Android | yes |
| Firefox on a computer | yes, after installing a small site permission add-on it offers |
| Safari, and any browser on iPhone or iPad | no: Apple doesn't let the web use MIDI yet |

Without MIDI, the keys on screen and your [computer keys](/docs/keys) play as always.

## When nothing happens

**On Linux, is your browser a Snap?** Ubuntu installs Chromium and Firefox as Snaps, which are kept away from MIDI until you let them in. Check with `snap list | grep -E "chromium|firefox"`. If yours is there:

```sh
sudo snap connect chromium:alsa
```

(or `firefox:alsa`), then quit the browser completely (`pkill -f chromium`) and open it again.

**On Linux, also try this.** Many systems don't load the kernel's MIDI part until something asks for it, and browsers don't ask. In a terminal:

```sh
sudo modprobe snd-seq
aconnect -i
```

If your keyboard is in the list `aconnect -i` prints, the computer sees it. Now quit the browser completely (every window) and open it again: it looks for MIDI only once, when it starts. To load it at every start: `echo snd-seq | sudo tee /etc/modules-load.d/midi.conf`.

**"Waiting for the browser to allow MIDI…" and no question.** Firefox shows its question as a small icon at the left of the address bar, easy to miss. Click it and allow. Check that `dom.webmidi.enabled` is `true` in `about:config`; some Linux builds turn it off. Firefox may refuse MIDI altogether on shared addresses like `github.io`; Chrome or Edge work there.

**"MIDI was not allowed."** You, or the browser, said no once and it remembers. Open the site settings (the icon left of the address) and allow MIDI, then press the button again.

**"MIDI is on, but the browser sees no keyboard."** The browser can't see the device:

- On Linux, browsers installed as a Flatpak or a Snap are kept away from MIDI devices. Install the browser from your distribution's packages or the maker's .deb or .rpm, or give the Flatpak access to devices (`flatpak override --user --device=all com.google.Chrome`).
- Check that the computer sees it at all: `aconnect -l` on Linux, Audio MIDI Setup on a Mac. If it isn't there, try another cable or port; some cables only charge.
- Another program holding the keyboard (a DAW, a synth) can keep it from the browser on some systems. Close it and reload.

**"The browser couldn't reach the computer's MIDI system"**, or Chrome's `InvalidStateError: Platform dependent initialization failed`. On Linux, browsers talk to MIDI through the ALSA sequencer, the file `/dev/snd/seq`. If `ls -l /dev/snd/seq` says it isn't there, its kernel module isn't loaded: `sudo modprobe snd-seq` loads it now, and `echo snd-seq | sudo tee /etc/modules-load.d/midi.conf` at every start. Then quit the browser completely and open it again. Firefox needs it too, and without it may never ask at all. A Flatpak or Snap browser can't see it even when it's there.

**"The browser couldn't open MIDI (…)."** The words in brackets come from the browser. Share them in the [Matrix room](https://matrix.to/#/#ostinato:matrix.org) and we'll look.

**It's connected but keys play nothing.** Check the keyboard is picked in the settings (not **None**), and that the keyboard's own local volume or MIDI out isn't off.

## The other way: ostinato as a keyboard

The settings also have an **Output**. Pick a MIDI device or another app there, and everything you play on the screen goes out to it too: ostinato becomes a MIDI keyboard for a synth, a DAW or another web page. On Linux and Windows, a virtual MIDI port (ALSA's `snd-virmidi`, or loopMIDI) connects two programs on the same computer.

## For developers

One Web MIDI connection serves the whole page, so the permission is asked once. See [`<piano-midi>`](/docs/components/piano-midi) for the settings element and its events.
