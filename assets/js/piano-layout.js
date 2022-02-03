/* All notes of the chormatic scale, starting from C */
const chromaticScaleNotes = [
	{name: 'C', latin: 'do', color: 'white'},
	{name: 'C#', latin: 'do#', color: 'black'},
	{name: 'D', latin: 're' ,color: 'white'},
	{name: 'D#',latin: 're#', color: 'black'},
	{name: 'E', latin: 'mi', color: 'white'},
	{name: 'F', latin: 'fa', color: 'white'},
	{name: 'F#', latin: 'fa#', color: 'black'},
	{name: 'G', latin: 'sol', color: 'white'},
	{name: 'G#', latin: 'sol#', color: 'black'},
	{name: 'A', latin: 'la', color: 'white'},
	{name: 'A#', latin: 'la#', color: 'black'},
	{name: 'B', latin: 'si', color: 'white'},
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
			$note.setAttribute('latin', note.latin)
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
