import{H as e,W as t,_t as n}from"./B7kVIEQk.js";import"./DoL8qiRb.js";var r={title:`<lesson-list>`,description:`The path, by stage: real links from the start, done marks and up next once it reads your progress.`},i=t(`<p><a href="../../ex">The lessons page</a>: every stage, its steps as real links already in the markup (<code>tools/gen-lesson-list.mjs</code> writes them from the lesson files, so a fresh visitor sees the real list at once, nothing built in the browser), enhanced with ✓ on done steps and &quot;up next&quot; once it reads <a href="../../docs/data">your progress</a>.</p> <pre><code class="language-html">&lt;lesson-list&gt;
	&lt;section&gt;
		&lt;h2&gt;&lt;small&gt;1&lt;/small&gt; Find your way &lt;span data-ui data-count&gt;0 of 3&lt;/span&gt;&lt;/h2&gt;
		&lt;p&gt;Make a sound, read the black keys like a map, name every white key.&lt;/p&gt;
		&lt;ol&gt;
			&lt;li&gt;&lt;a href="../../ex/intro/001-make-a-sound"&gt;Make a sound&lt;/a&gt;&lt;/li&gt;
		&lt;/ol&gt;
	&lt;/section&gt;
&lt;/lesson-list&gt;</code></pre> <p>A stage still to come has no <code>&lt;ol&gt;</code> and carries <code>data-soon</code>. Re-run <code>node tools/gen-lesson-list.mjs</code> after adding, removing or renaming a lesson step; it writes the same <code>&lt;lesson-list&gt;</code> into <a href="../../progress">Your progress</a> too, right above <a href="../../docs/components/progress-view"><code>&lt;progress-view&gt;</code></a>.</p>`,1);function a(t){var r=i();n(4),e(t,r)}export{a as default,r as metadata};