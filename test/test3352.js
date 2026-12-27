// R7 finding 21 (Siphon + the Fish Room card, one reader per value): text saved by the Home Assistant chat or an older
// version is read the same everywhere: a Sale fee "$3" counts in Money (and its CSV), a Treatment's "7 days" runs its
// course, a Regular Dose "2 mL" shows in Edit Tank and on Today, an equipment Added "12/01/2026" counts its schedule like
// "2026-12-01", Quarantine Days "14 days" is 14. Also the POLISH items: a Started of a year or words with one ("2025",
// "Spring 2024") counts from Jan 1 of it (never "In 7d" forever) with a Saved Before note in Edit Tank, and Supplies'
// On Hand "1,5" gets a Saved Before note.
const assert = require("assert");
const { boot } = require("./app-boot.js");
const J = JSON.stringify;
const mk = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  for (const layout of [true, false]) {
    const tag = layout ? "app" : "dashboard";
    const T = [
      mk("u-t1", "Reef 20", { id: "t1", name: "Reef 20", group: "Fish", wcDays: 7, started: "2026-01-01", volume: 20, livestock: [{ name: "Ember Tetras", count: 12 }],
        doses: [{ what: "Prime", amount: "2 mL", unit: "mL", every: 7 }, { what: "Excel", amount: 2, unit: "mL", every: 7 }],
        equipmentList: [{ name: "Canister", kind: "canister", every: 30, added: "12/01/2026" }, { name: "HOB", kind: "hob", every: 30, added: "2026-12-01" }] }),
      mk("u-t2", "QT", { id: "t2", name: "QT", group: "Fish", wcDays: 7, started: "2026-01-01", quarantine: true, qDays: "14 days", livestock: [{ name: "Otos", count: 3 }] }),
      mk("u-y1", "Year Start", { id: "y1", name: "Year Start", group: "Fish", wcDays: 7, started: "2025", livestock: [] }),
      mk("u-y2", "Spring Start", { id: "y2", name: "Spring Start", group: "Fish", wcDays: 7, started: "Spring 2024", livestock: [] }),
      mk("u-y3", "Words Start", { id: "y3", name: "Words Start", group: "Fish", wcDays: 7, started: "a while ago", livestock: [] }),
    ];
    const L = (uid, d) => mk(uid, "x", { id: uid, tankId: "t1", sortKey: Date.parse(d.date), ...d });
    const LOG = [
      L("s1", { type: "sale", date: "2026-12-12", what: "Ember Tetras", count: 1, price: "$12", fee: "$3", cat: "Fish" }),
      L("tr1", { type: "treat", date: "2026-12-18", what: "Paraguard", days: "7 days" }),
      L("ad1", { tankId: "t2", type: "added", date: "2026-12-15", what: "Otos", count: 3 }),
    ];
    const SUP = [mk("u-s1", "Prime", { id: "s1", name: "Prime", qty: "1,5", unit: "bottles" })];
    const h = await boot({ layout, files: { "fishroom/tanks.json": J(T), "fishroom/log.json": J(LOG), "fishroom/supplies.json": J(SUP) } });
    const c = h.card(), m = c._model(), tk = (id) => m.tanks.find((t) => t.id === id);
    const sale = m.money.moneySales.find((x) => x.date === "2026-12-12");
    assert.strictEqual(h.w.ARC.MONEY.feeOf(sale), 3, `${tag} fee`);
    assert.ok(c._exportData("money", "2026").text.includes("2026-12-12,Sale,Reef 20,Ember Tetras,1,12,3,"), `${tag} CSV fee`);
    assert.strictEqual(J(tk("t1").treatRun.map((x) => [x.what, x.day, x.days])), J([["Paraguard", 3, 7]]), `${tag} course`);
    assert.strictEqual(tk("t1").doses[0].amount, 2, `${tag} dose amount`);
    const rows = c.widgetRows(undefined, { kit: true }).filter((r) => r.kind === "dose").map((r) => r.title);
    assert.ok(rows.includes("Dose Prime · 2 mL"), `${tag} ${J(rows)}`);
    const g = tk("t1").gear;
    assert.strictEqual(J(g.map((x) => [x.name, x.next])), J([["Canister", "2026-12-31"], ["HOB", "2026-12-31"]]), `${tag} gear Added`);
    assert.strictEqual(J(tk("t2").quar.map((q) => q.clear)), J(["2026-12-29"]), `${tag} qDays`);
    // Started: a year (or words with one) counts from Jan 1 of it; words alone from the first entry / today, with a note
    assert.ok(!/In \d+d/.test(tk("y1").statusText) && !/In \d+d/.test(tk("y2").statusText), `${tag} ${tk("y1").statusText} / ${tk("y2").statusText}`);
    for (const [uid, note] of [["u-y1", "Saved Before: 2025 (Schedules Count From Jan 1, 2025; Kept Until You Change This Box)"], ["u-y2", "Saved Before: Spring 2024 (Schedules Count From Jan 1, 2024; Kept Until You Change This Box)"], ["u-y3", "Saved Before: a while ago (Can't Be Read As A Date; Schedules Count From The First Entry; Kept Until You Change This Box)"]]) {
      Object.assign(c._state, { open: uid, editing: uid, modal: null }); await h.render();
      assert.ok(h.root().textContent.includes(note), `${tag} ${uid} note`);
      h.$("toasttext").textContent = ""; await h.tap("#edsave", 400);
      assert.strictEqual(h.toast().trim(), "No Changes", `${tag} ${uid}`);
      Object.assign(c._state, { open: null, editing: null }); await h.render();
    }
    // the Quarantine Days box shows 14; Supplies' On Hand "1,5" is named under its box
    Object.assign(c._state, { open: "u-t2", editing: "u-t2", modal: null }); await h.render();
    assert.strictEqual(h.R("#ed_qDays").value, "14", tag);
    Object.assign(c._state, { open: null, editing: null, modal: "supply", supEdit: "u-s1" }); await h.render();
    assert.ok(h.root().textContent.includes("Saved Before: 1,5 (Can't Be Read; Kept Until You Change This Box)"), `${tag} supply note`);
    h.w.close();
  }
  console.log("test3352 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
