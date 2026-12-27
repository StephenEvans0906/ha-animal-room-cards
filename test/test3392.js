// R8 findings 9, 12, 13 (Siphon part), 18, 20 and 22 (S 12, S 13) (test3392), Siphon:
//  - the importer: Price follows the column's decimal comma ("12,50", "1.234,50"); "1e3" isn't a number in any column;
//    "$5.999" isn't a price (never rounded without a word); an unreadable Time cell is listed; Tank Size "1,5 gal" is saved
//    as "1.5 gal" (the card reads it)
//  - fish_tank_update / fish_log (the apps' copy of the Home Assistant scripts) refuse Seasonal Schedules and Away Dates the
//    card can't read and a unit that isn't a word
//  - Away Dates: Edit Trip saved with nothing changed writes nothing ("No Changes"), even for a trip saved by the chat
//  - Room Equipment Every is up to 3,650 days in its unit; Started "Dec 2024" counts from Dec 1, "Nov '24" from Nov 1
const assert = require("assert");
const { bootApp, rec } = require("./import-rig.js");
const FL = require("../app/www/fishlogic.js");
{ // (FishLogic reads the card's name key, ARC.nameKey, from the page, as in the app and on the dashboard)
  const { JSDOM } = require("jsdom"), d = new JSDOM("", { runScripts: "outside-only" });
  d.window.eval(require("fs").readFileSync(require("path").join(__dirname, "../cards/shared.js"), "utf8")); global.self = { ARC: d.window.ARC };
}
const { tank, J } = require("./r6s-rig.js");
const { boot } = require("./app-boot.js");
const ent = (h) => h.log().map((d) => ({ type: d.type, what: d.what, price: d.price, count: d.count, time: d.time, p_ph: d.p_ph }));
async function imp(name, csv) {
  const T = [rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, livestock: [] })];
  const h = await bootApp({ "fishroom/tanks.json": J(T) });
  await h.open(name, csv); await h.check();
  const said = `${(h.$("si_problems") || {}).textContent || ""} ${(h.$("si_skipped") || {}).textContent || ""}`;
  if (h.$("si_go")) await h.go();
  const out = { h, said, log: ent(h), tanks: h.tanks() }; h.w.close(); return out;
}
(async () => {
  // ---- importer ----
  let r = await imp("eu.csv", "Datum;Tank;Item;Price;Qty;pH\n01.12.2026;Reef 20;Clownfish;12,50;2;7,2\n02.12.2026;Reef 20;Coral;1.234,50;1;7,4\n");
  assert.deepStrictEqual(r.log.filter((x) => x.type === "expense").map((x) => x.price), [12.5, 1234.5], J(r.log));
  r = await imp("money.csv", "Date,Tank,Item,Price,Qty\n12/1/2026,Reef 20,Snails,1e3,1\n12/2/2026,Reef 20,Shrimp,$5.999,1\n12/3/2026,Reef 20,Rock,5,1e3\n");
  assert.ok(!r.log.some((x) => x.price === 1000 || x.price === 6 || x.count === 1000), J(r.log));
  assert.ok(/1e3/.test(r.said) && /5\.999/.test(r.said), r.said);
  r = await imp("time.csv", "Date,Time,Tank,pH\n12/1/2026,7:45 PM,Reef 20,7.0\n12/2/2026,25:00,Reef 20,7.1\n12/3/2026,abc,Reef 20,7.2\n");
  assert.ok(/Time "25:00" Isn't A Time \(Saved Without A Time\)/.test(r.said) && /Time "abc"/.test(r.said), r.said);
  assert.strictEqual(r.log.filter((x) => x.type === "test").length, 3, "the tests are still saved");
  r = await imp("size.csv", "Date,Tank,Tank Size,pH\n12/1/2026,Big One,\"1,5 gal\",7.0\n12/1/2026,Bowl,abc,7.0\n");
  assert.strictEqual(r.tanks.find((t) => t.name === "Big One").size, "1.5 gal");
  assert.ok(/Tank Size "abc" Isn't A Size/.test(r.said), r.said);

  // ---- the scripts' copy ----
  const lists = () => ({ tanks: [rec("Reef", { id: "reef", name: "Reef", seasons: { wc: { on: ["4", "5"] } }, away: [{ id: "aw-1", from: "2026-12-28", to: "2027-01-03", room: true, note: "x".repeat(200) }] })], log: [] });
  const up = (changes) => FL.fishTankUpdate(lists(), { tank: "Reef", changes }, { now: Date.parse("2026-12-20T10:00:00Z"), source: "ha" }).result;
  for (const [ch, re] of [[{ seasons: { wc: { on: [13] } } }, /Months For wc Must Be 1 To 12/], [{ seasons: { wc: { alt: { m: [12], every: -3 } } } }, /Every \(Days\) For wc Must Be 1 To 3,650/],
    [{ seasons: { "gear:Winter Filter": { on: [4] } } }, /Should Be "gear:winter filter"/], [{ seasons: { "gear:winter filters": { on: [4] } } }, /Should Be "gear:winter filter"/], [{ seasons: { abc: { on: [4] } } }, /Must Be wc, feed/], [{ seasons: "abc" }, /Seasons Must Be/],
    [{ away: [{ id: "aw-2", from: "abc", to: "12/26" }] }, /From And To Must Be Dates/], [{ away: "x" }, /Away Must Be A List/], [{ away: [{ id: "aw-2", from: "2027-01-05", to: "2027-01-01" }] }, /Back Date Is Before/],
    [{ doses: [{ what: "Prime", amount: 2, unit: "🐟" }] }, /Unit For Prime Must Be A Word/]]) {
    const res = up(ch); assert.ok(!res.ok && re.test(res.error), `${J(ch)} → ${J(res)}`);
  }
  // what the card writes (and an older rule or trip left as it was) still saves
  for (const ch of [{ seasons: { wc: { on: ["4", "5"] }, "gear:winter filter": { alt: { m: [12], every: 10 } } } }, { seasons: null },
    { away: [{ id: "aw-1", from: "2026-12-28", to: "2027-01-03", room: true, note: "x".repeat(200) }, { id: "aw-2", from: "2027-02-01", to: "2027-02-03" }] }, { doses: [{ what: "Prime", amount: 2, unit: "mL" }] }]) {
    const res = up(ch); assert.ok(res.ok, `${J(ch)} → ${J(res)}`);
  }
  const lg = FL.fishLog({ tanks: lists().tanks, log: [] }, { tank: "Reef", type: "dose", what: "Prime", extra: { amount: 2, unit: "🐟" } }, { now: Date.parse("2026-12-20T10:00:00Z") }).result;
  assert.ok(!lg.ok && /Unit Must Be A Word/.test(lg.error), J(lg));

  // ---- the app: Away Dates no-change, Room Equipment Every, Started in words ----
  const rg = { uid: "u-rg1", summary: "RO Filter", status: "needs_action", description: J({ v: 1, updated: 1, id: "rg-1", kind: "gear", gk: "rodi", every: 3, everyU: "mo", last: "2026-12-01" }) };
  const T = [tank("u-a", "Reef", { away: [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, by: "ha", note: "  " + "y".repeat(150) }, { id: "aw-b", from: "2027-02-10", to: "2027-02-14", room: true }] }),
    tank("u-b", "Shrimp", { away: [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, by: "ha", note: "  " + "y".repeat(150) }, { id: "aw-b", from: "2027-02-10", to: "2027-02-14", room: true }] }),
    tank("u-c", "Old", { started: "Dec 2024", away: [{ id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, note: "y".repeat(150) }, { id: "aw-b", from: "2027-02-10", to: "2027-02-14", room: true }] }),
    tank("u-d", "Older", { started: "Nov '24", away: [{ id: "aw-b", from: "2027-02-10", to: "2027-02-14", room: true }, { id: "aw-a", from: "2026-12-28", to: "2027-01-03", room: true, note: "y".repeat(140) }] })]; // (a Whole Room trip is on every tank)
  const h = await boot({ layout: true, files: { "fishroom/tanks.json": J(T), "fishroom/supplies.json": J([rg]) }, extra: ["app/www/sitter.js", "app/www/away.js"] });
  const c = () => h.card(), recOf = (list, uid) => (h.recs(list).find((x) => x.uid === uid) || {}).d;
  const type = (el, v) => { el.value = v; el.dispatchEvent(new h.w.Event("input")); el.dispatchEvent(new h.w.Event("change")); };
  const editRg = async (uid, fn) => {
    const b = J(recOf("supplies", uid)); c()._rgOpen(uid); await h.tick(80); if (fn) await fn(); h.$("toasttext").textContent = "";
    await h.tap("#rgsave", 300); const r2 = { toast: h.toast().trim(), same: J(recOf("supplies", uid)) === b };
    Object.assign(c()._state, { modal: null, rgEdit: null }); await h.render(); return r2;
  };
  const A = h.w.ARC.AWAY, before = J(h.recs("tanks").map((x) => x.d.away));
  const trip = A.tripsOf(c()).find((x) => x.id === "aw-a");
  const res = await A.save(c(), "aw-a", { from: trip.from, to: trip.to, note: trip.note, room: true, ids: [] });
  assert.ok(res, "saved");
  assert.strictEqual(h.toast().trim(), "No Changes");
  assert.strictEqual(J(h.recs("tanks").map((x) => x.d.away)), before, "nothing written: the order, the note and the chat's field stay");
  // a real change keeps the trip's place and its other fields
  await A.save(c(), "aw-a", { from: trip.from, to: "2027-01-04", note: trip.note, room: true, ids: [] });
  const aw = recOf("tanks", "u-a").away;
  assert.deepStrictEqual(aw.map((x) => x.id), ["aw-a", "aw-b"]); assert.strictEqual(aw[0].to, "2027-01-04"); assert.strictEqual(aw[0].by, "ha"); assert.strictEqual(aw[0].note, "  " + "y".repeat(150));
  // Room Equipment: 3650 Months is refused
  let e = await editRg("u-rg1", async () => { type(h.R("#rg_every") || h.$("rg_every"), "3650"); });
  assert.ok(/Every Must Be 0 To 121 Months/.test(e.toast), e.toast); assert.ok(e.same, "nothing written");
  // Started in words: counted from the month's 1st
  const m = c()._model().tanks;
  assert.strictEqual(m.find((t) => t.name === "Old")._from, "2024-12-01"); assert.strictEqual(m.find((t) => t.name === "Older")._from, "2024-11-01");
  console.log("test3392: importer numbers, the scripts' seasons / away / unit checks, Away no-change, Room Equipment Every, Started");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
