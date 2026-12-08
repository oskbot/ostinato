/* <tone-shift notes="C E G" selected="1" compare="lower" base="../..">
   The picture and the accessible controls edit the same ordered MIDI pitches.
   No synth here: the dock owns voices, including the ones that stay down. */
import { bounds, clamp, identify, keyPosition, keyWindow, tonesOf } from '../music/tone-shape.js';
import { chordName, named, namesInUse, pageLang, ui } from '../i18n/index.js';

const emit = (type, detail) => document.dispatchEvent(new CustomEvent(type, { detail }));
const spoken = n => n.replaceAll('♭', ui('shift_flat')).replaceAll('♯', ui('shift_sharp'));
const arrow = left => `<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${left ? 'M20 12H4 M11 5l-7 7 7 7' : 'M4 12h16 M13 5l7 7-7 7'}"/></svg>`;
let active; // one instrument gesture must never edit two examples

export default class ToneShift extends HTMLElement {
	static observedAttributes = ['notes', 'selected', 'compare', 'base'];
	connectedCallback() {
		this.innerHTML = `<div name="result"><a></a></div><p name="instruction"><span aria-hidden="true"></span><span></span></p>
			<div name="keys" aria-hidden="true"></div><div name="controls" role="group"></div><p role="status" aria-atomic="true"></p>`;
		this.keys = this.querySelector('[name=keys]');
		this.controls = this.querySelector('[name=controls]');
		this.link = this.querySelector('a');
		this.status = this.querySelector('[role=status]');
		this.listeners = new AbortController();
		const on = (el, type, fn) => el.addEventListener(type, fn, {signal:this.listeners.signal});
		on(this, 'pointerdown', e => this.down(e));
		on(this, 'pointermove', e => this.drag(e));
		on(this, 'pointerup', e => this.end(e));
		for (const type of ['pointercancel','lostpointercapture']) on(this, type, e => this.end(e, true));
		on(this, 'keydown', e => {
			if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
			const b = e.target.closest('button[name=tone]');
			if (!b || !['ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key)) return;
			e.preventDefault(); e.stopPropagation();
			this.index = +b.value;
			this.step(['ArrowLeft','ArrowDown'].includes(e.key) ? -1 : 1);
		});
		on(this.controls, 'click', e => {
			const b = e.target.closest('button');
			if (!b) return;
			if (b.name !== 'tone') return this.step(b.name === 'lower' ? -1 : 1);
			// Pointer presses already sounded on contact. Native keyboard and AT clicks have detail 0.
			if (e.detail === 0) { this.index = +b.value; this.paint(); this.sound(); this.announce(); }
		});
		on(document, 'noteon', e => this.hear(e));
		for (const type of ['lang:change','names:change']) on(document, type, () => this.paint());
		on(window, 'blur', () => this.stop());
		on(document, 'visibilitychange', () => { if (document.hidden) this.stop(); });
		this.resize = new ResizeObserver(() => this.drawKeys());
		this.resize.observe(this.keys);
		this.visibility = new IntersectionObserver(([entry]) => { this.inView = entry.isIntersecting; });
		this.visibility.observe(this);
		this.reset();
	}
	disconnectedCallback() {
		this.stop(); this.resize.disconnect(); this.visibility.disconnect(); this.listeners.abort();
		if (active === this) active = null;
	}
	attributeChangedCallback(_, before, after) { if (before !== after && this.isConnected && this.controls) this.reset(); }
	reset() {
		this.stop();
		this.initial = tonesOf(this.getAttribute('notes') ?? 'C E G');
		this.midi = [...this.initial];
		this.hidden = !this.midi.length;
		if (this.hidden) return;
		this.changed = false;
		this.first = this.index = clamp(Math.trunc(Number(this.getAttribute('selected') ?? 1)) || 0, 0, this.midi.length-1);
		this.controls.innerHTML = `<button type="button" name="lower">${arrow(true)}</button>${this.midi.map((_,i) => `<button type="button" name="tone" value="${i}"></button>`).join('')}<button type="button" name="raise">${arrow(false)}</button>`;
		this.status.textContent = '';
		this.paint();
	}
	instruction() {
		const way = {lower:-1, raise:1}[this.getAttribute('compare')];
		if (way) {
			const m = [...this.initial], i = this.first, next = m[i]+way;
			if (next === clamp(next, ...bounds(m, i))) {
				const from = named(identify(m).names[i]); m[i] = next;
				return ui('shift_try', {from, to:named(identify(m).names[i])});
			}
		}
		return ui('shift_move');
	}
	paint() {
		if (!this.midi?.length) return;
		const shape = identify(this.midi);
		this.lang = pageLang();
		this.titleText = shape.symbol ? chordName(shape.symbol, this.lang, namesInUse()) : ui(shape.interval ? `shift_${shape.interval}` : 'shift_none');
		this.names = shape.names.map(n => named(n));
		this.link.textContent = this.titleText;
		if (shape.path) this.link.href = `${(this.getAttribute('base') ?? '').replace(/\/$/,'')}/${shape.path}`;
		else this.link.removeAttribute('href');
		const [space, hint] = this.querySelector('[name=instruction]').children;
		space.textContent = this.instruction();
		hint.textContent = !this.changed && this.index === this.first ? space.textContent : this.nextHint();
		this.controls.setAttribute('aria-label', ui('shift_controls'));
		for (const b of this.controls.children) {
			if (b.name === 'tone') {
				b.textContent = this.names[+b.value];
				b.setAttribute('aria-label', ui('shift_select', {note:spoken(b.textContent)}));
				b.setAttribute('aria-pressed', +b.value === this.index);
			} else {
				const dir = b.name === 'lower' ? -1 : 1;
				b.disabled = !this.can(dir);
				b.setAttribute('aria-label', ui(`shift_${b.name}`));
			}
		}
		this.drawKeys();
	}
	nextHint() {
		const i = this.index, m = [...this.midi];
		let dir = Math.sign(this.initial[i] - m[i]) || (this.getAttribute('compare') === 'raise' ? 1 : -1);
		if (!this.can(dir)) dir = -dir;
		if (!this.can(dir)) return ui('shift_choose');
		m[i] += dir;
		return ui('shift_next', {from:this.names[i], to:named(identify(m).names[i])});
	}
	drawKeys() {
		if (!this.midi?.length || !this.keys.clientWidth) return;
		const win = this.pointer?.win ?? keyWindow(this.midi, this.index, this.keys.clientWidth);
		this.window = win;
		const cells = [];
		for (let m=win.lo; m<=win.hi; m++) {
			const x = keyPosition(m), black = Number.isInteger(x), i = this.midi.indexOf(m);
			const adjacent = i < 0 && Math.abs(m-this.midi[this.index]) === 1;
			let name = i < 0 ? '' : this.names[i];
			if (adjacent) { const next = [...this.midi]; next[this.index] = m; name = named(identify(next).names[this.index]); }
			cells.push(`<span data-midi="${m}" ${black?'black':''} ${i>=0?'marked':''} ${i===this.index?'selected':''} ${adjacent?'adjacent':''} style="--pos:${x-win.start}"><i>${name}</i></span>`);
		}
		this.keys.style.setProperty('--count', win.count);
		this.keys.innerHTML = cells.join('');
	}
	can(dir) {
		const next = this.midi[this.index]+dir;
		return next === clamp(next, ...bounds(this.midi,this.index));
	}
	announce(from) {
		const to = spoken(this.names[this.index]);
		const name = spoken(this.titleText);
		const result = from ? ui('shift_changed', {from, to, name}) : `${to}. ${name}.`;
		this.status.textContent = [result, !this.can(-1) && ui('shift_limit_low'), !this.can(1) && ui('shift_limit_high')].filter(Boolean).join(' ');
	}
	step(dir) { this.move(this.midi[this.index]+dir); }
	move(target) {
		const i = this.index, next = clamp(target, ...bounds(this.midi,i));
		if (next === this.midi[i]) { this.announce(); return; }
		const from = spoken(this.names[i]);
		this.changed = true;
		this.midi[i] = next;
		const p = this.pointer;
		if (p && (next < p.win.lo || next > p.win.hi)) {
			p.win = keyWindow(this.midi, i, this.keys.clientWidth);
			p.panned = true;
		}
		this.paint(); this.sound(); this.announce(from);
		this.dispatchEvent(new CustomEvent('tone:change', {bubbles:true, detail:{midi:[...this.midi], index:i}}));
	}
	sound() {
		active = this; clearTimeout(this.timer);
		this.sounding = true; this.attack = performance.now();
		emit('notes:show', {midi:[...this.midi], unfold:false});
		emit('notes:play', {midi:[...this.midi], hold:this});
		if (!this.pointer) this.timer = setTimeout(() => this.stop(), 520);
	}
	stop() {
		clearTimeout(this.timer);
		this.pointer = null;
		if (this.sounding) { this.sounding = false; emit('notes:play', {midi:[], hold:this}); }
	}
	down(e) {
		if (this.pointer || e.button !== 0 || !this.window) return;
		const key = e.target.closest('[data-midi]'), tone = e.target.closest('button[name=tone]');
		if (!key && !tone) return;
		const m = key ? +key.dataset.midi : this.midi[+tone.value], i = this.midi.indexOf(m);
		if (i < 0 && Math.abs(m-this.midi[this.index]) !== 1) return;
		if (tone) tone.focus({preventScroll:true});
		e.preventDefault();
		if (i >= 0) this.index = i;
		if (tone) this.drawKeys();
		this.pointer = {id:e.pointerId, x:e.clientX, start:m, win:this.window, handle:!!tone};
		this.setPointerCapture(e.pointerId);
		if (i < 0) this.move(m);
		else { this.paint(); this.sound(); this.announce(); }
	}
	drag(e) {
		const p = this.pointer;
		if (p?.id !== e.pointerId) return;
		const dx = e.clientX-p.x;
		if (!p.moved && Math.abs(dx)<4 && document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-midi]')?.dataset.midi == p.start) return;
		const el = !p.handle && document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-midi]');
		// Aim directly at a black key, or slide horizontally along the white key fronts.
		// Project the latter onto key centres so E crosses E-flat before reaching D.
		const x = keyPosition(p.start) + dx / (this.keys.clientWidth/p.win.count);
		let target = p.start;
		const dir = Math.sign(dx);
		while (dir && target+dir >= 0 && target+dir <= 127 && Math.abs(keyPosition(target+dir)-x) < Math.abs(keyPosition(target)-x)) target += dir;
		if (!p.panned && el && this.keys.contains(el)) {
			const r = el.getBoundingClientRect();
			if (el.hasAttribute('black') || Math.abs(e.clientX-r.left-r.width/2) < r.width/4) target = +el.dataset.midi;
		}
		if (target !== p.start) p.moved = true;
		if (target !== this.midi[this.index]) this.move(target);
	}
	end(e, cancel=false) {
		if (this.pointer?.id !== e.pointerId) return;
		this.pointer = null;
		if (this.hasPointerCapture(e.pointerId)) this.releasePointerCapture(e.pointerId);
		// A fast tap still needs a short audible attack. Cancellation never rings on.
		if (cancel) this.stop();
		else this.timer = setTimeout(() => this.stop(), Math.max(0, 180-(performance.now()-this.attack)));
		this.drawKeys();
	}
	hear({detail:d}) {
		if (!d || d.demo || !Number.isInteger(d.midi) || this.pointer || this.inView === false || !this.midi?.length) return;
		const editors = [...document.querySelectorAll('tone-shift:not([hidden])')].filter(el => el.inView !== false);
		if ((editors.includes(active) ? active : editors[0]) !== this) return;
		// Don't harmonise the learner's normal chord quest. Played chord tones only
		// select; their unoccupied neighbour is the deliberate edit that sounds the shape.
		const i = this.midi.indexOf(d.midi);
		if (i >= 0) { this.index=i; this.paint(); }
		else if (Math.abs(d.midi-this.midi[this.index]) === 1) this.move(d.midi);
	}
}
