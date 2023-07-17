import { defineComponents, insertComponents } from "../js-utils/index.js";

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
	insertComponents({
		headElements: ["html-base", "html-favicon"],
		bodyStartElements: ["html-menu"],
		bodyEndElements: ["piano-app"],
	});
};

init();

export { HtmlFavicon, CheckboxCount };
