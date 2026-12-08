import { error } from "@sveltejs/kit";
import { pages, loadPage } from "#lib/content.js";

export const prerender = true;

export const entries = () => pages.map((p) => ({ path: p.path }));

export const load = async ({ params, data }) => {
	const mod = await loadPage(params.path);
	if (!mod) error(404, "No such page");
	return { component: mod.default, metadata: mod.metadata || {}, path: params.path, toc: data?.toc || [] };
};
