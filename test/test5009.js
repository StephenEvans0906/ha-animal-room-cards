// test5009 (Dec 29 2026): cut-off text on the Home Assistant dashboard versions (layout: "app" cards, what dist/app-look.js
// draws): the Fish Room, Reptile Room and Isopod Grove cards with the same worst-case made-up data as test5000-test5008,
// their five tabs and the first item's page and tabs, at 320 and 800 px and at 412 px with 200% text: nothing cut off.
require("./cutoff-rig").runDash(5009).catch((e) => { console.error(e); process.exit(1); });
