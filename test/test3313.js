// R6 finding 6 (Leaflitter sale details): DOA "Change" and "Change Shipping" saved with nothing changed say "No Changes"
// and write nothing: a ship date the date box can't show ("Dec 16"), a pack that isn't a choice ("Heat"), a tracking
// number with spaces, a shipping record with no date. Changing only the note keeps the day the DOA was reported. From
// Duet's r6L-nochange.js section 4.
const { app, tick, check, done, filesOf, P, snap, diff } = require("./r6leaf.js");
const LOG = [
  { summary: "Dec 12 · Dairy Cow · Sold 5 · $25", d: { type: "event", id: "l3", date: "2026-12-12", species: "Dairy Cow", event: "Sold", qty: 5, price: 25, buyer: "kim", ship: { date: "2026-12-13", pack: "heat", carrier: "USPS", track: "9400 1000 0000" }, doa: { date: "2026-12-15", n: 1, refund: 5, note: "cold box" } } },
  { summary: "Dec 16 · Dairy Cow · Sold 2 · $25.50", d: { type: "event", id: "l8", date: "2026-12-16", species: "Dairy Cow", event: "Sold", qty: 2, price: 25.5, ship: { date: "Dec 16" } } },
  { summary: "Dec 16 · Dairy Cow · Sold 2 · $10", d: { type: "event", id: "l9", date: "2026-12-16", species: "Dairy Cow", event: "Sold", qty: 2, price: 10, ship: { pack: "Heat", track: "1Z 999 AA1" } } },
];
const LISTS = { tanks: [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 40 } }], log: LOG };
(async () => {
  const a = await app({ files: filesOf(LISTS) });
  const SELL = a.w.ARC.ISOSELL;
  const form = async (id, f) => { await a.closeAll(); await a.seed(LISTS); const it = a.lists().log.find((y) => P(y).id === id); SELL.go(a.card, "saled", { isoSaleUid: it.uid }); await tick(150); a.card._state.isoSaleForm = f; a.card._render(); await tick(100); return it; };
  for (const [id, f] of [["l3", "ship"], ["l3", "doa"], ["l8", "ship"], ["l9", "ship"]]) {
    await form(id, f);
    const s0 = snap(a); await a.click(f === "ship" ? "#sd_shipgo" : "#sd_doago", 300); await tick(60);
    const d = diff(s0, snap(a));
    check(a.toast() === "No Changes" && !d.length, `${id} ${f === "ship" ? "Change Shipping" : "DOA Change"} with nothing changed: ${a.toast()} ${d.join(" | ").slice(0, 300)}`);
  }
  // "Dec 16" is shown as text, "Heat" as itself
  await form("l8", "ship");
  check(a.$("#sd_date").type === "text" && a.$("#sd_date").value === "Dec 16", `a ship date the date box can't show is shown as text: ${a.$("#sd_date").type} ${a.$("#sd_date").value}`);
  await form("l9", "ship");
  check(a.$("#sd_pack").value === "Heat", `a pack that isn't a choice is shown as saved: ${a.$("#sd_pack").value}`);
  // only the note changed: the DOA keeps the day it was reported
  await form("l3", "doa"); a.put("sd_dnote", "cold box, photo sent"); await a.click("#sd_doago", 300); await tick(60);
  const doa = P(a.lists().log.find((y) => P(y).id === "l3")).doa;
  check(/DOA Report Saved/.test(a.toast()) && doa.date === "2026-12-15" && doa.note === "cold box, photo sent" && doa.refund === 5, `a note change keeps the report's date: ${JSON.stringify(doa)}`);
  // a changed carrier is saved and the tracking spaces stay
  await form("l3", "ship"); a.put("sd_car", "UPS"); await a.click("#sd_shipgo", 300); await tick(60);
  const sh = P(a.lists().log.find((y) => P(y).id === "l3")).ship;
  check(/✅ Saved/.test(a.toast()) && sh.carrier === "UPS" && sh.track === "9400 1000 0000" && sh.date === "2026-12-13", `a carrier change keeps the rest: ${JSON.stringify(sh)}`);
  done("test3313");
})().catch((e) => { console.error(e); process.exit(1); });
