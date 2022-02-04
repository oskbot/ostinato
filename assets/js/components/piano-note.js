class PianoNote extends HTMLElement {
	static get observedAttributes() {
		return ['show-info', 'octave', 'name']
	}
	/* octaves attr */
	set octave(num) {
		this.setAttribute('octave', num)
	}
	get octave() {
		let num
		try {
			num = Number(this.getAttribute('octave'))
		} catch (e) {
		}
		return num
	}
	/* show info */
	set showInfo(bool) {
		this.setAttribute('show-info', bool.toString())
	}
	get showInfo() {
		return this.getAttribute('show-info') === 'true'
	}
	/* note name */
	set name(str) {
		this.setAttribute('name', str)
	}
	get name() {
		return this.getAttribute('name')
	}
	/* note color, on the keyboard layout */
	set color(str) {
		this.setAttribute('color', str)
	}
	get color() {
		return this.getAttribute('color')
	}
	attributeChangedCallback(attrName, oldVal, newVal) {
		this.render()
	}
	constructor() {
		super()
		this.addEventListener('click', this.handleClick)
	}
	connectedCallback() {}
	disconnectedCallback() {
		this.removeEventListener('click', this.handleClick)
	}
	render() {
		this.innerHTML = ''
		const $key = document.createElement('piano-note-key')
		this.append($key)
		if (this.showInfo) {
			const $info = document.createElement('piano-note-info')
			$info.innerText = this.name
			this.append($info)
		}
	}
	handleClick() {
		const notePlay = new CustomEvent('notePlay', {
			bubbles: true,
			detail: {
				note: this.name,
				octave: this.octave,
			}
		})
		this.dispatchEvent(notePlay)
	}
}

customElements.define('piano-note', PianoNote)

export default PianoNote
