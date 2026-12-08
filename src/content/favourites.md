---
title: "Favourites"
description: "Sounds you kept: chords, scales, intervals and voicings, as you played them. Kept on this device."
line: "Sounds you kept, newest first."
---

<script>
	import Favourites from "#lib/Favourites.svelte";
	import { ui } from "#lib/i18n/index.js";
</script>

{ui("fav_intro")}

<Favourites />
