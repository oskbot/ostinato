import {chromaticScaleNotes} from '../config.js'

class PianoOctave extends HTMLElement {
	static get observedAttributes() {
		return ['index', 'show-info', 'show-notes', 'notation']
	}
	/* octaves attr */
	set index(num) {
		this.setAttribute('index', num)
	}
	get index() {
		let num
		try {
			num = Number(this.getAttribute('index'))
		} catch (e) {
		}
		return num
	}
	/* show octaves */
	set showInfo(bool) {
		this.setAttribute('show-info', bool.toString())
	}
	get showInfo() {
		return this.getAttribute('show-info') === 'true'
	}
	/* show octaves */
	set showNotes(bool) {
		this.setAttribute('show-notes', bool.toString())
	}
	get showNotes() {
		return this.getAttribute('show-notes') === 'true'
	}
	/* note naming convention notation [english, (neo)latin] */
	set latin(str) {
		this.setAttribute('latin', str)
	}
	get latin() {
		return this.getAttribute('latin')
	}

	/* when an attribute changed */
	attributeChangedCallback(attrName, oldVal, newVal) {
		this.render()
	}
	connectedCallback() {}
	render() {
		this.innerHTML = ''
		const $octaveMain = document.createElement('piano-octave-main')

		chromaticScaleNotes.forEach(note => {
			const $note = document.createElement('piano-note')
			$note.setAttribute('octave', this.index)
			$note.setAttribute('name', note.name)
			$note.setAttribute('latin', note.latin)
			$note.setAttribute('color', note.color)
			this.showNotes && $note.setAttribute('show-info', true)
			$octaveMain.append($note)
		})
		this.append($octaveMain)

		if (this.showInfo) {
			const $info = document.createElement('piano-octave-info')
			$info.innerText = this.index
			this.append($info)
		}
	}
}

customElements.define('piano-octave', PianoOctave)

export default PianoOctave
