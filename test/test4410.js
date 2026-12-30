// test4410 (declutter, Dec 29 2026; docs/design/declutter/): Corkbark with the shared look.
// - a late feed reads short in a list row and on Today ("Feed Overdue 7d", one line beside Fed / Refused), the long form
//   ("Feed Overdue Since Dec 17") kept for a screen reader; "1d" for yesterday
// - no + Log on Today (it is for checking off; it covered the last row)
// - the animal page says each fact once: no status line under the hero (the Feeding tile says it), the Feeding tile has the
//   plain schedule and the Enclosure rows don't repeat Feeding / Feeder; a retained shed is in the Last Shed tile with its
//   advice, not again as a banner or in the Sheds card
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
const log = (id, d) => it(`u-${id}`, "x", { id, sortKey: Date.parse(`${d.date}T15:00:00Z`), ...d });
const store = () => ({
  "reptileroom/animals.json": J([
    it("u-rex", "Rex", { id: "rex", species: "Ball Python", group: "snake", feedDays: 7, prey: "Small Rat", acquired: "2025-01-01", added: "2025-01-01" }),
    it("u-bo", "Bo", { id: "bo", species: "Corn Snake", group: "snake", feedDays: 7, prey: "Pinky", acquired: "2025-01-01", added: "2025-01-01" }),
  ]),
  "reptileroom/log.json": J([
    log("l1", { type: "feed", animalId: "rex", date: "2026-12-10", prey: "Small Rat" }),
    log("l2", { type: "feed", animalId: "bo", date: "2026-12-16", prey: "Pinky" }),
    log("l3", { type: "shed", animalId: "rex", date: "2026-12-21", quality: "retained" }),
  ]),
  "reptileroom/settings.json": J({ pro: true }),
});
(async () => {
  const T = await boot(store());
  const { R, $, $$ } = T;
  // the Animals list: short on screen, long for a screen reader
  R.ui.tab = "animals"; R.ui.animal = null; R.render(); await sleep(30);
  const row = (n) => $$(".acard").find((e) => e.querySelector(".k-row-t").textContent.startsWith(n));
  const sub = (e) => e.querySelector(".ast");
  const shown = (e) => [...e.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains("vh"))).map((n) => n.textContent).join("").trim();
  assert.strictEqual(shown(sub(row("Rex"))), "Feed Overdue 7d", shown(sub(row("Rex"))));
  assert.strictEqual(sub(row("Rex")).querySelector(".vh").textContent, "Feed Overdue Since Dec 17", "the long form for a screen reader");
  assert.strictEqual(shown(sub(row("Bo"))), "Feed Overdue 1d", "yesterday: 1d");
  assert.ok(/\blate\b/.test(sub(row("Rex")).className), "still red");
  // Today: the same short line, no + Log
  R.ui.tab = "today"; R.render(); await sleep(30);
  const trow = $$(".trow").find((e) => (e.querySelector(".tn") || {}).textContent === "Rex");
  assert.ok(trow, "Rex on Today");
  assert.strictEqual(shown(trow.querySelector(".tx")), "Feed Overdue 7d · Small Rat", "the prey after it (corkfix)");
  assert.ok(/Feed Overdue Since Dec 17/.test(trow.querySelector(".tx .vh").textContent));
  assert.ok(!$(".k-fab"), "no + Log on Today");
  // the animal page
  R.ui.tab = "animals"; R.ui.animal = "rex"; R.ui.atab = "overview"; R.render(); await sleep(30);
  assert.ok(!$(".k-hero .k-hero-st"), "no status line under the hero: the Feeding tile says it");
  const tile = (l) => $$(".k-tile").find((t) => t.querySelector(".k-tile-l").textContent.trim() === l);
  const feed = tile("Feeding"), shed = tile("Last Shed");
  assert.ok(feed && /Overdue 7d/.test(feed.textContent) && /Every 7 Days/.test(feed.textContent), feed && feed.textContent);
  const keys = $$(".apage .kv > span:nth-child(odd)").map((e) => e.textContent.trim());
  assert.ok(!keys.includes("Feeding") && !keys.includes("Feeder") && !keys.includes("Last Fed"), `no feeding rows again: ${J(keys)}`);
  assert.ok(shed && /Retained Shed: Check Eye Caps And Tail Tip/.test(shed.textContent) && /\bwarn\b/.test(shed.className), shed && shed.textContent);
  const page = $(".apage").textContent;
  assert.strictEqual(page.split("Retained Shed").length - 1, 1, "the retained shed said once");
  assert.ok(!keys.includes("Flag") && !keys.includes("Last Shed"), `the Sheds card keeps the average and dates only: ${J(keys)}`);
  console.log("test4410 ok: Corkbark short late lines, no + Log on Today, each fact once on the animal page");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
