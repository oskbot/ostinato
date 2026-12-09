import { error, redirect } from "@sveltejs/kit";
import { resolve } from "$app/paths";
import { pages, loadPage } from "#lib/content.js";
import { MOVED } from "#lib/stages.js";

export const prerender = true;

// a moved step's old address is prerendered too: a static page that sends you on
export const entries = () => [...pages.map((p) => ({ path: p.path })), ...Object.keys(MOVED).map((path) => ({ path }))];

export const load = async ({ params, data }) => {
	if (MOVED[params.path]) redirect(308, resolve(`/${MOVED[params.path]}`));
	const mod = await loadPage(params.path);
	if (!mod) error(404, "No such page");
	return { component: mod.default, metadata: mod.metadata || {}, path: params.path, toc: data?.toc || [] };
};
