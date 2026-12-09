/* Icons from Lucide (lucide.dev, ISC license), inline SVG drawn in currentColor.
   Only the few we use, copied in: icon("menu") is an <svg> string, hidden from
   screen readers (the button around it carries the name). */
const ICONS = {
	menu: '<path d="M4 5h16"/> <path d="M4 12h16"/> <path d="M4 19h16"/>',
	search: '<path d="m21 21-4.34-4.34"/> <circle cx="11" cy="11" r="8"/>',
	settings: '<path d="M14 17H5"/> <path d="M19 7h-9"/> <circle cx="17" cy="17" r="3"/> <circle cx="7" cy="7" r="3"/>',
	down: '<path d="m6 9 6 6 6-6"/>',
	up: '<path d="m18 15-6-6-6 6"/>',
	left: '<path d="m15 18-6-6 6-6"/>',
	right: '<path d="m9 18 6-6-6-6"/>',
	minus: '<path d="M5 12h14"/>',
	plus: '<path d="M5 12h14"/> <path d="M12 5v14"/>',
	close: '<path d="M18 6 6 18"/> <path d="m6 6 12 12"/>',
	download: '<path d="M12 15V3"/> <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/> <path d="m7 10 5 5 5-5"/>',
	drum: '<path d="m2 2 8 8"/> <path d="m22 2-8 8"/> <ellipse cx="12" cy="9" rx="10" ry="5"/> <path d="M7 13.4v7.9"/> <path d="M12 14v8"/> <path d="M17 13.4v7.9"/> <path d="M2 9v8a10 5 0 0 0 20 0V9"/>',
	volume: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/> <path d="M16 9a5 5 0 0 1 0 6"/> <path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>',
	mute: '<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/> <line x1="22" x2="16" y1="9" y2="15"/> <line x1="16" x2="22" y1="9" y2="15"/>',
	more: '<circle cx="12" cy="12" r="1"/> <circle cx="19" cy="12" r="1"/> <circle cx="5" cy="12" r="1"/>',
	play: '<path d="M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"/>',
	piano: '<path d="M10 13v4"/> <path d="M14 13v4"/> <path d="M18 13v4"/> <path d="M2 13h20"/> <path d="M22 11.5A3.5 3.5 0 0 0 18.5 8a3.52 3.52 0 0 1-3.173-2A7 7 0 0 0 2 9v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2z"/> <path d="M6 13v4"/>',
	midi: '<rect width="20" height="16" x="2" y="4" rx="2"/> <path d="M6 8h4"/> <path d="M14 8h.01"/> <path d="M18 8h.01"/> <path d="M2 12h20"/> <path d="M6 12v4"/> <path d="M10 12v4"/> <path d="M14 12v4"/> <path d="M18 12v4"/>',
	keyboard: '<path d="M10 8h.01"/> <path d="M12 12h.01"/> <path d="M14 8h.01"/> <path d="M16 12h.01"/> <path d="M18 8h.01"/> <path d="M6 8h.01"/> <path d="M7 16h10"/> <path d="M8 12h.01"/> <rect width="20" height="16" x="2" y="4" rx="2"/>',
	screen: '<rect x="6" y="2" width="12" height="20" rx="2" ry="2"/> <path d="M12 18h.01"/>',
	link: '<path d="m11 6 1.5-1.5a5 5 0 0 1 8.415 3.51A5 5 0 0 1 19.5 11.5L18 13"/> <path d="m13 18-1.5 1.5a5 5 0 0 1-8.415-3.51A5 5 0 0 1 4.5 12.5L6 11"/> <path d="m9 15 6-6"/>',
	arpeggio: '<path d="M2 10v3"/> <path d="M6 6v11"/> <path d="M10 3v18"/> <path d="M14 8v7"/> <path d="M18 5v13"/> <path d="M22 10v3"/>',
	undo: '<path d="M9 14 4 9l5-5"/> <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
	star: '<path d="M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z"/>',
	favourites: '<path d="M11.035 7.69a1 1 0 0 1 1.909.024l.737 1.452a1 1 0 0 0 .737.535l1.634.256a1 1 0 0 1 .588 1.806l-1.172 1.168a1 1 0 0 0-.282.866l.259 1.613a1 1 0 0 1-1.541 1.134l-1.465-.75a1 1 0 0 0-.912 0l-1.465.75a1 1 0 0 1-1.539-1.133l.258-1.613a1 1 0 0 0-.282-.866l-1.156-1.153a1 1 0 0 1 .572-1.822l1.633-.256a1 1 0 0 0 .737-.535z"/> <rect x="3" y="3" width="18" height="18" rx="2"/>',
	trash: '<path d="M10 11v6"/> <path d="M14 11v6"/> <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/> <path d="M3 6h18"/> <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
	edit: '<path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/> <path d="M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z"/>',
	list: '<path d="M3 5h.01"/> <path d="M3 12h.01"/> <path d="M3 19h.01"/> <path d="M8 5h13"/> <path d="M8 12h13"/> <path d="M8 19h13"/>',
	record: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
	shorter: '<path d="M2 12h6"/> <path d="M22 12h-6"/> <path d="M12 2v20"/> <path d="m19 9-3 3 3 3"/> <path d="m5 15 3-3-3-3"/>',
	longer: '<path d="M16 12h6"/> <path d="M8 12H2"/> <path d="M12 2v20"/> <path d="m19 15 3-3-3-3"/> <path d="m5 9-3 3 3 3"/>',
	stop: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor"/>',
	share: '<path d="M12 2v13"/> <path d="m16 6-4-4-4 4"/> <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>',
	roll: '<path d="M3 6h8"/> <path d="M9 12h9"/> <path d="M4 18h6"/> <path d="M14 18h7"/>',
	fall: '<path d="M6 3v8"/> <path d="M12 8v8"/> <path d="M18 3v4"/> <path d="M3 20h18"/>',
	repeat: '<path d="m17 2 4 4-4 4"/> <path d="M3 11v-1a4 4 0 0 1 4-4h14"/> <path d="m7 22-4-4 4-4"/> <path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
};
export const icon = (name) =>
	`<svg data-icon="${name}" viewBox="0 0 24 24" width="1.25em" height="1.25em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[name] || ""}</svg>`;
export const ICON_NAMES = Object.keys(ICONS);
