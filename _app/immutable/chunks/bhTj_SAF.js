import{H as e,W as t,vt as n}from"./DbV0yl__.js";import"./BQ3v0usz.js";var r={title:`tools`,author:`sctlib`},i=t(`<p>Because this site is built using the open web APIs built-in most
web-browsers, as well as the <a href="https://en.wikipedia.org/wiki/MIDI">MIDI standard</a>, it is possible to use each
piano element as midi input and/or output, with other pages, or midi
devices detected by the browser.</p> <h3 id="sketchpad">Sketchpad</h3> <p>The <a href="./tools/sketchpad">sketchpad</a>: play a few bars on the keys, fix them by touch, and send them to a friend as a link.</p> <h3 id="midi">MIDI</h3> <p>The midi settings are on the right edge of the piano layout:</p> <ul><li>midi-input: the piano-layout will listen for incoming MIDI messages
from the specified source</li> <li>midi-output: the piano-kayout will send MIDI messages to the
specified destination</li></ul> <p>Don&#39;t hesitate to refresh each of the browser pages when midi
input/outputs are not working as expected (and open and let it be known).</p> <h3 id="to-record-notes-as-midi">To record notes as MIDI</h3> <ul><li><a href="https://pianito.netlify.app">https://pianito.netlify.app</a> is a web-app that can be used to record
the notes played on the piano, in MIDI format (and share it via a
URL).</li></ul> <h3 id="to-find-out-the-keys-from-the-notes">To find out the keys from the notes</h3> <ul><li><a href="https://partoche.netlify.app">https://partoche.netlify.app</a> is a web-app, that works with midi inputs.</li></ul> <p>If you open the link above in an other page, you can you this current
page&#39;s piano as midi piano, to the <code>partoche</code> (and <code>pianito</code> apps).</p> <p>For this, select these app&#39;s midi as <code>output</code> to this page&#39;s main <code>piano-layout</code> (at the bottom of the page).</p> <h3 id="piano-web-components">piano web-components</h3> <p>The pages of this document are built using the piano-layout web
component and the sounds from the web audio api(s). They are
available as <a href="./docs/components">web-components</a> to re-use on other web-sites.</p>`,1);function a(t){var r=i();n(28),e(t,r)}export{a as default,r as metadata};