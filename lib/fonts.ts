import { Climate_Crisis, Cormorant, Golos_Text, Kurale, Literata, Oranienbaum, Sofia_Sans_Extra_Condensed } from "next/font/google";

/* Every face here has the cyrillic-ext set, so Ө and Ү are drawn, not borrowed. */
const display = Oranienbaum({ weight: "400", subsets: ["cyrillic", "cyrillic-ext"], variable: "--f-display", display: "swap" });
const ui = Golos_Text({ subsets: ["cyrillic", "cyrillic-ext"], variable: "--f-ui", display: "swap" });
const body = Literata({ subsets: ["cyrillic", "cyrillic-ext"], style: ["normal", "italic"], variable: "--f-body", display: "swap", preload: false });
const horio = Sofia_Sans_Extra_Condensed({ weight: ["800"], subsets: ["cyrillic", "cyrillic-ext"], variable: "--f-horio", display: "swap", preload: false });
const hoyor = Cormorant({ weight: ["500"], subsets: ["cyrillic", "cyrillic-ext"], variable: "--f-hoyor", display: "swap", preload: false });
const gerlee = Kurale({ weight: "400", subsets: ["cyrillic", "cyrillic-ext"], variable: "--f-gerlee", display: "swap", preload: false });
/* Ice that melts along its YEAR axis. */
const us = Climate_Crisis({ axes: ["YEAR"], subsets: ["cyrillic", "cyrillic-ext"], variable: "--f-us", display: "swap", preload: false });

export const fontVars = [display, ui, body, horio, hoyor, gerlee, us].map((f) => f.variable).join(" ");
