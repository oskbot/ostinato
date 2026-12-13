import { error } from "@sveltejs/kit";
import { RHYTHMS, rhythmById } from "#lib/music/rhythm.js";

export const prerender = true;
export const entries = () => RHYTHMS.map((r) => ({ slug: r.id }));
export const load = ({ params }) => {
	if (!rhythmById(params.slug)) error(404, "No such rhythm");
	return { slug: params.slug };
};
