// The app icons in static/icons/, drawn from static/favicon.svg on the light paper colour
// (headless Chrome renders, screenshots save). Run again after the favicon changes:
//   node tools/icons.mjs
// "any" icons keep the drawing large; maskable ones and apple-touch-icon keep it inside
// the middle 70%, the part every launcher shape leaves uncut.
import fs from "node:fs";
import { chrome } from "./chrome.mjs";

const root = new URL("..", import.meta.url).pathname;
const svg = fs.readFileSync(`${root}static/favicon.svg`, "base64");
const ICONS = [
	["icon-192.png", 192, 1],
	["icon-512.png", 512, 1],
	["maskable-512.png", 512, 0.7],
	["apple-touch-icon.png", 180, 0.8],
];
fs.mkdirSync(`${root}static/icons`, { recursive: true });
const browser = await chrome();
try {
	const { send } = await browser.tab();
	await send("Page.enable");
	for (const [name, size, part] of ICONS) {
		await send("Emulation.setDeviceMetricsOverride", { width: size, height: size, deviceScaleFactor: 1, mobile: false });
		const html = `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:#f4f4f2"><img src="data:image/svg+xml;base64,${svg}" style="width:${size * part}px;height:${size * part}px">`;
		await send("Page.navigate", { url: "data:text/html;base64," + Buffer.from(html).toString("base64") });
		await new Promise((r) => setTimeout(r, 300));
		const { data } = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: size, height: size, scale: 1 } }).then((d) => d.result);
		fs.writeFileSync(`${root}static/icons/${name}`, Buffer.from(data, "base64"));
		console.log(`static/icons/${name}`);
	}
} finally {
	await browser.close();
}
