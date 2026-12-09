/*
  <device-params device="reverb"></device-params>
  Renders a device's parameter table straight from its declaration in
  src/lib/audio/devices.js so docs never duplicate parameter facts.
*/
import { getDevice, formatParam } from "../audio/devices.js";
import { ui } from "../i18n/index.js";

const word = (key) => {
	const s = ui(key);
	return s === key ? key : s;
};

export default class DeviceParams extends HTMLElement {
	static get observedAttributes() {
		return ["device"];
	}
	connectedCallback() {
		this.render();
	}
	attributeChangedCallback(name, oldVal, newVal) {
		if (oldVal !== newVal && this.isConnected) this.render();
	}
	render() {
		const dev = getDevice(this.getAttribute("device"));
		if (!dev) {
			this.innerHTML = "";
			return;
		}
		const rows = dev.params
			.map((p) => {
				const range = Array.isArray(p.range) ? `${p.range[0]}–${p.range[1]}` : String(p.range);
				const midi = p.midi?.cc != null ? `CC${p.midi.cc}` : p.midi?.status != null ? `0x${p.midi.status.toString(16).toUpperCase()}` : "—";
				return `<tr><td><code>${p.id}</code> (${word(p.label)})</td><td>${p.kind}</td><td>${range}</td><td>${formatParam(p, p.default)}</td><td>${midi}</td></tr>`;
			})
			.join("");
		this.innerHTML = `<table><thead><tr><th>Parameter</th><th>Kind</th><th>Range</th><th>Default</th><th>MIDI</th></tr></thead><tbody>${rows}</tbody></table>`;
	}
}
