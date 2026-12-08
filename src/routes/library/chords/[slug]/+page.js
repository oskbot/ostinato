import { error } from "@sveltejs/kit";
import { chords } from "#lib/music/library.js";
import { KINDS, kindById } from "#lib/music/kinds.js";

// a chord (Am, Dbmaj7, Fsharpm7) or a kind (major-seventh): kind ids are lowercase words, chord slugs start with a capital
export const prerender = true;
export const entries = () => [...KINDS.map((k) => ({ slug: k.id })), ...chords.map((c) => ({ slug: c.slug }))];
export const load = ({ params }) => {
	if (kindById(params.slug)) return { kind: params.slug };
	if (!chords.some((c) => c.slug === params.slug)) error(404, "No such chord");
	return { slug: params.slug };
};
