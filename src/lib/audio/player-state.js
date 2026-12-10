/*
  What is looping, said once: the player sends `player:state { owner, project, label, playing, looping, by }` on document
  whenever what plays changes (a dock phrase loop, home's loop). Each listener keeps the loops it has heard in a small
  state and asks it what to show; these are those decisions, pure, so they are tested in Node.

  heard(state, detail) -> the next state: the loops running, by owner ({ label, by, project })
  anyLoop(state)       the header's stop shows exactly while this is true
  dockStop(state)      the dock's stop: null (hidden) or the name it says ("" for none): the dock's own loop (owner "phrase") first
  toggleBy(state)      who asked for the dock's loop, the one loop-toggle that is lit
*/
export const DOCK = "phrase";

export const heard = (state, d) => {
	const next = new Map(state || []);
	if (d?.playing && d.looping) next.set(d.owner, { label: d.label || "", by: d.by ?? null, project: d.project ?? null });
	else next.delete(d?.owner);
	return next;
};
export const anyLoop = (state) => !!state?.size;
export const dockStop = (state) => {
	const own = state?.get(DOCK);
	if (own) return own.label;
	const other = [...(state?.values() || [])].at(-1);
	return other ? other.label : null;
};
export const toggleBy = (state) => state?.get(DOCK)?.by ?? null;

export const say = (detail) => typeof document !== "undefined" && document.dispatchEvent(new CustomEvent("player:state", { detail }));
