class HtmlFavicon extends HTMLElement {
	static get observedAttributes() {
		return ["href"];
	}
	get head() {
		return window.document.querySelector("head");
	}
	get rel() {
		return "shortcut icon";
	}
	get href() {
		return this.getAttribute("href") || this.defaultHref;
	}
	set href(str) {
		this.setAttribute("href", str || this.defaultHref);
	}
	get defaultHref() {
		return `/favicon.ico`;
	}
	get faviconHrefs() {
		return ["/assets/favicon", "/favicon", "/logo", "/assets/logo"];
	}
	get faviconExtensions() {
		return ["svg", "ico", "png", "jpg"];
	}
	constructor() {
		super();
	}
	attributeChangedCallback(name, newVal, oldVal) {
		if (oldVal !== newVal) {
			this.init();
		}
	}
	connectedCallback() {
		this.init();
	}
	async init() {
		this.$linkFavicon = this._createLink();
		let matchedHref;
		try {
			matchedHref = await this._tryFetchFaviconUrl();
		} catch (e) {
			// silent error, no favicon found
		}
		if (matchedHref) {
			console.log("matchedHref", matchedHref);
			this.href = matchedHref;
		}
		this.render();
	}
	async _tryFetchFaviconUrl() {
		let matchedHref;
		for (const nextHref of this.faviconHrefs) {
			for (const ext of this.faviconExtensions) {
				const hrefWithExt = `${nextHref}.${ext}`;
				try {
					const response = await fetch(hrefWithExt);
					if (response.ok) {
						matchedHref = hrefWithExt;
						break; // Stop fetching if a favicon is found
					}
				} catch (error) {
					// Handle fetch error
				}
			}
			if (matchedHref) {
				break; // Stop iterating over faviconHrefs if a favicon is found
			}
		}
		return matchedHref;
	}
	render() {
		const $existingFavicon = this.head.querySelector(
			`link[rel="${this.rel}"][href]`
		);
		console.log("$existingFavicon", $existingFavicon);
		if ($existingFavicon) {
			$existingFavicon.remove();
		}
		this.head.append(this.$linkFavicon);
	}
	_createLink() {
		const $link = document.createElement("link");
		$link.setAttribute("rel", this.rel);
		$link.setAttribute("href", this.href);
		return $link;
	}
}

customElements.define("html-favicon", HtmlFavicon);

export default HtmlFavicon;
