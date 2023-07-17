const COMPONENT_DEFINITIONS_EX = {
	"html-element": HTMLElement,
};

/* A function to define web components,
	 from an entire map of web components html tag name and their class,
	 and a list of selected components
	 if not already defined.*/
function defineComponents(
	allComponentDefinitions = COMPONENT_DEFINITIONS_EX,
	selectedComponents = Object.keys(allComponentDefinitions)
) {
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
}
export { defineComponents };
