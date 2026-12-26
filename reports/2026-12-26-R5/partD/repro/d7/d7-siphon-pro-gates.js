// D7: Siphon's Pro gates in the code against what the store texts, the website and the in-app Pro sheet promise.
// Part 1 (static): every _getPro("<why>") / Pro check in the code, with file:line, and whether each text names it as Pro.
// Part 2 (live): Siphon Free in jsdom (test/app-boot.js): Automatic Doses opens the Pro sheet instead of its form.
// Run: REPO=<checkout> node d7-siphon-pro-gates.js
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/r5wD";
const rd = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const strip = (s) => s.replace(/<style[\s\S]*?<\/style>|<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const TEXTS = {
  "Play listing (store/listing.md)": rd("store/listing.md").split("## Graphics")[0],
  "iPhone listing (store/ios/listing.md)": rd("store/ios/listing.md"),
  "Website (site/index.html)": strip(rd("site/index.html")),
  "Help page (site/help/index.html)": strip(rd("site/help/index.html")),
  "In-app Pro sheet (app/www/index.html #prosheet)": strip(rd("app/www/index.html").split('id="prosheet"')[1] || "").slice(0, 4000),
};
// each gate: where the code checks it, and words that would name it in a text
const GATES = [
  { gate: "Automatic Doses (set up / change)", code: [["cards/animal-room-cards.js", /_getPro\("autodose"\)/]], words: /automatic dos|dosing pump/i },
  { gate: "Health Log: Loss Rate and chart", code: [["cards/animal-room-cards.js", /_getPro\("losses"\)/]], words: /loss rate/i },
  { gate: "Breeding: Colony Growth", code: [["app/www/breeding.js", /_getPro\("breeding"\)/]], words: /colony growth/i },
  { gate: "Stocking Planner: more than 1 plan", code: [["app/www/planner.js", /_getPro\("plans"\)/]], words: /stocking planner|plan a tank|plan additions|more than 1 stocking plan/i },
  { gate: "Graph Overlays", code: [["cards/animal-room-cards.js", /_getPro\("overlay"\)/]], words: /overlay/i },
  { gate: "ICP lab results import", code: [["app/www/app.js", /an\.icp && !limitOff\(\)/], ["app/www/app.js", /ICP lab results come in with Siphon Pro/]], words: /\bICP\b/ },
  { gate: "Log Today's tasks on Today", code: [["cards/animal-room-cards.js", /todaypro/]], words: /right on today|on today \(tap|today's tasks right|tasks on the widget and today|on the widget and today/i },
  { gate: "Will It Fit? across all tanks", code: [["cards/animal-room-cards.js", /_getPro\("fit"\)/]], words: /across all your tanks/i },
  { gate: "Tank Journal", code: [["cards/animal-room-cards.js", /_getPro\("journal"\)/], ["app/www/app.js", /journal/]], words: /tank journal/i },
  { gate: "Past years in Money", code: [["cards/animal-room-cards.js", /_getPro\("years"\)/]], words: /past years/i },
  { gate: "Logging from the widget", code: [["cards/animal-room-cards.js", /_getPro\("widget"\)/]], words: /from the widget|from your home screen widget|from the widgets/i },
  { gate: "Hide Made With Siphon mark", code: [["cards/animal-room-cards.js", /_getPro\("share"\)/]], words: /made with siphon/i },
];
const lineOf = (file, re) => { const L = rd(file).split("\n"); const i = L.findIndex((l) => re.test(l)); return i < 0 ? null : `${file}:${i + 1}`; };
console.log("Part 1: Siphon Pro gates in the code, and which texts name them as Pro (✓ named, – not named)\n");
const names = Object.keys(TEXTS);
console.log(names.map((n, i) => `  [${i + 1}] ${n}`).join("\n") + "\n");
for (const g of GATES) {
  const where = g.code.map(([f, re]) => lineOf(f, re)).filter(Boolean).join(", ") || "(no gate found)";
  const marks = names.map((n) => (g.words.test(TEXTS[n]) ? "✓" : "–")).join(" ");
  console.log(`  ${marks}  ${g.gate}  (${where})`);
}
// promises that say "free" where the code gates
const promises = [
  ["Play listing (store/listing.md)", /Import water tests[^\n]*free\)/],
  ["iPhone listing (store/ios/listing.md)", /Import water tests[^\n]*free\)/],
  ["iPhone listing (store/ios/listing.md)", /every other screen works without Pro/],
  ["Website (site/index.html)", /Import from a spreadsheet or another app \| ✓|Import from a spreadsheet or another app ✓ Included ✓ Included/],
];
console.log("\nPromises of 'free' next to a Pro gate:");
for (const [n, re] of promises) { const m = TEXTS[n].match(re); console.log(`  ${n}: ${m ? JSON.stringify(m[0].slice(0, 160)) : "(not found)"}`); }

// R5 (r5D): planner and Today word lists widened for the new listing wording ("more than 1 Stocking Plan",
// "logging tasks on the widget and Today"); ICP check also looks for the old refusal text; prints the new #prowhy line.
// Part 2: live
(async () => {
  const { boot } = require(path.join(REPO, "test/app-boot.js"));
  const h = await boot({ pro: false });
  const reasons = []; const c = h.card(); const orig = c._getPro.bind(c); c._getPro = (why) => { reasons.push(why); return orig(why); };
  await h.send("fish_tank_update", { add: true, tank: "Reef", changes: { group: "Fish", size: "40 gal", volume: 40, volumeUnit: "gal" } });
  await h.tick(80);
  const t = h.recs("tanks")[0];
  c._state.open = t.uid; c._state.modal = null; c._render(); await h.tick(60);
  let btn = h.R(`[data-adopen]`);
  if (!btn) { for (const tb of h.RA("[data-ttab]")) { tb.click(); await h.tick(40); btn = h.R("[data-adopen]"); if (btn) break; } }
  console.log(`\nPart 2: Siphon Free (SiphonPro.active false), a tank page: Automatic Doses link ${btn ? JSON.stringify(btn.textContent.trim()) : "(not found on any tab)"}`);
  if (btn) { btn.click(); await h.tick(80); } else { console.log("  (the link shows only once the tank has Regular Doses or a dose from a bottle; calling its tap handler _adOpen directly)"); c._adOpen(t.uid); await h.tick(80); }
  const sheet = h.$("prosheet"); console.log(`  Pro sheet shown: ${!!sheet && !sheet.classList.contains("hidden")}`);
  const why = h.$("prowhy"); console.log(`  Pro sheet why line (R5): ${why ? JSON.stringify(why.classList.contains("hidden") ? "(hidden)" : why.textContent) : "(no #prowhy)"}`);
  console.log(`  tap → modal ${JSON.stringify(c._state.modal)}, Pro asked for: ${JSON.stringify(reasons)}`);
  process.exit(0);
})().catch((e) => { console.log("CRASH", e && e.stack); process.exit(1); });
