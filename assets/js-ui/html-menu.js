export default class HtmlMenu extends HTMLElement {
	connectedCallback() {
		this._render();
	}
	_render() {
		this.innerText = "menu!";
	}
}
