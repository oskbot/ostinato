import HtmlBase from "./html-base.js";
import HtmlFavicon from "./html-favicon.js";
import CheckboxCount from "./checkbox-count.js";

/*
	 - a function to init the ui;
	 - this file and imported should not be part of the
	 piano js library
 */
const init = () => {
	const headElements = ["html-base", "html-favicon"];
	const $headElements = headElements.map((el) => {
		return document.createElement(el);
	});
	document.querySelector("head").append(...$headElements);
};

init();

export { HtmlFavicon, CheckboxCount };
