/*
  Auto-discovers every plugin under src/lib/plugins/<role>/<id>/index.js.
  In Vite builds, import.meta.glob eagerly imports every plugin folder;
  deleting a folder removes it cleanly without editing any host file.
*/
if (typeof import.meta.glob === "function") {
	import.meta.glob("./*/*/index.js", { eager: true });
}
