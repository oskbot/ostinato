/*
  What you did in the studio, said once on document, for lessons to wait on:
  studio:do { action, ... }  action: "loop" (a loop started), "layer" (one added),
  "track" (a track with notes; drums: true for a kit), "play" (every track playing back; tracks: n),
  "share" (a link), "save-midi", "save-audio".
  <quest-item type="studio" do="…"> listens (quest-list.js); nothing else depends on it.
*/
export const studio = (action, detail = {}) => document.dispatchEvent(new CustomEvent("studio:do", { detail: { action, ...detail } }));
