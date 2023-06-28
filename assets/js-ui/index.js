import HtmlBase from "./html-base.js";
import HtmlFavicon from "./html-favicon.js";
import CheckboxCount from "./checkbox-count.js";

/*
	 - a function to init the ui;
	 - this file and imported should not be part of the
	 piano js library
 */
const init = () => {
	const $base = document.createElement("html-base");
	const $favicon = document.createElement("html-favicon");
	const $elements = [$base, $favicon];
	document.querySelector("body").append(...$elements);
};

init();

export { HtmlFavicon, CheckboxCount };
