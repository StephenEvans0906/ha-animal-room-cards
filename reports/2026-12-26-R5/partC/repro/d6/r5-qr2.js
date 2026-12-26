// R5 part C: D6 #11 and #15 again, read the way the fixes work. #15: a bin removed by the app (Undo of its Add leaves the
// deletion record in todo.isopod_deleted), not a raw Store remove (which leaves none). #11: the ask sheet, not the stale
// toast.   REPO=<checkout> node r5-qr2.js
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r5wC");
const { boot, tick } = require(path.join(REPO, "test/iso-boot.js"));
const { seed } = require(path.join(REPO, "test/test1350.js"));
const line = (v, w, d) => console.log(`${v.padEnd(5)} ${w}${d ? ` :: ${d}` : ""}`);
(async () => {
  const t = await boot({ freeColonies: 50, setup: (w) => { const A = w.Capacitor.Plugins.App, add = A.addListener; w.__urlFns = []; A.addListener = (ev, fn) => { if (ev === "appUrlOpen") w.__urlFns.push(fn); return add.call(A, ev, fn); }; } }), { w } = t;
  await seed(t, [["isopod_add", { species: "Rubber Ducky", count: "20" }, "2026-12-01"], ["isopod_add", { species: "Zebra", count: "20" }, "2026-12-01"], ["isopod_add", { species: "Temp Bin", count: "5" }, "2026-12-01"]]);
  // give every bin an id (opening the label sheet does, D6 #9) by opening each colony's Edit and saving
  for (const n of ["Rubber Ducky", "Zebra", "Temp Bin"]) { if (t.$("#close")) await t.click("#close"); await t.tab("colonies"); await t.click(`[data-open="${n}"]`, 80); const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80); await t.click("#edsave", 150); }
  if (t.$("#close")) await t.click("#close");
  const idOf = (n) => (t.bins().find((x) => x.name === n) || { d: {} }).d.id;
  const L = w.ARC.ISOLABEL, link = (id) => (L.link ? L.link(id) : `leaflitter://colony/${id}`);
  const fire = async (u) => { const tb = w.document.getElementById("toast"); if (tb) tb.classList.add("hidden"); w.__urlFns.forEach((f) => f({ url: u })); await tick(120); return { open: t.card._state.open, toast: t.toast(), sheet: (((w.document.getElementById("lkno") || {}).parentElement || {}).textContent || "").replace(/\s+/g, " ").slice(0, 140) }; };
  const tid = idOf("Temp Bin"); line("info", "Temp Bin id", tid);
  const undone = await t.card._undoAdd("Temp Bin", true); await tick(120);
  line("info", "Temp Bin removed by the app (Undo of its Add)", `${undone} · deleted records: ${(w.IsoApp.store.lists.deleted || []).length}`);
  let r = await fire(link(tid));
  line(/Was Removed/.test(r.toast) ? "ok" : "FAIL", "#15 a removed colony's label says it was removed", JSON.stringify(r));
  // #11: typing in Rubber Ducky's Edit Bin, then Zebra's label
  await t.tab("colonies"); await t.click('[data-open="Rubber Ducky"]', 80);
  const eb = t.$$("button").find((x) => /✏️ Edit$/.test(x.textContent.trim()) || x.id === "editbtn"); await t.click(eb, 80);
  t.type("#ed_notes", "typed but not saved");
  r = await fire(link(idOf("Zebra")));
  line(/isn't saved yet/i.test(r.sheet) && r.open === "Rubber Ducky" ? "ok" : "FAIL", "#11 a label scanned while Edit Bin has typing asks first", JSON.stringify(r));
  const keep = w.document.getElementById("lkno"); if (keep) { keep.click(); await tick(80); }
  line(t.$("#ed_notes") && t.$("#ed_notes").value === "typed but not saved" ? "ok" : "FAIL", "#11 Keep Typing keeps the typed notes", `toast '${t.toast()}' · notes box ${JSON.stringify(t.$("#ed_notes") && t.$("#ed_notes").value)}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
