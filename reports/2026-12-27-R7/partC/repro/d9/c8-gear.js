// D9 part C: an animal's gear saved from the dashboard card ({name, kind, every, last}; kind uvb / heat / other, every
// null when not tracked) goes through Corkbark's Edit Animal saved without changes, then the card's Edit saved without
// changes. Corkbark drops `kind` and writes today's date as `last` on rows that had none; the card then reads the first
// row with no kind as a UVB bulb and gives it the 182-day default. Run: REPO=<checkout> node c8-gear.js (out/c8-gear.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const R = require("./card-rig.js");
const { item, seedStore, act, sleep } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const gear0 = [{ name: "Heat Lamp", kind: "heat", every: null, last: "2026-11-01" }, { name: "Mister Filter", kind: "other", every: 90 }, { name: "UVB Bulb", kind: "uvb", every: 365, last: "2026-06-01" }];
(async () => {
  say(`as the card saved it: ${JSON.stringify(gear0)}`);
  const T = await L.boot({ store: seedStore({ animals: [item("Kyle", { id: "kyle", name: "Kyle", species: "Veiled Chameleon", group: "lizard", feedDays: 3, acquired: "2026-01-01", added: "2026-01-01", gear: gear0, updated: 1, v: 1 }, "u-kyle")], settings: { pro: true } }) });
  await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "kyle" }); await act(T, "atab", { t: "overview" });
  say(`Corkbark before: ${(T.text("main").match(/Gear.*?(?=✏️|$)/) || [""])[0].slice(0, 300)}`);
  await act(T, "editanimal", { id: "kyle" }, 80); T.$('#sheethost [data-act="save"]').click(); await sleep(100);
  const g1 = JSON.parse(T.R.db.lists.animals[0].description).gear;
  say(`after Corkbark's Edit Animal → Save Changes (nothing typed): ${JSON.stringify(g1)}`);
  await act(T, "atab", { t: "overview" });
  say(`Corkbark after: ${(T.text("main").match(/Gear.*?(?=✏️|$)/) || [""])[0].slice(0, 300)}`);
  const h = R.make({ "todo.reptiles": [{ uid: "a1", summary: "Kyle", description: JSON.parse(T.R.db.lists.animals[0].description) }] }, { now: Date.parse("2026-12-24T22:00:00Z") });
  await h.ready(); await h.click("[data-open='a1']");
  say(`card popup: ${(h.modal().match(/Care.*?Log Something/) || [""])[0].slice(0, 300)}`);
  await h.click("#editbtn"); say(`card Edit form kinds: ${[0, 1, 2].map((i) => `${h.$(`ed_gname_${i}`).value}=${h.$(`ed_gkind_${i}`).value}`).join(", ")}`);
  await h.click("#edsave", 40);
  const g2 = JSON.parse(h.data["todo.reptiles"][0].description).gear;
  say(`after the card's Edit → Save (nothing typed): ${JSON.stringify(g2)} · toast ${h.last()}`);
  await h.click("[data-open='a1']"); say(`card popup now: ${(h.modal().match(/Care.*?Log Something/) || [""])[0].slice(0, 300)}`);
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c8-gear.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
