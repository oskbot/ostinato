import { error } from "@sveltejs/kit";
import { NOTES, noteById } from "#lib/music/notes.js";

export const prerender = true;
export const entries = () => NOTES.map((n) => ({ note: n.id }));
export const load = ({ params }) => {
	if (!noteById(params.note)) error(404, "No such note");
	return { note: params.note };
};
