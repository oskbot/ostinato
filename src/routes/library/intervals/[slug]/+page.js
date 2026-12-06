import { error } from "@sveltejs/kit";
import { INTERVALS, intervalById } from "#lib/music/intervals.js";

export const prerender = true;
export const entries = () => INTERVALS.map((i) => ({ slug: i.id }));
export const load = ({ params }) => {
	if (!intervalById(params.slug)) error(404, "No such interval");
	return { slug: params.slug };
};
