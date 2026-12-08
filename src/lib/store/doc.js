/*
  Every store keeps one document in localStorage: { $type, v: 1, …, updatedAt },
  $type its atproto name (org.internet4000.ostinato.<name>), so a backup or a
  record later is the same JSON. The first read after the update builds it
  once from the keys the app used before (fromOld) and saves it; those old
  keys are left as they were.
*/
export const NS = "org.internet4000.ostinato.";
/** an old key's raw text, or null */
export const old = (key) => {
	try {
		return localStorage.getItem(key);
	} catch (e) {
		return null;
	}
};
export const oldJSON = (key) => {
	try {
		const v = JSON.parse(old(key));
		return v && typeof v === "object" && !Array.isArray(v) ? v : null;
	} catch (e) {
		return null;
	}
};
export const save = (key, doc) => {
	const next = { ...doc, updatedAt: new Date().toISOString() };
	try {
		localStorage.setItem(key, JSON.stringify(next));
	} catch (e) {}
	return next;
};
/** the document at key; fromOld() gives its fields the first time */
export const load = (key, name, fromOld) => {
	const $type = NS + name;
	const doc = oldJSON(key);
	if (doc?.$type === $type && doc.v === 1) return doc;
	return save(key, { $type, v: 1, ...fromOld() });
};
