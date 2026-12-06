import fs from "fs";
const src = fs.readFileSync(process.argv[2], "utf8");
const common = src.slice(src.indexOf("(defconst modus-themes-common-palette-mappings"), src.indexOf("(defconst modus-themes-operandi-palette"));
const names = ["operandi","operandi-tinted","operandi-deuteranopia","operandi-tritanopia","vivendi","vivendi-tinted","vivendi-deuteranopia","vivendi-tritanopia"];
const out = {};
for (const n of names) {
  const start = src.indexOf(`(defconst modus-themes-${n}-palette\n`);
  const end = src.indexOf("modus-themes-common-palette-mappings)", start);
  const body = src.slice(start, end) + common;
  const map = {};
  for (const m of body.matchAll(/\(([a-z0-9-]+)\s+("#[0-9a-f]{6}"|[a-z0-9-]+)\)/g)) if (!(m[1] in map)) map[m[1]] = m[2].replace(/"/g, "");
  const get = (k, d = 0) => { const v = map[k]; return !v || d > 9 ? undefined : v.startsWith("#") ? v : get(v, d + 1); };
  out[n] = Object.fromEntries(["bg-main","bg-dim","bg-inactive","bg-active","border","fg-main","fg-dim","fg-link","fg-link-visited","prose-done","err","warning","bg-search-current","bg-yellow-intense","bg-blue-intense","bg-cyan-intense","bg-red-intense","yellow-intense","yellow-warmer","blue","cyan","bg-completion"].map((k) => [k, get(k)]));
}
console.log(JSON.stringify(out, null, 1));
