import test from "ava";
import en from "../src/lib/i18n/en.json" with { type: "json" };
import de from "../src/lib/i18n/de.json" with { type: "json" };
import fr from "../src/lib/i18n/fr.json" with { type: "json" };

// every word of the interface in every language: none missing, none left over
for (const [lang, strings] of Object.entries({ de, fr })) {
	test(`${lang}.json has exactly the keys of en.json`, (t) => {
		t.deepEqual(Object.keys(strings).sort(), Object.keys(en).sort());
	});
	test(`${lang}.json keeps every {placeholder} of en.json`, (t) => {
		const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
		for (const k of Object.keys(en)) if (k in strings) t.deepEqual(vars(strings[k]), vars(en[k]), k);
	});
}
