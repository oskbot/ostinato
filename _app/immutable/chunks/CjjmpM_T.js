import{A as e,B as t,D as n,F as r,G as i,O as a,S as o,W as s,l as c,s as l,w as u,z as d}from"./CkxmhGxl.js";import{t as f}from"./fDIFXkP2.js";import"./BHf6hfte.js";import"./BoVgnyHc.js";var p={title:`tools`,author:`sctlib`},m=u(`<p>Because this site is built using the open web APIs built-in most
web-browsers, as well as the <a href="https://en.wikipedia.org/wiki/MIDI">MIDI standard</a>, it is possible to use each
piano element as midi input and/or output, with other pages, or midi
devices detected by the browser.</p><h3>MIDI</h3><p>The midi settings are on the right edge of the piano layout:</p><ul><li>midi-input: the piano-layout will listen for incoming MIDI messages
from the specified source</li> <li>midi-output: the piano-kayout will send MIDI messages to the
specified destination</li></ul><p>Don't hesitate to refresh each of the browser pages when midi
input/outputs are not working as expected (and open and let it be known).</p><h3>To record notes as MIDI</h3><ul><li>https://pianito.netlify.app is a web-app that can be used to record
the notes played on the piano, in MIDI format (and share it via a
URL).</li></ul><h3>To find out the keys from the notes</h3><ul><li>https://partoche.netlify.app is a web-app, that works with midi inputs.</li></ul><p>If you open the link above in an other page, you can you this current
page's piano as midi piano, to the <code>partoche</code> (and <code>pianito</code> apps).</p><p>For this, select these app's midi as <code>output</code> to this page's main <code>piano-layout</code> (at the bottom of the page).</p><h3>piano web-components</h3><p>The pages of this document are built using the piano-layout web
component and the sounds from the web audio api(s). They are
available as <a>web-components</a> to re-use on other web-sites.</p>`,1);function h(u,p){t(p,!1),l();var h=m(),g=e(a(h),12),_=e(n(g));s(),i(g),r(e=>c(_,`href`,e),[()=>f(`/components`)]),o(u,h),d()}export{h as default,p as metadata};