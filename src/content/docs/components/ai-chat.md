---
title: "<ai-chat>"
description: "Talk with an AI you bring. It plays and lights keys, reads the page and opens lessons."
---

```html
<ai-chat></ai-chat>
```

In the ☰ menu: **Ask the AI**. It opens at the top, so the piano stays in reach below.

Bring your own [OpenRouter](https://openrouter.ai/keys) key; the free models work. The key is kept on this device only and goes straight from your browser to OpenRouter. ostinato has no server and never sees it. "Forget my key" in AI settings removes it.

The AI can use the site's tools: play notes or a chord, light keys for you to find, read the page you're on, list the lessons and open one. Ask "show me an A minor chord" and it plays it on the piano.

Answers can be read aloud with your browser's own voice (AI settings, "Read answers aloud"). That needs no key and stays on the device.

Free models have limits: if one is busy, wait a minute or pick another in AI settings.

Reflects `ready` once there's a key and `busy` while it thinks. Settings are kept as `ostinato:ai` ([your data](/docs/data)). The tools live in `src/lib/ai/tools.js`, one set for every AI that will use them.
