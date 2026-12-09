/*
  <device-panel device="reverb"></device-panel>
  Renders native controls straight from a device's parameter declaration
  (src/lib/audio/devices.js), persists through store/devices.js, and stays
  in sync with external updates (such as MIDI CC91) via device:param events.
*/
import { getDevice, formatParam } from "../audio/devices.js";
import { deviceState, setDeviceParam } from "../store/devices.js";
import { ui } from "../i18n/index.js";
import { icon } from "./icons.js";

const word = (key) => {
	const s = ui(key);
	return s === key ? key : s;
};

export default class DevicePanel extends HTMLElement {
	static get observedAttributes() {
		return ["device"];
	}
	connectedCallback() {
		this._onParam ??= (e) => {
			if (e.detail?.device === this.getAttribute("device")) this.sync();
		};
		this._onLang ??= () => this.render();
		document.addEventListener("device:param", this._onParam);
		document.addEventListener("lang:change", this._onLang);
		this.render();
	}
	disconnectedCallback() {
		document.removeEventListener("device:param", this._onParam);
		document.removeEventListener("lang:change", this._onLang);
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
		const state = deviceState(dev.id);
		this.innerHTML = dev.params
			.map((p) => {
				const label = word(p.label);
				const val = state[p.id];
				const resetLabel = ui("device_reset", { name: label });
				if (p.kind === "boolean") {
					return `<fieldset name="${p.id}"><label><input type="checkbox" name="${p.id}"${val ? " checked" : ""} /> <span>${label}</span></label></fieldset>`;
				}
				if (p.kind === "enum") {
					const opts = (Array.isArray(p.range) ? p.range : [])
						.map((o) => `<option value="${o}"${o === val ? " selected" : ""}>${o}</option>`)
						.join("");
					return `<fieldset name="${p.id}"><legend>${label}</legend><select name="${p.id}">${opts}</select></fieldset>`;
				}
				const [min, max] = p.range;
				const step = p.kind === "int" || (min === 0 && max === 127) ? 1 : 0.01;
				return `<fieldset name="${p.id}">
					<legend>${label}</legend>
					<input type="range" name="${p.id}" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}" />
					<output name="${p.id}">${formatParam(p, val)}</output>
					<button type="button" name="reset" data-param="${p.id}" title="${resetLabel}" aria-label="${resetLabel}"${val === p.default ? " hidden" : ""}>${icon("close")}</button>
				</fieldset>`;
			})
			.join("");

		this.querySelectorAll("input, select").forEach(($el) => {
			const param = dev.params.find((p) => p.id === $el.name);
			if (!param) return;
			const commit = () => {
				const raw = param.kind === "boolean" ? $el.checked : param.kind === "enum" ? $el.value : Number($el.value);
				setDeviceParam(dev.id, param.id, raw, { source: "ui" });
				this.sync();
			};
			$el.addEventListener(param.kind === "number" || param.kind === "int" ? "input" : "change", commit);
		});
		this.querySelectorAll('button[name="reset"]').forEach(($b) => {
			$b.addEventListener("click", () => {
				const param = dev.params.find((p) => p.id === $b.dataset.param);
				if (!param) return;
				setDeviceParam(dev.id, param.id, param.default, { source: "ui" });
				this.sync();
			});
		});
	}
	sync() {
		const dev = getDevice(this.getAttribute("device"));
		if (!dev) return;
		const state = deviceState(dev.id);
		for (const p of dev.params) {
			const val = state[p.id];
			const $in = this.querySelector(`input[name="${p.id}"], select[name="${p.id}"]`);
			if ($in) {
				if (p.kind === "boolean") $in.checked = !!val;
				else if (String($in.value) !== String(val)) $in.value = String(val);
			}
			const $out = this.querySelector(`output[name="${p.id}"]`);
			if ($out) $out.textContent = formatParam(p, val);
			const $reset = this.querySelector(`button[name="reset"][data-param="${p.id}"]`);
			if ($reset) $reset.hidden = val === p.default;
		}
	}
}
