// test6752 (Duet campaign 4, E10 #12 and E9 #9): Leaflitter's file words. A Leaflitter backup cut off half way is "Damaged
// Or Cut Off", as Siphon's and Corkbark's restores say, not "isn't a Leaflitter backup". Import From A Spreadsheet sends
// only a whole Leaflitter backup to Restore; a cut-off one is called damaged and another app's backup is not a spreadsheet.
// The Pro sheet is titled "⭐ Leaflitter Pro" with Yearly's saving, and More's row is Leaflitter Pro (E9 #9).
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ pro: false });
  await L.addColony(a, { name: "Dairy Cow", count: 20 });
  const good = JSON.stringify({ format: "isopod-backup", v: 1, made: "2026-12-31T00:00:00Z", lists: { bins: a.w.IsoApp.store.lists.tanks, log: a.w.IsoApp.store.lists.log } });
  const cut = good.slice(0, Math.floor(good.length / 2));
  const rb = a.w.IsoApp.readBackup;
  check(rb(good).ok, "a whole backup reads");
  const r = rb(cut);
  check(!r.ok && /Damaged Or Cut Off/.test(r.error), `a cut-off backup is Damaged Or Cut Off (${r.error})`);
  check(/isn't a Leaflitter backup/.test(rb("hello, world").error), "a text file is still not a Leaflitter backup");
  const enc = (s) => new TextEncoder().encode(s);
  await a.w.IsoApp.importBytes("b.json", enc(good)); await tick(60);
  check(/That's A Backup File: Use Restore/.test(a.toast()), `Import of a whole backup points to Restore (${a.toast()})`);
  await a.w.IsoApp.importBytes("cut.json", enc(cut)); await tick(60);
  check(/Damaged Or Cut Off/.test(a.toast()), `Import of a cut-off backup calls it damaged (${a.toast()})`);
  await a.w.IsoApp.importBytes("cork.json", enc(JSON.stringify({ format: "corkbark-backup", version: 1, animals: [] }))); await tick(60);
  check(/Isn't A Spreadsheet Or A Leaflitter Backup/.test(a.toast()) && !/Use Restore/.test(a.toast()), `another app's backup isn't sent to Restore (${a.toast()})`);
  // E9 #9: the Pro sheet's name and the Yearly saving
  a.w.IsoPro.show(""); await tick(60);
  const t = a.w.document.getElementById("sheett").textContent;
  check(t === "⭐ Leaflitter Pro", `the Pro sheet is titled ⭐ Leaflitter Pro (${t})`);
  check(/Yearly\s*\$19\.99 \/ Year · 7-Day Free Trial · Save 44%/.test(a.sheet()), `Yearly says Save 44% (${a.sheet().replace(/\s+/g, " ").slice(0, 260)})`);
  check(/^Leaflitter Pro/.test(a.w.IsoApp.info().proName), `More's row is Leaflitter Pro (${a.w.IsoApp.info().proName})`);
  check(!a.errs.length, `no script errors (${a.errs.slice(0, 2).join(" | ")})`);
  done("test6752");
})().catch((e) => { console.error(e); process.exit(1); });
