// test6759 (Duet campaign 4, E14 #6 #8 #9, Leaflitter; #6 also Corkbark's one "Untick").
// #6: no screen says "Tick" or "Untick" (Check / Uncheck instead), and none says "WC".
// #8: Add A Colony's toast is one line of parts: "✅ Added Dairy Cow · Care And Targets From The Guide (Dairy Cow)".
// #9: the colony page's Log form has a label over each box (How Many, New Bin Name, Note, Date), not a placeholder only.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done, read } = require("./iso-boot.js");
(async () => {
  const files = ["cards/isopod-room-card.js", "apps/isopod/src/isoapp.js", "apps/isopod/src/isolayout.js", "apps/isopod/src/isotend.js", "apps/isopod/src/isobreed.js", "apps/isopod/src/isosell.js", "apps/reptile/www/rapp.js"];
  const hits = files.flatMap((f) => read(f).split("\n").map((l, i) => [f, i + 1, l]).filter(([, , l]) => !/^\s*\/\//.test(l) && /["`>][^"`<]*\b(Tick|Untick|untick)\b[^"`<]*["`<]/.test(l)).map(([f, n]) => `${f}:${n}`));
  check(!hits.length, `no "Tick" / "Untick" on a screen (${hits.join(", ")})`);
  const a = await L.boot({});
  const t = await L.addColony(a, { name: "Dairy Cow", count: 20, price: 60 });
  check(/^✅ Added Dairy Cow · \$60(\.00)? Counted As Spent · Care And Targets From The Guide \(Dairy Cow\)$/.test(t), `the add toast is one line of parts (${t})`);
  await L.open(a, "Dairy Cow"); a.put("#ev", "Split"); await tick(80);
  const lab = (id) => { const el = a.$(`#${id}`); const l = el && el.closest("label"); return l ? l.textContent.replace(/\s+/g, " ").trim() : ""; };
  check(lab("qty") === "How Many" && lab("fsplitnew") === "New Bin Name" && lab("fnote") === "Note (Optional)" && lab("fdate") === "Date", `Split's boxes each have a label (${["qty", "fsplitnew", "fnote", "fdate"].map(lab).join(" | ")})`);
  a.put("#fsplit", "\u0001new"); await tick(60);
  check(a.$("#fsplitnewl").style.display !== "none", "New Bin Name shows with ➕ New Bin");
  a.put("#ev", "Count Update"); await tick(80);
  check(lab("qty") === "New Count" && !lab("fsplitnew"), "Count Update's box is labelled New Count");
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6759");
})().catch((e) => { console.error(e); process.exit(1); });
