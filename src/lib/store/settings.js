/*
  Your settings, the ones that would follow you to another device:
  language, note names, lit keys, loop speed, sound. One document:
  ostinato:settings { $type: "org.internet4000.ostinato.settings", v: 1,
    lang: "auto"|"en"|"de"|"fr", names: "auto"|"letters"|"german"|"solfege",
    hints: true, speed: 1, sound: null|"<sound id>", updatedAt }
  Built once from the keys before it (ostinato:lang, :names, :hints, :speed,
  org.internet4000.ostinato.sound). app.html reads lang and names before the page draws.
*/
import { load, save, old } from "./doc.js";
const KEY = "ostinato:settings";
const fromOld = () => ({
	lang: old("ostinato:lang") || "auto",
	names: old("ostinato:names") || "auto",
	hints: old("ostinato:hints") !== "off",
	speed: Number(old("ostinato:speed")) || 1,
	sound: old("org.internet4000.ostinato.sound") || null,
});
export const settings = () => load(KEY, "settings", fromOld);
export const setSettings = (patch) => save(KEY, { ...settings(), ...patch });
