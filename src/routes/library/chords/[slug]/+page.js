import { error } from "@sveltejs/kit";
import { chords, chordBySlug } from "#lib/music/library.js";

export const prerender = true;
export const entries = () => chords.map((c) => ({ slug: c.slug }));
export const load = ({ params }) => {
	const chord = chordBySlug(params.slug);
	if (!chord) error(404, "No such chord");
	return { slug: params.slug };
};
