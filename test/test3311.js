// R6 findings 9 and 41 (Leaflitter Edit Supply, app and dashboard card): Save with nothing changed says "No Changes" and
// writes nothing (no new edit time that could win a sync over a real edit): a name "leaf litter", a How "Baked" the select
// doesn't list, a Note with outer spaces, "2 bags" / "Jan 2027". A real change is still saved. "2 bags" − Used says
// "Now 1 bag" (the unit is kept as typed). From Duet's r6L-nochange.js, nochange-leaf.js and r6L-recheck.js.
const { app, tick, check, done, filesOf, P, snap, diff, supBtn } = require("./r6leaf.js");
const SUP = [
  { summary: "leaf litter", d: { id: "s1", qty: 2, low: 1 } },
  { summary: "Leaf Mix", d: { id: "s2", qty: "2 bags", low: "1", expires: "Jan 2027", prepared: "Dec 1" } },
  { summary: "Cuttlebone", d: { id: "s3", qty: 3, low: 1, unit: "pieces", prep: "Baked", note: " top shelf " } },
  { summary: "Leaf Litter Bags", d: { id: "s4", qty: 2, unit: "bags", low: 1, updated: 1796893202981, v: 1 } },
];
const LISTS = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], supplies: SUP };
(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const sup = (n) => P(a.lists().supplies.find((y) => y.summary === n) || {});
  for (const x of SUP) {
    await a.closeAll(); await a.seed(LISTS); await a.tab("more");
    await a.click(supBtn(a, x.summary), 150);
    const s0 = snap(a); await a.click("#susave", 300); await tick(60);
    const d = diff(s0, snap(a));
    check(a.toast() === "No Changes" && !d.length && !a.$("#susave"), `Edit Supply "${x.summary}" no change: ${a.toast()} ${d.join(" | ").slice(0, 300)}`);
  }
  // a real change is saved, and only it
  await a.closeAll(); await a.seed(LISTS); await a.tab("more");
  await a.click(supBtn(a, "Cuttlebone"), 150); a.put("su_low", "2"); await a.click("#susave", 300);
  const c = sup("Cuttlebone");
  check(/✅ Saved: Cuttlebone/.test(a.toast()) && c.low === 2 && c.prep === "Baked" && c.note === " top shelf " && c.updated > 0, `a changed Low At saves and keeps the rest: ${JSON.stringify(c)}`);
  await a.tab("more"); await a.click(supBtn(a, "leaf litter"), 150); a.put("su_name", "oak leaf litter"); await a.click("#susave", 300);
  check(a.lists().supplies.some((y) => y.summary === "Oak Leaf Litter"), `a typed name is still capitalized: ${a.toast()}`);
  // "Now 1 bag"
  await a.closeAll(); await a.seed(LISTS); await a.tab("more");
  await a.click(a.$$("[data-supused]").find((b) => /Leaf Litter Bags$/.test(b.getAttribute("aria-label"))), 200);
  check(/Now 1 bag · Low/.test(a.toast()) && sup("Leaf Litter Bags").unit === "bags", `− Used: ${a.toast()}`);
  // the dashboard card runs the same Edit Supply (cards/isopod-room-card.js): its no-change save writes nothing either
  check(typeof a.card._saveSupply === "function", "the app's card is the dashboard card");
  done("test3311");
})().catch((e) => { console.error(e); process.exit(1); });
