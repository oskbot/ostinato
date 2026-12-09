import{H as e,Q as t,W as n,et as r,vt as i}from"./DbV0yl__.js";import"./BQ3v0usz.js";var a={title:`<piano-audio>`},o=n(`<p>The piano-audio generates the sound(s) for the &quot;piano keyboard&quot;.</p> <p>This element</p> <h3 id="default">default</h3> <p>When inserted in a page&#39;s HTML, by default, it shows a HTML select element, to chose the from the available sounds.</p> <pre><code class="language-html">&lt;piano-audio&gt;&lt;/piano-audio&gt;</code></pre> <piano-audio></piano-audio> <p>It is now possible to start using the element to play notes as audio, and stop them.</p> <pre><code class="language-html">&lt;piano-audio&gt;&lt;/piano-audio&gt;
&lt;script&gt;
const $pianoAudio = document.querySelector("piano-audio");
const note = &#123; octave: 3, midi: 46, note: "A#" &#125;
$pianoAudio.playNote(note);
setTimeout(() =&gt; &#123;
	$pianoAudio.stopNote(note);
&#125;, 500)
&lt;/script&gt;</code></pre> <h3 id="general-midi">General MIDI</h3> <p>All 128 General MIDI programs and the drum kit are built in, synthesized with the Web Audio API (no recordings). Pick one with an attribute:</p> <pre><code class="language-html">&lt;piano-audio program="40"&gt;&lt;/piano-audio&gt; &lt;!-- Violin --&gt;
&lt;piano-audio sound="gm-drums"&gt;&lt;/piano-audio&gt; &lt;!-- the channel 10 kit on the keys --&gt;</code></pre> <p>From any page: <code>document.dispatchEvent(new CustomEvent(&quot;sound:select&quot;, &#123; detail: &#123; program: 40 &#125; &#125;))</code>. When the sound changes, <code>&lt;piano-audio&gt;</code> fires <code>sound:change &#123; id, program, name, family &#125;</code>.</p> <p>Raw MIDI, on any of the 16 channels, goes in through <code>midiMessage</code>:</p> <pre><code class="language-js">$pianoAudio.midiMessage([0xc1, 56]);      // channel 2: Trumpet
$pianoAudio.midiMessage([0x91, 67, 90]);  // play G4, velocity 90
$pianoAudio.midiMessage([0x99, 38, 120]); // channel 10: acoustic snare
$pianoAudio.midiMessage([0xb1, 64, 127]); // sustain pedal down
$pianoAudio.midiMessage([0xe1, 0, 96]);   // pitch bend up
$pianoAudio.midiMessage([0xb1, 123, 0]);  // all notes off, held ones too</code></pre> <p>Understood: note on/off with velocity, program change, channel 10 drums, CC1 modulation, CC7 volume, CC10 pan, CC11 expression, CC64 sustain, CC91 reverb, CC120/123 all off, CC121 reset, RPN 0 bend range, pitch bend. Every sound is listed on <a href="../../tools/sounds">the sounds page</a>.</p>`,1);function s(n){var a=o();r(t(a),10),i(18),e(n,a)}export{s as default,a as metadata};