import { defineComponents } from "../js-utils/index.js";

import HtmlBase from "./html-base.js";
import HtmlFavicon from "./html-favicon.js";
import HtmlMenu from "./html-menu.js";
import CheckboxCount from "./checkbox-count.js";

const componentDefinitions = {
	"html-base": HtmlBase,
	"html-favicon": HtmlFavicon,
	"html-menu": HtmlMenu,
	"checkbox-count": CheckboxCount,
};

/* define all components when importing from here */
defineComponents(componentDefinitions);

/*
	 - a function to init the ui;
	 - this file and imported should not be part of the
	 piano js library
	 - it inserts all elements that are not part of the "content",
	 for example those that should come on all pages (piano-app)
 */
const init = () => {
	const headElements = ["html-base", "html-favicon"];
	const bodyElements = ["html-menu", "piano-app"];
	const $headElements = headElements.map((el) => {
		return document.createElement(el);
	});
	const $bodyElements = bodyElements.map((el) => {
		return document.createElement(el);
	});
	document.querySelector("head").append(...$headElements);
	document.querySelector("body").append(...$bodyElements);
};

init();

export { HtmlFavicon, CheckboxCount };
