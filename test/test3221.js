// D9 blocker 9 (Leaflitter): restoring the dashboard's Full Backup keeps the older records the card draws: a bin with no
// id (the first card's), summary-only log lines, a week record, and an old text price "1,250.50" (read as $1,250.50).
// The phone's own backup keeps a supply with no id, a log date "12/12/2026" and a price "12.99 each" as typed.
// Siphon's own parseBackup (no option) still leaves those out, as before. From Duet's D9 part L repro d9L-restore.js.
const { JSDOM } = require("jsdom");
const B = require("./iso-boot.js");
const { tick, check, done, read } = B;
const it = (summary, d, i, status) => ({ uid: `ha-${i}`, summary, status: status || "needs_action", description: d == null ? "" : JSON.stringify(d) });
const HA = () => ({
  tanks: [
    it("Dairy Cow", { added: "Dec 7", count: "about 40", starterPrice: 25, starterSize: 10 }, 1, "completed"),
    it("Rubber Ducky", { id: "bin-ha-2", added: "Dec 8, 2026", count: "24" }, 2),
  ],
  log: [
    it("Dec 7 · Dairy Cow · Added · ~about 40", null, 3),
    it("Dec 8 · Rubber Ducky · Added · ~24", null, 4),
    it("Dec 9 · Dairy Cow · Sold 10 · $1,250.50 · → Kim", { type: "event", id: "ha-5", date: "2026-12-09", sortKey: 1796799600000, species: "Dairy Cow", event: "Sold", qty: "10", price: "1,250.50", buyer: "Kim" }, 5),
    it("Dec 10 · Rubber Ducky · Bought 6 · $30", { type: "event", id: "ha-6", date: "2026-12-10", sortKey: 1796886000000, species: "Rubber Ducky", event: "Bought", qty: "6", price: "30" }, 6),
    it("Week of Dec 7", { type: "week", week: "2026-12-07", done: ["Dairy Cow"], missed: ["Rubber Ducky"] }, 7),
  ],
  supplies: [], deleted: [],
});
async function dashboard(lists) {
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  for (const k of Object.keys(lists)) store.lists[k] = lists[k];
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(150);
  return { w, card: c };
}
(async () => {
  const dash = await dashboard(HA());
  const bk = dash.card._exportData("backup");
  const a = await B.boot();
  const r = a.w.IsoApp.readBackup(bk.text);
  check(r.ok && r.parsed.skipped.length === 0, `dashboard backup: nothing left out (${JSON.stringify(r.ok ? r.parsed.skipped : r.error)})`);
  await a.w.IsoApp.restore(bk.text); await tick(80);
  const sheet = (a.w.document.getElementById("sheetbody") || {}).textContent || "";
  check(/2 colonies, 5 log entries/.test(sheet.replace(/<[^>]+>|\s+/g, " ").replace(/\s+/g, " ")) && !/damaged/.test(sheet), `the Restore sheet counts everything (${sheet.replace(/\s+/g, " ").slice(0, 120)})`);
  a.w.document.getElementById("rgo").click(); await tick(300);
  check(/✅ Restored: 2 Colonies, 5 Log Entries/.test(a.toast()), `toast: ${a.toast()}`);
  check(JSON.stringify(a.bins().map((b) => b.name)) === '["Dairy Cow","Rubber Ducky"]', `both bins back: ${a.bins().map((b) => b.name)}`);
  const dc = a.bins().find((b) => b.name === "Dairy Cow");
  check(dc && dc.status === "completed" && dc.d.count === "about 40" && dc.d.added === "Dec 7" && !("id" in dc.d), `the id-less bin is kept as written: ${JSON.stringify(dc)}`);
  const sums = a.lists().log.map((x) => x.summary);
  check(sums.includes("Dec 7 · Dairy Cow · Added · ~about 40") && sums.includes("Week of Dec 7"), `summary-only lines and the week record kept: ${JSON.stringify(sums)}`);
  check(["", "{}"].includes(a.lists().log.find((x) => x.summary === "Dec 7 · Dairy Cow · Added · ~about 40").description), "a summary-only line stays summary-only");
  const sold = a.lists().log.map((x) => { try { return JSON.parse(x.description); } catch (e) { return {}; } }).find((d) => d.event === "Sold");
  check(sold && sold.price === 1250.5, `"1,250.50" is read as 1250.5: ${JSON.stringify(sold)}`);
  const m = a.card._model();
  check(m.money.sales.some((e) => +e.price === 1250.5) && !m.money.unpriced.length, "Money In has $1,250.50, nothing under Need A Look");
  // the phone's own backup: an id-less supply, a "12/12/2026" date and a "12.99 each" price, kept
  const st = a.w.IsoApp.store;
  await st.restoreLists({ tanks: a.lists().tanks, log: a.lists().log.concat([it("12/12/2026 · Rubber Ducky · Bought · 12.99 each", { type: "event", id: "ha-9", date: "12/12/2026", species: "Rubber Ducky", event: "Bought", price: "12.99 each" }, 9), it("Fed", { type: "event", id: "ha-10", date: "2026-12-11", species: "Rubber Ducky", event: "Protein", price: "$1,250.50" }, 10)]), supplies: [it("Coco Fiber", { name: "Coco Fiber", qty: 2 }, 11)], deleted: [] });
  const doc = a.w.IsoApp.backupDoc();
  const r2 = a.w.IsoApp.readBackup(JSON.stringify(doc));
  check(r2.ok && !r2.parsed.skipped.length && r2.parsed.counts.supplies === 1 && r2.parsed.counts.log === 7, `phone backup round trip keeps everything: ${JSON.stringify(r2.ok ? [r2.parsed.counts, r2.parsed.skipped] : r2.error)}`);
  const L2 = r2.parsed.lists.log.map((x) => { try { return JSON.parse(x.description); } catch (e) { return {}; } });
  check(L2.some((d) => d.date === "12/12/2026" && d.price === "12.99 each"), "an entry dated 12/12/2026 with price \"12.99 each\" is kept as typed");
  check(L2.some((d) => d.id === "ha-10" && d.price === 1250.5), "\"$1,250.50\" is read as 1250.5");
  // Siphon: no option, the same records are left out as before; a price the card reads ("$1,250.50") is kept as typed
  // since R8 (the card's ARC.oldNum reads it; the sync and Restore never drop text the card reads)
  const S = a.w.FishStore, lists = { tanks: HA().tanks, log: HA().log, supplies: [], deleted: [] };
  const p = S.parseBackup(JSON.stringify({ format: S.BACKUP_FORMAT, version: 1, lists }));
  const sipSold = p.ok && JSON.parse(p.lists.log.find((x) => /Sold/.test(x.summary)).description);
  check(p.ok && p.skipped.length === 4 && (sipSold.price === undefined || a.w.ARC.oldNum(sipSold.price) === 1250.5), `Siphon's parseBackup: ${JSON.stringify(p.skipped)} ${JSON.stringify(sipSold)}`);
  done("test3221");
})().catch((e) => { console.error(e); process.exit(1); });
