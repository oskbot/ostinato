import { error } from "@sveltejs/kit";
import { SCALES, scaleById } from "#lib/music/scales.js";

export const prerender = true;
export const entries = () => SCALES.map((s) => ({ slug: s.id }));
export const load = ({ params }) => {
	if (!scaleById(params.slug)) error(404, "No such scale");
	return { slug: params.slug };
};
