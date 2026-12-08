import{J as e,K as t,L as n,y as r,z as i}from"./h2fl8v99.js";import"./CGYDI3FE.js";var a={title:`<piano-layout>`},o=i(`<p>The piano-layout generates the visual layout of a piano.</p> <h3 id="default">default</h3> <p>When inserted in a page&#39;s HTML, by default, it shows one octave of the piano, from <code>C</code> to <code>C</code>.</p> <pre><code class="language-html">&lt;piano-layout&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout> <h3 id="show-octaves"><code>show-octaves</code></h3> <p>Will show the index number of the octaves displayed.</p> <pre><code class="language-html">&lt;piano-layout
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
	&gt;&lt;/piano-layout&gt;</code></pre> <piano-layout></piano-layout>`,1);function s(i){var a=o(),s=e(t(a),8),c=e(s,8);r(c,`show-octaves`,`true`),r(c,`octaves`,`2`);var l=e(c,10);r(l,`show-notes`,`true`),r(l,`octaves`,`2`);var u=e(l,10);r(u,`show-octaves`,`true`),r(u,`show-notes`,`true`),r(u,`octaves`,`2`),r(u,`convention`,`latin`);var d=e(u,20);r(d,`show-octaves`,`true`),r(d,`show-notes`,`true`),r(d,`octaves`,`2`),r(d,`modal-shift`,`3`),r(d,`input-mouse`,`true`),n(i,a)}export{s as default,a as metadata};