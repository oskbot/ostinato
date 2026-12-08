import{B as e,K as t,R as n,Y as r,dt as i,ft as a,m as o,ot as s,q as c,st as l,t as u,tt as d,v as f}from"./C5cDipeO.js";import"./CwjWrj4Q.js";import"./CuSvlY7h.js";var p={title:`tools`,author:`sctlib`},m=e(`<p>Because this site is built using the open web APIs built-in most
web-browsers, as well as the <a href="https://en.wikipedia.org/wiki/MIDI">MIDI standard</a>, it is possible to use each
piano element as midi input and/or output, with other pages, or midi
devices detected by the browser.</p><h3>Sketchpad</h3><p>The <a>sketchpad</a>: play a few bars on the keys, fix them by touch, and send them to a friend as a link.</p><h3>MIDI</h3><p>The midi settings are on the right edge of the piano layout:</p><ul><li>midi-input: the piano-layout will listen for incoming MIDI messages
from the specified source</li> <li>midi-output: the piano-kayout will send MIDI messages to the
specified destination</li></ul><p>Don't hesitate to refresh each of the browser pages when midi
input/outputs are not working as expected (and open and let it be known).</p><h3>To record notes as MIDI</h3><ul><li>https://pianito.netlify.app is a web-app that can be used to record
the notes played on the piano, in MIDI format (and share it via a
URL).</li></ul><h3>To find out the keys from the notes</h3><ul><li>https://partoche.netlify.app is a web-app, that works with midi inputs.</li></ul><p>If you open the link above in an other page, you can you this current
page's piano as midi piano, to the <code>partoche</code> (and <code>pianito</code> apps).</p><p>For this, select these app's midi as <code>output</code> to this page's main <code>piano-layout</code> (at the bottom of the page).</p><h3>piano web-components</h3><p>The pages of this document are built using the piano-layout web
component and the sounds from the web audio api(s). They are
available as <a>web-components</a> to re-use on other web-sites.</p>`,1);function h(e,p){l(p,!1),o();var h=m(),g=r(c(h),2),_=r(t(g));i(),a(g);var v=r(g,12),y=r(t(v));i(),a(v),d((e,t)=>{f(_,`href`,e),f(y,`href`,t)},[()=>u(`/tools/sketchpad`),()=>u(`/docs/components`)]),n(e,h),s()}export{h as default,p as metadata};