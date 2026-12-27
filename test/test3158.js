// D9 blocker 1, livestock (test3158): an old count that isn't a plain number ("12 adults", "lots") is kept as saved when an
// Edit Tank save leaves its box alone, and no Count entry is logged for it; a count typed in the box is saved and logged.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
(async () => {
  const ls = [{ name: "Ember Tetras", count: null }, { name: "Cherry Shrimp", count: "12" }, { name: "Otos", count: "lots" }, { name: "Nerites", count: "12 adults" }];
  const h = await boot({ files: { "fishroom/tanks.json": J([{ uid: "u-lv", summary: "Old Rows", status: "needs_action", description: J({ id: "lv", name: "Old Rows", group: "Fish", wcDays: 7, livestock: ls, started: "2026-11-01", updated: 1, v: 1 }) }]) } });
  const { card, R } = h;
  const t = () => card()._model().tanks[0], raw = () => h.recs("tanks")[0].d;
  const open = async () => { card()._state.editing = null; await h.render(); Object.assign(card()._state, { open: t().uid, editing: t().uid, modal: null }); await h.render(); };
  await open(); await h.tap("#edsave", 300);
  assert.strictEqual(h.toast(), "No Changes");
  await open(); R("#ed_wcDays").value = "5"; await h.tap("#edsave", 300);
  assert.match(h.toast(), /✅ Saved/);
  assert.strictEqual(J(raw().livestock.map((x) => [x.name, x.count])), J(ls.map((x) => [x.name, x.count])), "counts as saved");
  assert.strictEqual(h.recs("log").filter((x) => x.d.type === "count").length, 0, "no Count entries");
  await open();
  h.RA("#rows_ls .erow").find((x) => x.querySelector(".r-name").value === "Nerites").querySelector(".r-count").value = "9";
  await h.tap("#edsave", 300);
  assert.strictEqual(raw().livestock.find((x) => x.name === "Nerites").count, 9);
  assert.strictEqual(raw().livestock.find((x) => x.name === "Otos").count, "lots");
  assert.strictEqual(J(h.recs("log").filter((x) => x.d.type === "count").map((x) => [x.d.what, x.d.count])), J([["Nerites", 9]]));
  console.log("test3158 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
