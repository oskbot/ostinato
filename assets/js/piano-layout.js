/* All notes of the chormatic scale, starting from C */
const chromaticScaleNotes = [
	{name: 'C', color: 'white'},
	{name: 'C#', color: 'black'},
	{name: 'D',color: 'white'},
	{name: 'D#',color: 'black'},
	{name: 'D',color: 'white'},
	{name: 'F',color: 'white'},
	{name: 'F#',color: 'black'},
	{name: 'G',color: 'white'},
	{name: 'G#',color: 'black'},
	{name: 'A',color: 'white'},
	{name: 'A#',color: 'black'},
	{name: 'B',color: 'white'},
]

class PianoLayout extends HTMLElement {
	connectedCallback() {
		this.octaves = Number(this.getAttribute('octaves')) || 1
		Array(this.octaves).fill(0).forEach((octave, index) => {
			const $octave = document.createElement('piano-octave')
			$octave.setAttribute('index', index + 1)
			this.append($octave)
		})
	}
}



class PianoOctave extends HTMLElement {
	connectedCallback() {
		console.log(this.tagName)

		chromaticScaleNotes.forEach(note => {
			const $note = document.createElement('piano-note')
			$note.setAttribute('color', note.color)
			$note.setAttribute('name', note.name)
			this.append($note)
		})
	}
}

class PianoNote extends HTMLElement {
	connectedCallback() {
		/* this.innerText = this.getAttribute('name') */
	}
}

customElements.define('piano-note', PianoNote)
customElements.define('piano-octave', PianoOctave)
customElements.define('piano-layout', PianoLayout)
export default PianoLayout
