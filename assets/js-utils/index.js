/* examples of the models */
const COMPONENT_DEFINITIONS_EX = {
	"html-element": HTMLElement,
};

/* A function to define web components,
	 from an entire map of web components html tag name and their class,
	 and a list of selected components
	 if not already defined.*/
const defineComponents = (
	allComponentDefinitions = COMPONENT_DEFINITIONS_EX,
	selectedComponents = Object.keys(allComponentDefinitions)
) => {
	/* fill in all components by default if none selected */
	if (selectedComponents.length === 0) {
		selectedComponents = [...Object.keys(allComponentDefinitions)];
	}
	/* go through the list of all components, and define matching selected */
	for (const [componentName, componentClass] of Object.entries(
		allComponentDefinitions
	)) {
		if (
			selectedComponents.includes(componentName) &&
			!window.customElements.get(componentName)
		) {
			window.customElements.define(componentName, componentClass);
		}
	}
};

/* insert html elements in the dom,
	 from their tag/element name, or config */
const insertComponents = ({
	/* list of elements to insert in the DOM (head/body), COMPONENT_TAGS_EX */
	headElements = [],
	bodyStartElements = [],
	bodyEndElements = [],
	headElement = "head",
	bodyElement = "body",
}) => {
	const $head = document.querySelector(headElement);
	const $body = document.querySelector(bodyElement);

	/* instanciate each element in their respective list/group */
	const domConfig = Object.entries({
		headElements,
		bodyStartElements,
		bodyEndElements,
	}).reduce((acc, [domGroup, domElements]) => {
		acc[domGroup] = domElements.map((domElement) => {
			return createElement(domElement);
		});
		return acc;
	}, {});

	/* position the elements in the dom where they should */
	$head.append(...domConfig.headElements);
	$body.append(...domConfig.bodyEndElements);
	$body.prepend(...domConfig.bodyStartElements);
};

/* create a DOM element, from its tag/element name or config */
const createElement = (tagOrConfig) => {
	if (typeof tagOrConfig === "string") {
		return document.createElement(tagOrConfig);
	} else if (typeof tagOrConfig === "object") {
		return createElementFromConfig(tagOrConfig);
	}
};

/* create a dom element from a config made of,
	 its element/tag name, HTML attributes, and innerText */
const createElementFromConfig = (elementConfig) => {
	const { element } = elementConfig;
	const attributes = { ...elementConfig };
	delete attributes.element;
	const $element = document.createElement(element);
	Object.entries(attributes).forEach(([attr, val]) => {
		if ((attr = "innerHTML")) {
			/* $element.innerHTML = innerHTML; */
		} else if ((attr = "innerText")) {
			$element.innerText = innerText;
		} else {
			$element.setAttribute(attr, val);
		}
	});
	return $element;
};

export {
	defineComponents,
	insertComponents,
	createElementFromConfig,
	createElement,
};
