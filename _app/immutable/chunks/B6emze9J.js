import{N as e,R as t,V as n,_ as r,at as i,it as a,j as o,z as s}from"./VEiij0Fk.js";import"./zbWw6ERM.js";var c={title:`Distances between notes`},l=e(`<p>An <strong><strong>interval</strong></strong> is the distance between two notes, counted in keys,
black and white. Chords are just intervals stacked up, so this is how
you start hearing what's inside them.</p><p>Three to start with. Count every key, black ones too:</p><pre class="twinkleplop"><code><span class="l">minor third  3 keys  C → E♭</span>
<span class="l">  dark, the minor sound</span>
<span class="l">major third  4 keys  C → E</span>
<span class="l">  bright, the major sound</span>
<span class="l">fifth        7 keys  C → G</span>
<span class="l">  open and strong, a power chord</span></code></pre><quest-list><quest-item>Play C, then E: a major third</quest-item> <quest-item>Play C, then E♭: a minor third</quest-item> <quest-item>Play C, then G: a fifth</quest-item> <quest-item>Play E and B together: the power chord</quest-item></quest-list><p>That last one, root and fifth with no third, is what a grunge guitar
plays. It's neither major nor minor, which is why it sounds so raw.
A major chord is a major third with a minor third on top. Minor is the
other way round.</p>`,1);function u(e){var c=l(),u=n(s(c),3);r(u,`title`,`Play and listen`);var d=t(u);r(d,`type`,`sequence`),r(d,`quest-id`,`major-third`),r(d,`notes`,`C E`);var f=n(d,2);r(f,`type`,`sequence`),r(f,`quest-id`,`minor-third`),r(f,`notes`,`C D#`);var p=n(f,2);r(p,`type`,`sequence`),r(p,`quest-id`,`fifth`),r(p,`notes`,`C G`);var m=n(p,2);r(m,`type`,`chord`),r(m,`quest-id`,`power`),r(m,`notes`,`E B`),r(m,`window-ms`,`1200`),i(u),a(),o(e,c)}export{u as default,c as metadata};