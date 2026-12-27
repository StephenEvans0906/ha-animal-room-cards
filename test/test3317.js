// R6 findings 30 and 35 (Leaflitter script copies and names): isoLog refuses How Many "0" on a Sold, Traded, Loss or Split
// ("How Many Must Be At Least 1", as the forms say) and still keeps a Count Update of 0; isopodAdd takes care targets only
// in AGENTS.md's shape ({moist: dry|medium|humid, t: [low, high]} 40-100 °F; "Humid" → humid, "70-80" → [70, 80]) and a
// guide id only when the guide has it; a bin name with no letter ("🐛", "½", "0") is refused by Split → New Bin, Add Species,
// Purchase → New Bin and isopodAdd. From Duet's d9L-voice.js, r6L-junk.js section 2 and d9L-junkbin.js.
const { app, tick, check, done, filesOf, P } = require("./r6leaf.js");
const LISTS = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }] };
(async () => {
  const a = await app({ files: filesOf(LISTS), freeColonies: 99 });
  const W = a.w, L = W.IsopodLogic, S = W.IsoScripts;
  const bin = { description: JSON.stringify({ id: "b1", count: 40 }), status: "needs_action" };
  for (const ev of ["Sold", "Traded", "Loss", "Split"]) {
    const r = L.isoLog(bin, { species: "Dairy Cow", event: ev, quantity: "0", pair: ev === "Split" ? "p1" : undefined }, { today: "2026-12-24" });
    check(!r.ok && r.error === "How Many Must Be At Least 1", `isoLog ${ev} of 0: ${r.error}`);
  }
  const c0 = L.isoLog(bin, { species: "Dairy Cow", event: "Count Update", quantity: "0" }, { today: "2026-12-24" });
  check(c0.ok && c0.entry.qty === 0 && c0.next.count === 0, "a Count Update of 0 is kept");
  // isopodAdd: targets and guide
  const lists = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
  const add = (data) => S.isopodAdd(lists(), { species: "Test Bin", ...data }, { today: "2026-12-24" });
  for (const [tgt, why] of [[{ t: [150, 200] }, "150-200"], [{ t: ["abc", 80] }, "abc"], [{ t: [80, 70] }, "reversed"], [{ moist: "soaking" }, "soaking"], ["humid", "a string"]]) {
    const r = add({ tgt }).result;
    check(!r.ok && /Temperatures Must Be|Moisture Must Be|Care Targets Must Be/.test(r.error), `isopodAdd tgt ${why}: ${r.error}`);
  }
  const ok = add({ tgt: { moist: "Humid", t: "70-80" } });
  check(ok.result.ok && JSON.stringify(P(ok.ops[0]).tgt) === '{"moist":"humid","t":[70,80]}', `"Humid" and "70-80" are saved in the one shape: ${JSON.stringify(P(ok.ops[0]).tgt)}`);
  const G = W.ARC.ISOGUIDE; if (G && G.ensure) G.ensure(); await tick(100);
  if (G && G.isLoaded && G.isLoaded()) {
    check(!add({ guide: "no-such-entry" }).result.ok, "a guide id the guide doesn't have is refused");
    check(add({ guide: "cubaris-rubber-ducky" }).result.ok, "a real guide id is kept");
  } else check(false, "the guide loads in the app");
  // a name with no letter
  for (const n of ["🐛", "½", "0"]) check(!S.isopodAdd(lists(), { species: n }, { today: "2026-12-24" }).result.ok, `isopodAdd refuses "${n}"`);
  for (const n of ["🐛", "½", "0"]) {
    const before = a.lists().tanks.length;
    const ok2 = await a.card._split(a.card._model().bins.find((b) => b.summary === "Dairy Cow"), "5", "\u0001new", n, "", "");
    check(!ok2 && /A Bin Name Needs A Letter/.test(a.toast()) && a.lists().tanks.length === before, `Split → New Bin "${n}": ${a.toast()}`);
  }
  const ok3 = await a.card._split(a.card._model().bins.find((b) => b.summary === "Dairy Cow"), "5", "\u0001new", "Dairy Cow B", "", "");
  check(ok3 !== false && a.lists().tanks.some((x) => x.summary === "Dairy Cow B"), `a name with a letter still splits: ${a.toast()}`);
  done("test3317");
})().catch((e) => { console.error(e); process.exit(1); });
