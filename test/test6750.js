// test6750 (Duet campaign 4, E9 #1): on Leaflitter Free, springtail cultures never count toward the 5 colonies on any
// route: Colony Tools › Add Several Bins with Kind Springtails, Split Into Several Bins from a culture, and Purchase ›
// ➕ New Bin of "Silver Springtails" (which now starts a springtail culture, not an isopod colony). An isopod purchase
// at 5 is still refused. Add Several Bins' "free version" line hides while Kind is Springtails.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ pro: false });
  for (const n of ["Rubber Ducky", "Dairy Cow", "Powder Orange", "Zebra", "Cubaris Murina"]) await L.addColony(a, { name: n, guidePick: false });
  await L.addColony(a, { name: "Pink Springtails", kind: "springtail", count: 40 });
  const P = a.w.IsoPro, sr = a.sr(), S = (id) => sr.getElementById(id);
  check(!P.active && P.activeCount() === 5 && a.bins().length === 6, `setup: Free, 5 counted, plus a culture (${P.activeCount()}, ${a.bins().map((b) => b.name)})`);
  const kids = () => a.bins().filter((b) => /Springtails/.test(b.name));
  // Add Several Bins
  await a.tab("colonies"); await a.click('[data-isotool="tools"]', 120); await a.click('#isotoolov [data-isotool="bulk"]', 120);
  check(!!S("bk_go") && S("bk_free") && !S("bk_free").hidden, "Add Several Bins opens with its free version line");
  a.put("#bk_kind", "springtail"); await tick(40);
  check(S("bk_free").hidden, "Kind Springtails hides the free version line (cultures don't count)");
  a.put("#bk_sp", "White Springtails"); a.put("#bk_n", "3"); await a.click("#bk_go", 600);
  const white = a.bins().filter((b) => /White Springtails/.test(b.name));
  check(white.length === 3 && white.every((b) => b.d.kind === "springtail") && P.activeCount() === 5, `3 White Springtails cultures made at 5 (${white.length}; ${a.toast()})`);
  await L.closeAll(a);
  // Split Into Several Bins, from the culture
  const before = a.bins().filter((b) => /Pink Springtails/.test(b.name)).length;
  await a.tab("colonies"); await a.click('[data-isotool="tools"]', 120); await a.click('#isotoolov [data-isotool="split"]', 150);
  check(!!S("sp_go"), "Split Into Several Bins opens");
  a.put("#sp_from", "Pink Springtails"); await tick(80); a.put("#sp_n", "2"); a.put("#sp_each", "5"); await a.click("#sp_go", 600);
  const pink = a.bins().filter((b) => /Pink Springtails/.test(b.name));
  check(pink.length === before + 2 && P.activeCount() === 5, `the culture split into 2 more at 5 (${before} → ${pink.length}; ${a.toast()})`);
  await L.closeAll(a);
  // Purchase › New Bin
  const c = a.card();
  const r1 = await c._buyNewBin({ what: "Spanish Orange", price: 25, qty: 10, note: "", date: "", seller: "", platform: "" }); await tick(200);
  check(!r1 && !a.bins().some((b) => b.name === "Spanish Orange") && P.activeCount() === 5, `an isopod purchase into a New Bin at 5 is still refused (${a.toast()})`);
  const r2 = await c._buyNewBin({ what: "Silver Springtails", price: 12, qty: 1, note: "", date: "", seller: "", platform: "" }); await tick(300);
  const silver = a.bins().find((b) => b.name === "Silver Springtails");
  check(r2 && silver && silver.d.kind === "springtail" && silver.d.care && P.activeCount() === 5, `a springtail purchase makes a culture at 5 (${silver && silver.d.kind}; ${a.toast()})`);
  check(!/Care Research Is Running/.test(a.toast()), "its toast doesn't say isopod care research is running");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6750");
})().catch((e) => { console.error(e); process.exit(1); });
