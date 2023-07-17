export default class BodyMenu extends HTMLElement {
	static get observedAttributes() {
		return ["items"];
	}
	get items() {
		let jsonItems;
		try {
			jsonItems = JSON.parse(this.getAttribute("items"));
		} catch (e) {
			console.warn(e);
		}
		return jsonItems || [];
	}
	constructor() {
		super();
	}
	connectedCallback() {
		if (this.items.length) {
			this.$doms = this._createDoms(this.items);
			this._render();
		}
	}
	_render() {
		this.innerHTML = "";
		this.append(...this.$doms);
	}
	_createDoms(menuItems) {
		const $items = menuItems.map(this._createMenuItem.bind(this));
		const $menu = document.createElement("menu");
		$menu.append(...$items);
		return [$menu];
	}
	_createMenuItem(menuItem) {
		console.log("menuItem", menuItem);
		if (typeof menuItem === "string") {
			return this._createDefaultMenuItem(menuItem);
		}
		if (typeof menuItem === "object") {
			return this._createConfigMenuItem(menuItem);
		}
	}
	_createDefaultMenuItem(menuItem) {
		const $dom = document.createElement("li");
		const $link = document.createElement("a");
		$link.setAttribute("href", `#${menuItem}`);
		$link.innerText = menuItem;
		$dom.append($link);
		return $dom;
	}
	_createConfigMenuItem(itemConfig) {
		const $dom = document.createElement("li");
		const $link = document.createElement("a");
		Object.entries(itemConfig).forEach(([attr, val]) => {
			if ((attr = "innerText")) {
				$link.innerText = innerText;
			} else {
				$link.setAttribute(attr, val);
			}
		});
		$dom.append($link);
		return $dom;
	}
}
