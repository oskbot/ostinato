import { TOOLS, runTool } from "../ai/tools.js";
import { aiSettings, setAi, forgetAi, DEFAULT_MODEL } from "../store/ai.js";
import { ui, pageLang, LANGS } from "../i18n/index.js";

/*
  <ai-chat> talk with an AI you bring. It can play and light keys, read the
  page you're on and open lessons, through the site's tools (src/lib/ai/tools.js).
  Bring your own OpenRouter key (free models work); it stays on this device
  and goes only to openrouter.ai. Answers can be read aloud by the
  browser's own voice. No key: a short form to add one, nothing else.

  Reflects: ready once a key is set, busy while thinking.
*/
const API = "https://openrouter.ai/api/v1";
const SYSTEM = `You are the friendly teacher inside ostinato, a free app to learn piano and music, from a first note to jazz. The learner may be 6 or 100; talk simply and warmly, in short replies (two to four sentences), in the learner's language. Show, don't lecture: use your tools to play and light keys on the piano at the bottom of the screen, read the page they're on, and open lessons or library pages. Note names use standard octaves: middle C is C4. Never invent facts about songs or musicians; if unsure, say so. One idea at a time, then let them try.`;

export default class AiChat extends HTMLElement {
	connectedCallback() {
		if (this.$log) return;
		this.messages = [];
		this.innerHTML = `
			<form name="key">
				<p></p>
				<label><span></span> <input name="key" type="password" autocomplete="off" spellcheck="false" placeholder="sk-or-…" required></label>
				<button type="submit"></button>
			</form>
			<ol name="log" aria-live="polite"></ol>
			<form name="ask">
				<label><span></span><textarea name="q" rows="1"></textarea></label>
				<button type="submit"></button>
			</form>
			<details name="ai-settings">
				<summary></summary>
				<label><span></span> <select name="model"><option value="${DEFAULT_MODEL}">${DEFAULT_MODEL}</option></select></label>
				<label><input name="speak" type="checkbox"> <span></span></label>
				<button name="forget" type="button"></button>
			</details>`;
		this.words();
		// it lives outside the page, so it follows a change of language itself
		document.addEventListener("lang:change", () => this.words());
		this.$log = this.querySelector('[name="log"]');
		this.$ask = this.querySelector('form[name="ask"]');
		this.$q = this.querySelector('[name="q"]');
		this.$model = this.querySelector('[name="model"]');
		this.$speak = this.querySelector('[name="speak"]');
		this.querySelector('form[name="key"]').addEventListener("submit", (e) => {
			e.preventDefault();
			setAi({ key: e.target.key.value.trim() });
			e.target.reset();
			this.sync();
		});
		this.$ask.addEventListener("submit", (e) => (e.preventDefault(), this.ask(this.$q.value)));
		this.$q.addEventListener("keydown", (e) => {
			if (e.key === "Enter" && !e.shiftKey) (e.preventDefault(), this.ask(this.$q.value));
			e.stopPropagation(); // typing here never plays the piano
		});
		this.$model.addEventListener("change", () => setAi({ model: this.$model.value }));
		this.$speak.addEventListener("change", () => setAi({ speak: this.$speak.checked }));
		this.querySelector('[name="forget"]').addEventListener("click", () => (forgetAi(), (this.messages = []), (this.$log.innerHTML = ""), this.sync()));
		this.sync();
	}
	/* the interface words, in the page's language */
	words() {
		const set = (sel, key) => (this.querySelector(sel).textContent = ui(key));
		const link = `<a href="https://openrouter.ai/keys" target="_blank" rel="noopener">${ui("ai_key_link")}</a>`;
		this.querySelector('form[name="key"] p').innerHTML = ui("ai_key_intro", { link });
		set('form[name="key"] span', "ai_key");
		set('form[name="key"] button', "save");
		set('form[name="ask"] span', "ai_ask");
		set('form[name="ask"] button', "send");
		set("summary", "ai_settings");
		set('details label:has([name="model"]) span', "ai_model");
		set('details label:has([name="speak"]) span', "ai_speak");
		set('[name="forget"]', "ai_forget");
		this.querySelector('[name="q"]').placeholder = ui("ai_placeholder");
	}
	sync() {
		const s = aiSettings();
		this.toggleAttribute("ready", !!s.key);
		this.$speak.checked = !!s.speak;
		if (s.key) this.loadModels(s.model);
	}
	async loadModels(current) {
		if (this._models) return;
		this._models = true;
		try {
			const { data } = await (await fetch(`${API}/models`)).json();
			const free = data.filter((m) => m.id.endsWith(":free") && m.supported_parameters?.includes("tools"));
			const ids = [...new Set([current, ...free.map((m) => m.id)])];
			this.$model.innerHTML = ids.map((id) => `<option value="${id}">${free.find((m) => m.id === id)?.name || id}</option>`).join("");
			this.$model.value = current;
		} catch (e) {}
	}
	line(role, text) {
		const $li = document.createElement("li");
		$li.setAttribute("role", role);
		$li.textContent = text;
		this.$log.append($li);
		$li.scrollIntoView({ block: "end" });
		return $li;
	}
	async ask(q) {
		q = q.trim();
		if (!q || this.hasAttribute("busy")) return;
		this.$q.value = "";
		this.line("user", q);
		this.messages.push({ role: "user", content: q });
		this.toggleAttribute("busy", true);
		const $wait = this.line("assistant", "…");
		try {
			// let it use tools a few times, then answer
			for (let turn = 0; turn < 6; turn++) {
				const msg = await this.complete();
				this.messages.push(msg);
				if (msg.tool_calls?.length) {
					for (const call of msg.tool_calls) {
						let args = {};
						try {
							args = JSON.parse(call.function.arguments || "{}");
						} catch (e) {}
						const result = await runTool(call.function.name, args);
						this.line("tool", result);
						this.messages.push({ role: "tool", tool_call_id: call.id, content: result });
					}
					continue;
				}
				$wait.remove();
				const text = (msg.content || "").trim() || "🎹";
				this.line("assistant", text);
				this.speak(text);
				break;
			}
		} catch (e) {
			$wait.textContent = e.message;
			$wait.setAttribute("role", "alert");
		}
		$wait.isConnected && $wait.textContent === "…" && $wait.remove();
		this.removeAttribute("busy");
	}
	async complete() {
		const { key, model } = aiSettings();
		const res = await fetch(`${API}/chat/completions`, {
			method: "POST",
			headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "ostinato" },
			body: JSON.stringify({
				model,
				messages: [{ role: "system", content: `${SYSTEM} The app is set to ${LANGS.find((l) => l.id === pageLang())?.name}.` }, ...this.messages],
				tools: TOOLS.map(({ name, description, parameters }) => ({ type: "function", function: { name, description, parameters } })),
			}),
		});
		const json = await res.json().catch(() => ({}));
		if (!res.ok || json.error) {
			const why = json.error?.message || res.statusText;
			if (res.status === 401) throw new Error(ui("ai_bad_key"));
			if (res.status === 429) throw new Error(ui("ai_busy"));
			throw new Error(ui("ai_failed", { why }));
		}
		return json.choices?.[0]?.message || { role: "assistant", content: "" };
	}
	speak(text) {
		if (!aiSettings().speak || !("speechSynthesis" in window)) return;
		speechSynthesis.cancel();
		// in the page's language, with a voice that speaks it when the device has one
		const u = new SpeechSynthesisUtterance(text);
		u.lang = pageLang();
		const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(u.lang));
		if (voice) u.voice = voice;
		speechSynthesis.speak(u);
	}
}
