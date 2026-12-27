// R7 finding 14 (Leaflitter Restore From A Backup): what the forms refuse is never stored. A colony named "🐛" or "0" comes
// back as "Colony 🐛" / "Colony 0", with its log entries; a count baseline of -500 is left out; a sale's DOA report with
// more dead than the sale, a negative refund, a refund over the sale or a 2099 date is left out (the sale is kept), as is
// shipping dated 2099 or a 3,000-character tracking number, and an arrived order's Alive -5 / DOA 999; an event no form
// offers ("Teleported", like older data's "Misted" / "Fed") is kept; "sold " stays history as written (R8). A price of "1e3" or "0x10" is never $1,000 / $16:
// the Store keeps such text as typed for Leaflitter (keepOld) and restoreJunk leaves the entry out. Siphon's
// parseBackup (no keepOld) reads as before. From Duet's r7L-restore.js.
const { app, tick, check, done, P } = require("./r6leaf.js");
const rec = (summary, d) => ({ summary, status: "needs_action", description: JSON.stringify(d) });
const doc = { format: "isopod-backup", v: 1, app: "Leaflitter", made: "2026-12-24T09:00:00Z", lists: {
  bins: [
    rec("🐛", { id: "r1", added: "2026-12-01", count: 30 }),
    rec("0", { id: "r2", added: "2026-12-01", count: 30 }),
    rec("Base Junk", { id: "r3", added: "2026-12-01", count: 30, countBase: { n: -500, text: "", at: "2026-12-02" } }),
    rec("Dup", { id: "r9", added: "2026-12-01", count: 10 }),
  ],
  log: [
    rec("Dec 20 · 🐛 · Protein", { type: "event", id: "g0", date: "2026-12-20", species: "🐛", event: "Protein" }),
    rec("Dec 20 · Dup · Sold 5 · $10", { type: "event", id: "g1", date: "2026-12-20", species: "Dup", event: "Sold", qty: 5, price: 10, doa: { date: "2026-12-21", n: 999999, refund: -50 } }),
    rec("Dec 20 · Dup · Sold 2 · $10", { type: "event", id: "g2", date: "2026-12-20", species: "Dup", event: "Sold", qty: 2, price: 10, doa: { date: "2099-01-01", n: 1, refund: 5000000 } }),
    rec("Dec 20 · Dup · Bought 10", { type: "event", id: "g3", date: "2026-12-20", species: "Dup", event: "Bought", qty: 10, price: 10, order: "arrived", alive: -5, doa: 999 }),
    rec("Dec 21 · Dup · Teleported 5", { type: "event", id: "g4", date: "2026-12-21", species: "Dup", event: "Teleported", qty: 5 }),
    rec("Dec 21 · Dup · Sold 1", { type: "event", id: "g5", date: "2026-12-21", species: "Dup", event: "Sold", qty: 1, price: "1e3" }),
    rec("Dec 22 · Dup · Sold 3", { type: "event", id: "g7", date: "2026-12-22", species: "Dup", event: "Sold", qty: 3, price: 9, ship: { date: "2099-05-05", track: "x".repeat(3000) } }),
    rec("Dec 22 · Dup · sold 1", { type: "event", id: "g8", date: "2026-12-22", species: "Dup", event: "sold ", qty: 1, price: 4 }),
    rec("Dec 23 · Dup · Sold 1", { type: "event", id: "g9", date: "2026-12-23", species: "Dup", event: "Sold", qty: 1, price: 6, doa: { date: "2026-12-23", n: 1, refund: 6 }, ship: { date: "2026-12-22", track: "9400" } }),
  ],
  supplies: [], deleted: [], notes: [] } };
