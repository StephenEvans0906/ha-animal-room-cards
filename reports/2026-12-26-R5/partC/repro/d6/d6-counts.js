// D6 Leaflitter: counts and splits. Each step prints the counts it expects and what the app has.
//   REPO=<checkout> node d6-counts.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return {}; } };
const bad = [];
const line = (ok, what, d) => { const l = `${ok ? "ok  " : "FAIL"} ${what}${d ? ` :: ${d}` : ""}`; if (!ok) bad.push(l); console.log(l); };
(async () => {
  const t = await boot({ freeColonies: 50 });
  const { w } = t, card = t.card;
  await seed(t, [
    ["isopod_add", { species: "Dairy Cow", count: "100" }, "2026-12-01"],
    ["isopod_add", { species: "Range Bin", count: "20-30" }, "2026-12-01"],
    ["isopod_add", { species: "Lots Bin", count: "lots" }, "2026-12-01"],
    ["isopod_add", { species: "Orange Springtails", count: "300", kind: "springtail" }, "2026-12-01"],
  ]);
  const B = (n) => card._model().bins.find((b) => b.summary === n);
  const C = (n) => { const b = t.bins().find((x) => x.name === n); return b ? b.d.count : undefined; };
  const shown = (n) => { const b = B(n); return b ? card._countLabel ? card._countLabel(b) : String(b._d.count) : "(gone)"; };
  const undo = async () => { const u = w.document.getElementById("toastact"); if (!u) return "no Undo"; u.click(); await tick(250); return t.toast(); };
  const split = async (from, q, into, nm, dt) => { const ok = await card._split(B(from), String(q), into, nm || "", "", dt || "2026-12-24"); await tick(120); return ok; };

  // 1. split into a new bin, then Undo
  await split("Dairy Cow", 10, "\u0001new", "Dairy Cow #2");
  line(+C("Dairy Cow") === 90 && +C("Dairy Cow #2") === 10, "split 10 of 100 into a new bin", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${t.toast()}`);
  const u1 = await undo();
  line(+C("Dairy Cow") === 100 && C("Dairy Cow #2") === undefined, "Undo puts 100 back and removes the new bin", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${u1}`);
  // 2. split twice into the same line, then edit the Split's How Many (both halves follow)
  await split("Dairy Cow", 10, "\u0001new", "Dairy Cow #2");
  await split("Dairy Cow", 5, "Dairy Cow #2");
  line(+C("Dairy Cow") === 85 && +C("Dairy Cow #2") === 15, "a second split into the existing bin of the same line (no ask: same name family)", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${t.toast()}`);
  const spl = t.lists().log.filter((x) => P(x.description).event === "Split" && P(x.description).species === "Dairy Cow").pop();
  const o = P(spl.description), n = { ...o, qty: "8" };
  const ce = await card._commitEdit("todo.isopod_log", spl, o, n, spl.summary); await tick(150);
  line(+C("Dairy Cow") === 82 && +C("Dairy Cow #2") === 18, "Edit Entry: the Split's How Many 5 -> 8 changes both bins", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${JSON.stringify(ce)}`);
  // 3. delete the Split In half: both halves go, both bins back
  const sin = t.lists().log.find((x) => { const d = P(x.description); return d.event === "Split In" && d.pair === o.pair; });
  const rm = await card._removeItem("todo.isopod_log", sin); await tick(150);
  line(+C("Dairy Cow") === 90 && +C("Dairy Cow #2") === 10, "deleting the Split In takes its Split too", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${JSON.stringify(rm)}`);
  // 4. more than the bin holds
  const over = await split("Dairy Cow", 91, "Dairy Cow #2");
  line(!over && +C("Dairy Cow") === 90, "splitting 91 of 90 is refused", t.toast());
  // 5. a range count (20-30 = 25)
  await split("Range Bin", 5, "\u0001new", "Range Bin #2");
  line(+C("Range Bin") === 20 && +C("Range Bin #2") === 5, "split 5 from a '20-30' bin (25)", `${C("Range Bin")} (${P(t.lists().tanks.find((x) => x.summary === "Range Bin").description).countNote || ""}) / ${C("Range Bin #2")} · shows '${(t.$$("[data-open]").find((x) => x.dataset.open === "Range Bin") || {}).textContent || ""}'`.replace(/\s+/g, " ").slice(0, 300));
  // 6. a text count ("lots")
  const lotsOk = await split("Lots Bin", 10, "\u0001new", "Lots Bin #2");
  line(true, "split 10 from a 'lots' bin (info)", `ok=${lotsOk} · ${C("Lots Bin")} / ${C("Lots Bin #2")} · ${t.toast()}`);
  // 7. backdated split before a Count Update
  await card._logVia("isopod_log", { species: "Dairy Cow", event: "Count Update", quantity: "120", date: "2026-12-20" }, "Dairy Cow", "todo.isopod_log"); await tick(150);
  line(+C("Dairy Cow") === 110, "Count Update 120 dated Dec 20, with the Dec 24 split of 10 after it: 110", String(C("Dairy Cow")));
  await split("Dairy Cow", 20, "Dairy Cow #2", "", "2026-12-15");
  line(+C("Dairy Cow") === 110 && +C("Dairy Cow #2") === 30, "a split dated Dec 15, before Dairy Cow's Dec 20 Count Update of 120: Dairy Cow stays 110, #2 gets 20", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${t.toast()}`);
  // 8. Split Into New Bins: 3 x 10 from Dairy Cow
  card._state.isoTool = "split"; card._render(); await tick(60);
  t.type("#sp_from", "Dairy Cow"); t.type("#sp_n", "3"); t.type("#sp_each", "10"); await t.click("#sp_go", 500);
  line(+C("Dairy Cow") === 80 && ["Dairy Cow #3", "Dairy Cow #4", "Dairy Cow #5"].every((x) => +C(x) === 10), "Split Into New Bins 3 x 10", `${C("Dairy Cow")} · ${["Dairy Cow #3", "Dairy Cow #4", "Dairy Cow #5"].map((x) => `${x}=${C(x)}`).join(" ")} · ${t.toast()}`);
  const u8 = await undo();
  line(+C("Dairy Cow") === 110 && ["Dairy Cow #3", "Dairy Cow #4", "Dairy Cow #5"].every((x) => C(x) === undefined), "one Undo takes the 3 new bins and the 30 back", `${C("Dairy Cow")} · ${["Dairy Cow #3", "Dairy Cow #4", "Dairy Cow #5"].map((x) => `${x}=${C(x)}`).join(" ")} · ${u8}`);
  // 9. a springtail culture splits into cultures
  await split("Orange Springtails", 50, "\u0001new", "Orange Springtails #2");
  const sp2 = t.bins().find((x) => x.name === "Orange Springtails #2");
  line(sp2 && sp2.d.kind === "springtail" && +C("Orange Springtails") === 250, "a culture's split makes a culture", `${C("Orange Springtails")} / ${sp2 && sp2.d.kind} ${C("Orange Springtails #2")}`);
  // 10. sold from the new bin, then the parent's split edited: the child's count follows its own log
  await seed(t, [["isopod_log", { species: "Dairy Cow #2", event: "Sold", quantity: "4", price: "20" }, "2026-12-24"]]);
  const c2 = +C("Dairy Cow #2");
  line(c2 === 26, "Sold 4 from Dairy Cow #2 (30)", String(c2));
  // 11. the split's date moved after a Count Update on the parent
  const sp = t.lists().log.filter((x) => P(x.description).event === "Split" && P(x.description).species === "Dairy Cow" && String(P(x.description).qty) === "20").pop();
  const so = P(sp.description), sn = { ...so, date: "2026-12-22", sortKey: Date.parse("2026-12-22T12:00:00") };
  const ce2 = await card._commitEdit("todo.isopod_log", sp, so, sn, sp.summary); await tick(200);
  line(+C("Dairy Cow") === 90 && +C("Dairy Cow #2") === 26, "Edit Entry: the Dec 15 split moved to Dec 22 (after the Dec 20 count of 120): Dairy Cow 120 - 20 - 10 = 90; #2 unchanged", `${C("Dairy Cow")} / ${C("Dairy Cow #2")} · ${JSON.stringify(ce2)}`);
  // 12. the split's bin can't be changed in Edit Entry
  const sp3 = t.lists().log.filter((x) => P(x.description).event === "Split In" && P(x.description).species === "Dairy Cow #2").pop();
  const s3 = P(sp3.description);
  const ce3 = await card._commitEdit("todo.isopod_log", sp3, s3, { ...s3, species: "Range Bin" }, sp3.summary);
  line(ce3 && /Can't Be Changed/.test(ce3.error || ""), "Edit Entry refuses moving a Split In to another bin", JSON.stringify(ce3));
  // 13. Edit Entry of a non-split entry INTO a Split In for another species' bin (event box offers Split In)
  await seed(t, [["isopod_add", { species: "Rubber Ducky", count: "20", guide: "cubaris-rubber-ducky" }, "2026-12-01"], ["isopod_log", { species: "Dairy Cow", event: "Loss", quantity: "6", note: "moved" }, "2026-12-24"]]);
  const loss = t.lists().log.filter((x) => P(x.description).event === "Loss" && P(x.description).species === "Dairy Cow").pop();
  const lo = P(loss.description), rd0 = +C("Rubber Ducky"), dc0 = +C("Dairy Cow");
  const ce4 = await card._commitEdit("todo.isopod_log", loss, lo, { ...lo, event: "Split In", species: "Rubber Ducky", note: "From Dairy Cow" }, loss.summary); await tick(200);
  line(+C("Rubber Ducky") === rd0, "Edit Entry: a Dairy Cow Loss of 6 turned into a 'Split In' on Rubber Ducky (no pair, no line check)", `Rubber Ducky ${rd0} -> ${C("Rubber Ducky")}, Dairy Cow ${dc0} -> ${C("Dairy Cow")} · ${JSON.stringify(ce4)}`);
  console.log(`\n${bad.length} FAIL`); bad.forEach((l) => console.log(l));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
