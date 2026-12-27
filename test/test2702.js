// test2702 (Duet D6 B3 restore, #10): a Leaflitter restore never leaves two colonies with one name (case and spaces ignored):
// the log files entries by name, so such a backup is refused with nothing changed. Two lines in a Line box or name, and a
// split between two species, are said on the Restore sheet. The phone's own backup still restores as before.
const { boot, check, done, tick } = require("./iso-boot.js");

(async () => {
  const t = await boot({ freeColonies: 50 });
  const A = t.w.IsoApp;
  let k = 0;
  const mk = (bins, log = []) => JSON.stringify({ format: "isopod-backup", v: 1, made: "2026-12-24T09:00:00Z", lists: { bins, log, supplies: [], deleted: [] } });
  const binIt = (n, d) => ({ summary: n, status: "needs_action", description: JSON.stringify({ id: `bin-t-${++k}`, added: "2026-12-01", ...d }) });
  const ev = (sp, e, q, extra = {}) => ({ summary: `Dec 2 · ${sp} · ${e}`, status: "needs_action", description: JSON.stringify({ type: "event", id: `e-${++k}`, date: "2026-12-02", sortKey: Date.parse("2026-12-02T12:00:00Z"), species: sp, event: e, qty: q, ...extra }) });

  for (const [what, bins] of [
    ["the same name", [binIt("Bin A", { count: 10, guide: "laevis-dairy-cow" }), binIt("Bin A", { count: 20, guide: "cubaris-rubber-ducky" })]],
    ["Bin A and bin a", [binIt("Bin A", { count: 10 }), binIt("bin a", { count: 20 })]],
    ["Bin A and 'Bin  A '", [binIt("Bin A", { count: 10 }), binIt("Bin  A ", { count: 20 })]],
  ]) {
    const r = A.readBackup(mk(bins, [ev("Bin A", "Count Update", 10)]));
    check(!r.ok && /two colonies named Bin A/.test(r.error) && /Nothing was changed/.test(r.error), `two colonies with ${what}: refused (${r.error})`);
  }
  const n0 = t.bins().length;
  await A.restore(mk([binIt("Bin A", { count: 10 }), binIt("BIN A", { count: 20 })])); await tick(40);
  check(/two colonies named Bin A/.test(t.toast()) && t.bins().length === n0, `More → Restore says so and changes nothing (${t.toast()})`);

  // #10: said on the sheet, still restored
  const two = A.readBackup(mk([binIt("Dairy Cow (Line A)", { count: 10, line: "Line A x Line B" })]));
  check(two.ok && two.warn.some((x) => /1 Colony Has Two Lines/.test(x)), `two lines in a Line box: said (${JSON.stringify(two.warn)})`);
  const cross = mk([binIt("Dairy Cow", { count: 90, guide: "laevis-dairy-cow" }), binIt("Rubber Ducky", { count: 30, guide: "cubaris-rubber-ducky" }), binIt("Zebra", { count: 30 }), binIt("Zebra #2", { count: 5 })], [
    ev("Dairy Cow", "Split", 10, { pair: "split-x", note: "To Rubber Ducky", fx: { bin: "Dairy Cow", at: 1, count: 100 } }), ev("Rubber Ducky", "Split In", 10, { pair: "split-x", note: "From Dairy Cow", fx: { bin: "Rubber Ducky", at: 1, count: 20 } }),
    ev("Zebra", "Split", 5, { pair: "split-y", note: "To Zebra #2", fx: { bin: "Zebra", at: 1, count: 35 } }), ev("Zebra #2", "Split In", 5, { pair: "split-y", note: "From Zebra", fx: { bin: "Zebra #2", at: 1, count: 0 } }),
  ]);
  const cr = A.readBackup(cross);
  check(cr.ok && cr.warn.some((x) => /^1 Split Moved Animals Between Two Different Species Or Lines/.test(x)), `a split between two species: said once, the same-line one not (${JSON.stringify(cr.warn)})`);
  await A.restore(cross); await tick(40);
  const sheet = t.w.document.body.textContent;
  check(/1 Split Moved Animals Between Two Different Species Or Lines/.test(sheet) && t.w.document.getElementById("rgo"), "the Restore sheet shows it, with Replace Everything still there");
  t.w.document.getElementById("rno") && t.w.document.getElementById("rno").click(); await tick(20);

  // the phone's own backup: no warnings, restores
  await t.w.IsoScripts.runScript(A.store, "isopod_add", { species: "Dairy Cow", count: "20" });
  await t.w.IsoScripts.runScript(A.store, "isopod_add", { species: "Dairy Cow #2", count: "5" });
  const own = A.readBackup(JSON.stringify(A.backupDoc()));
  check(own.ok && own.warn.length === 0, `the phone's own backup reads clean (${own.error || JSON.stringify(own.warn)})`);
  done("test2702");
})().catch((e) => { console.log("FAIL -", (e && e.stack) || e); process.exit(1); });