(async () => {
  const a = await app({ freeColonies: 99 });
  const W = a.w, L = W.IsopodLogic;
  const r = a.A.readBackup(JSON.stringify(doc));
  check(r.ok, `read: ${r.error || "ok"}`);
  const w = (r.warn || []).join(" ");
  check(/🐛: Renamed Colony 🐛/.test(w) && /DOA Report/.test(w) && /And 2 More/.test(w), `the sheet names them: ${w.slice(0, 500)}`);
  await W.IsoApp.restore(JSON.stringify(doc)); await tick(80);
  W.document.getElementById("rgo").click(); await tick(400);
  check(/✅ Restored/.test(a.toast()), `restored: ${a.toast()}`);
  const names = a.lists().tanks.map((x) => x.summary).sort();
  check(JSON.stringify(names) === JSON.stringify(["Base Junk", "Colony 0", "Colony 🐛", "Dup"]), `no name without a letter: ${JSON.stringify(names)}`);
  check(!("countBase" in P(a.lists().tanks.find((x) => x.summary === "Base Junk"))), "a count baseline of -500 is left out");
  const log = Object.fromEntries(a.lists().log.map((x) => [P(x).id, P(x)]));
  check(log.g0 && log.g0.species === "Colony 🐛", `the renamed colony keeps its log: ${JSON.stringify(log.g0)}`);
  check(log.g1 && !log.g1.doa && log.g1.price === 10, `a DOA report of 999999 dead / -$50 is left out, the sale kept: ${JSON.stringify(log.g1)}`);
  check(log.g2 && !log.g2.doa, `a $5,000,000 refund dated 2099 is left out: ${JSON.stringify(log.g2)}`);
  check(log.g3 && !("alive" in log.g3) && !("doa" in log.g3) && log.g3.order === "arrived", `Alive -5 / DOA 999 left out: ${JSON.stringify(log.g3)}`);
  check(log.g4 && log.g4.event === "Teleported", "an event no form offers is kept as history (older data has \"Misted\" / \"Fed\" lines)");
  check(!log.g5, `a "1e3" price is never $1,000: ${JSON.stringify(log.g5)}`);
  check(log.g7 && !log.g7.ship, `shipping dated 2099 with a 3,000-character tracking number is left out: ${JSON.stringify(log.g7 && log.g7.ship)}`);
  // (R8 finding 11: a lower-case "sold " moved nothing on the phone it came from, so it stays history as written, named on
  // the sheet, never a Sold that changes Money and a later count without a word)
  check(log.g8 && log.g8.event === "sold ", `"sold " stays history as written: ${JSON.stringify(log.g8)}`);
  check(/1 Older Line \("sold"\) Kept As History/.test(w), `the sheet names it: ${w.slice(0, 600)}`);
  check(log.g9 && log.g9.doa && log.g9.doa.refund === 6 && log.g9.ship && log.g9.ship.track === "9400", "a real DOA report and shipping are kept");
  const m = a.card._model(), spent = (m.money.refunds || []).reduce((s, x) => s + (+x.refund || +x.price || 0), 0);
  check(!m.money.sales.some((e) => e.price === 1000), `Money has no $1,000 sale: ${JSON.stringify(m.money.sales.map((e) => e.price))}`);
  check(spent < 100, `no $5,000,000 refund in Money: ${spent}`);
  // restoreJunk / the Store directly
  check(L.restoreJunk("log", { type: "event", event: "Sold", qty: 1, price: "0x10", date: "2026-12-01" }, "2026-12-24").some((x) => x.k === "price"), '"0x10" is junk');
  check(L.restoreJunk("log", { type: "event", event: "Added", date: "2026-12-01" }, "2026-12-24").length === 0, "the bin's Added line is an event Restore takes");
  const S = W.FishStore, mk = (price) => JSON.stringify({ format: S.BACKUP_FORMAT, version: 1, lists: { tanks: [], log: [{ summary: "x", description: JSON.stringify({ id: "z", type: "event", date: "2026-12-01", price }) }], supplies: [], deleted: [] } });
  const keep = S.parseBackup(mk("1e3"), { keepOld: true }), sip = S.parseBackup(mk("1e3")), plain = S.parseBackup(mk("12.5"), { keepOld: true });
  check(JSON.parse(keep.lists.log[0].description).price === "1e3", `keepOld keeps "1e3" as typed: ${keep.lists.log[0].description}`);
  check(JSON.parse(sip.lists.log[0].description).price !== 1000, "Siphon's parseBackup never makes \"1e3\" $1,000 either (R8: the forms refuse it; the card reads it as no price)");
  check(JSON.parse(plain.lists.log[0].description).price === 12.5, '"12.5" is still 12.5');
  done("test3373");
})().catch((e) => { console.error(e); process.exit(1); });
