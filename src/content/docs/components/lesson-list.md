---
title: "<lesson-list>"
description: "The path, by stage: real links from the start, done marks and up next once it reads your progress."
---

[The lessons page](/ex): every stage, its steps as real links already in the markup (`tools/gen-lesson-list.mjs` writes them from the lesson files, so a fresh visitor sees the real list at once, nothing built in the browser), enhanced with ✓ on done steps and "up next" once it reads [your progress](/docs/data).

```html
<lesson-list>
	<section>
		<h2><small>1</small> Find your way <span data-ui data-count>0 of 3</span></h2>
		<p>Make a sound, read the black keys like a map, name every white key.</p>
		<ol>
			<li><a href="/ex/intro/001-make-a-sound">Make a sound</a></li>
		</ol>
	</section>
</lesson-list>
```

A stage still to come has no `<ol>` and carries `data-soon`. Re-run `node tools/gen-lesson-list.mjs` after adding, removing or renaming a lesson step; it writes the same `<lesson-list>` into [Your progress](/progress) too, right above [`<progress-view>`](/docs/components/progress-view).
