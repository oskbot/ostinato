import PianoAudio from './piano-audio.js'

class PianoLayout extends HTMLElement {
	static get observedAttributes() {
			return ['octaves', 'show-octaves', 'show-notes', 'convention']
	}
	/* octaves attr */
	set octaves(num) {
		this.setAttribute('octaves', num)
	}
	get octaves() {
		let num
		try {
			num = Number(this.getAttribute('octaves'))
		} catch (e) {
		}
		return num
	}
	/* octaves attr (default 1) */
	set rootOctave(num) {
		this.setAttribute('root-octave', num)
	}
	get rootOctave() {
		let num
		try {
			num = Number(this.getAttribute('root-octave')) || 1
		} catch (e) {
		}
		return num
	}
	/* show octaves */
	set showOctaves(bool) {
		this.setAttribute('show-octaves', bool.toString())
	}
	get showOctaves() {
		return this.getAttribute('show-octaves') === 'true'
	}
	/* show octaves */
	set showNotes(bool) {
		this.setAttribute('show-notes', bool.toString())
	}
	get showNotes() {
		return this.getAttribute('show-notes') === 'true'
	}
	/* note naming convention notation [english, (neo)latin] */
	set convention(str) {
		this.setAttribute('convention', str)
	}
	get convention() {
		return this.getAttribute('convention')
	}
	/* audio context (makes sound) */
	set audio(bool) {
		this.setAttribute('audio', bool.toString())
	}
	get audio() {
		return this.getAttribute('audio') === 'true'
	}

	/* when an attribute changed */
	attributeChangedCallback(attrName, oldVal, newVal) {
		this.render()
	}

	constructor() {
		super()
		this.audio && this.addEventListener('notePlay', this.handleNotePlay)
	}

	connectedCallback() {
		/* set default octave to 1 (also if unset) */
		!this.octaves ? this.octaves = 1 : null
	}
	disconnectedCallback() {
		this.audio &&  this.addEventListener('notePlay', this.handleNotePlay)
	}

	/* render the component */
	render() {
		this.innerHTML = ''
		Array(this.octaves).fill(0).forEach((octave, index) => {
			const $octave = document.createElement('piano-octave')
			$octave.setAttribute('index', index + this.rootOctave)
			this.showOctaves && $octave.setAttribute('show-info', true)
			this.showNotes && $octave.setAttribute('show-notes', true)
			this.convention && $octave.setAttribute('convention', this.convention)
			this.append($octave)
		})
		if (this.audio) {
			const $audio = document.createElement('piano-audio')
			this.append($audio)
		}
	}
	/* playing a note (click) */
	handleNotePlay(event) {
		const $audio = this.querySelector('piano-audio')
		$audio.playNote(event.detail)
	}
}

customElements.define('piano-layout', PianoLayout)

export default PianoLayout
