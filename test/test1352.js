// Leaflitter Could Split Soon (test1352): a calm chip on the colony page when its count has at least doubled over its own
// last ~3 months and is big enough (100 isopods, 300 springtails), with the reason; hidden with sparse data (one count,
// under a month between counts, the newest count over 3 months old), below the size, or growing slowly; never from the guide.
const { boot, check, done } = require("./iso-boot.js");
const { seed } = require("./test1350.js");

(async () => {
  const t = await boot();
  const { w } = t, X = w.ARC.ISOCHARTS, T = "2026-12-24";
  const S = (counts, cur) => { const ents = counts.map(([date, qty], i) => ({ d: { event: i ? "Count Update" : "Added", date, qty: String(qty) } })); return X.series(ents, { added: counts[0][0], count: cur != null ? cur : counts[counts.length - 1][1] }, T); };
  const h = (counts, spring) => X.splitHint(S(counts), T, spring);
  const yes = h([["2026-09-01", 60], ["2026-12-01", 150]]);
  check(!!yes && yes.base === 60 && yes.now === 150 && yes.why === "Up from about 60 to about 150 since Sep 1", `doubled in 3 months: ${yes && yes.why}`);
  check(!h([["2026-12-01", 150]]), "one count: hidden");
  check(!h([["2026-11-20", 40], ["2026-12-10", 150]]), "under a month between counts: hidden");
  check(!h([["2026-05-01", 40], ["2026-09-01", 150]]), "newest count over 3 months old: hidden");
  check(!h([["2026-09-01", 30], ["2026-12-01", 80]]), "under 100: hidden");
  check(!h([["2026-09-01", 100], ["2026-12-01", 180]]), "less than doubled: hidden");
  check(!h([["2026-09-01", 5], ["2026-12-01", 200]]), "a tiny start (under 10) isn't a level to judge from");
  check(!h([["2026-09-01", 100], ["2026-12-01", 250]], true) && !!h([["2026-09-01", 150], ["2026-12-01", 400]], true), "springtails: 300 and up");
  // its own recent level: the count ~3 months before the newest, not the first ever
  check(!h([["2025-01-01", 10], ["2026-09-01", 100], ["2026-12-01", 160]]), "against the last 3 months, not the start");
  // on the page
  await seed(t, [["isopod_add", { species: "Zebra", count: "60" }, "2026-09-01"], ["isopod_log", { species: "Zebra", event: "Count Update", quantity: "150" }, "2026-12-01"], ["isopod_add", { species: "Panda", count: "60" }, "2026-09-01"], ["isopod_log", { species: "Panda", event: "Count Update", quantity: "80" }, "2026-12-01"]]);
  await t.click('[data-open="Zebra"]');
  const chip = t.$(".isoch-chip");
  check(!!chip && /Could Split Soon/.test(chip.textContent) && /Up from about 60 to about 150 since Sep 1/.test(chip.textContent), `the chip with its reason: ${chip && chip.textContent}`);
  await t.click("#close");
  await t.click('[data-open="Panda"]');
  check(!t.$(".isoch-chip"), "no chip when it isn't growing that fast");
  check(!/split/i.test(w.ARC.ISOCHARTS.splitHint.toString().match(/guide|tgt|care/) || ""), "the hint reads no guide data");
  done("test1352");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
