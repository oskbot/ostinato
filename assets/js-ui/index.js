import HtmlFavicon from "./html-favicon.js";
import CheckboxCount from "./checkbox-count.js";

/*
	 - a function to init the ui;
	 - this file and imported should not be part of the
	 piano js library
 */
const init = () => {
	const $faviconSetter = document.createElement("html-favicon");
	document.querySelector("body").append($faviconSetter);
};

init();

export { HtmlFavicon, CheckboxCount };
