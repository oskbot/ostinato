import{H as e,Q as t,W as n,et as r,w as i}from"./DbV0yl__.js";import"./BQ3v0usz.js";var a={title:`<piano-layout>`},o=n(`<p>The piano-layout generates the visual layout of a piano.</p> <h3 id="default">default</h3> <p>When inserted in a page&#39;s HTML, by default, it shows one octave of the piano, from <code>C</code> to <code>C</code>.</p> <pre><code class="language-html">&lt;piano-layout&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout> <h3 id="show-octaves"><code>show-octaves</code></h3> <p>Will show the index number of the octaves displayed.</p> <pre><code class="language-html">&lt;piano-layout
	show-octaves="true"
	octaves="2"
	&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout> <ul><li>Also accessible via the shortcur <code>ArrowUp</code> and <code>ArrowDown</code></li></ul> <h3 id="show-notes"><code>show-notes</code></h3> <p>Will show the &quot;name&quot; of the note.</p> <pre><code class="language-html">&lt;piano-layout
	show-notes="true"
	octaves="2"
	&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout> <h3 id="naming-convention"><code>naming convention</code></h3> <p>By default <code>english</code>, the <code>naming-convention</code> can also be <code>latin</code></p> <p>Here in latin.</p> <pre><code class="language-html">&lt;piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	convention="latin"
	&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout> <h3 id="root-octave">root-octave</h3> <p>A number to increase or decrease the root octave, base root note of the piano-layout.</p> <p>Also accessible via the keyboard shortcut <code>ArrowDown</code> and <code>ArrowUp</code>.</p> <h3 id="modal-shift">modal-shift</h3> <p>A number, to increase or decrease the root note as played when
touching the original note with any user input. The number is a &quot;semitone value&quot;.</p> <p>So as the root note of the layout is always <code>C</code>, a <code>modal-shift</code> of <code>1</code> will
make the <code>C#</code> note being played when the <code>C</code> note is pressed (mouse, touch, keyboard).</p> <p>Also accessible via the keyboard shortcut <code>Shift + ArrowLeft</code> and <code>Shift + ArrowRight</code>.</p> <p>It for example allows to play all the note from a major scale, while only playing the white notes.</p> <pre><code class="language-html">&lt;piano-layout
	show-octaves="true"
	show-notes="true"
	octaves="2"
	modal-shift="1"
	input-mouse="true"
	&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout>`,1);function s(n){var a=o(),s=r(t(a),8),c=r(s,8);i(c,`show-octaves`,`true`),i(c,`octaves`,`2`);var l=r(c,10);i(l,`show-notes`,`true`),i(l,`octaves`,`2`);var u=r(l,10);i(u,`show-octaves`,`true`),i(u,`show-notes`,`true`),i(u,`octaves`,`2`),i(u,`convention`,`latin`);var d=r(u,20);i(d,`show-octaves`,`true`),i(d,`show-notes`,`true`),i(d,`octaves`,`2`),i(d,`modal-shift`,`3`),i(d,`input-mouse`,`true`),e(n,a)}export{s as default,a as metadata};