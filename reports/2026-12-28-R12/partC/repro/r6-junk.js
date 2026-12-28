// R6 part C, classes 4 (junk that gets through) and 1 (competing inputs), Corkbark and the Reptiles card.
//  A. Hand Over Records: a damaged or hand-edited file with junk in the log entries and animal fields: what arrives, and
//     what the animal page then shows.
//  B. The voice script copy (app/www/reptilelogic.js = apps/reptile/www/reptilelogic.js): reptile_update / reptile_log with
//     junk, then what Corkbark makes of the stored record.
//  C. The card's Sex box takes any text; what Corkbark (breeding, details) makes of it.
//  D. Import A Spreadsheet: the same "12/26" in Hatched and Acquired.
//  E. Competing inputs: Corkbark's Fed form (Feeder pick vs the Prey box), Candled (Good vs Slugs).
// Run: REPO=<checkout> node r6-junk.js   (output out/r6-junk.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const CR = require("./card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const enc = (s) => new TextEncoder().encode(s);
const RL = require(path.join(L.REPO, "app/www/reptilelogic.js"));
const strip = (d) => Object.fromEntries(Object.entries(d).filter(([k]) => !["id", "importKey", "sortKey", "ts", "updated", "v", "source", "animalId"].includes(k)));
(async () => {
  // ---------- A. Hand Over Records with junk ----------
  say("== A. Hand Over Records: a file with junk values (as a damaged or hand-edited file can carry)");
  const ho = { format: "corkbark-handover", version: 1, app: "Corkbark", made: "2026-12-20T10:00:00Z", id: "junk1",
    animal: { name: "Pip", species: "Leopard Gecko", sex: "🐍🐍", feedDays: "-3", tgt: { tDay: [500, -40], rhDay: [-5, 900] }, care: { mist: -2, water: 99999 }, preyPct: "0-0%", checkup: 6, hatched: "2099-01-01", lengthIn: 5000, trackWeight: true },
    log: [
      { id: "j1", type: "weight", date: "2026-12-10", grams: -5 },
      { id: "j2", type: "weight", date: "2026-12-11", grams: 99999999 },
      { id: "j3", type: "weight", date: "2026-12-12", grams: "abc" },
      { id: "j4", type: "feed", date: "2099-01-01", preyG: -3, count: 1e9 },
      { id: "j5", type: "reading", date: "2026-12-13", tempF: 999, rh: 500 },
      { id: "j6", type: "med", date: "2026-12-14", what: "Baytril", days: -4, doseMl: 1e9 },
      { id: "j7", type: "shed", date: "2026-02-30", quality: "<b>bad</b>" },
      { id: "j8", type: "feed", date: "2026-12-15", prey: "Cricket", preyG: 0.4 },
    ] };
  {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
    await T.R.addFileBytes("records.json", enc(JSON.stringify(ho))); await sleep(60);
    say(`   sheet: ${T.sheet().slice(0, 220)}`);
    const sv = T.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(150); }
    say(`   toast: ${T.toast()}`);
    const a = T.R.db.lists.animals[0] ? JSON.parse(T.R.db.lists.animals[0].description) : null;
    say(`   animal stored: ${JSON.stringify(a && strip(a))}`);
    T.R.db.lists.log.forEach((it) => say(`   entry stored: ${JSON.stringify(strip(JSON.parse(it.description)))}`));
    const m = a && T.R.model.byId[a.id];
    if (m) {
      say(`   model: feedDays ${JSON.stringify(m.feedDays)} · "${m.statusText}" · lastW ${JSON.stringify(m.lastW)} · targets ${JSON.stringify(m.targets.map((t) => [t.k, t.min, t.max]))} · care ${JSON.stringify(m.care)} · sex "${m.sex}" · lastFeed ${m.lastFeed ? m.lastFeed.d.date : "none"}`);
      await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: a.id }); await act(T, "atab", { t: "overview" });
      say(`   overview: ${T.text("main").slice(0, 700)}`);
      await act(T, "atab", { t: "growth" }); say(`   growth: ${T.text("main").replace(/^.*?Details/, "").slice(0, 300)}`);
    }
    say(`   errors: ${JSON.stringify(T.errors)}`);
  }

  // ---------- B. the script copy with junk ----------
  say("\n== B. reptilelogic.js (the copy of script.reptile_update / reptile_log the card and Corkbark write through)");
  const animals = [{ uid: "u1", summary: "Rex", description: JSON.stringify({ id: "rex", name: "Rex", feedDays: 7, updated: 1, v: 1 }) }];
  const lists = { "todo.reptiles": animals, "todo.reptile_freezer": [{ uid: "f1", summary: "Small Rat", description: JSON.stringify({ id: "small_rat", name: "Small Rat" }) }] };
  const upd = [{ feedDays: "abc" }, { feedDays: -3 }, { feedDays: 0.5 }, { acquired: "2099-01-01" }, { acquired: "not a date" }, { sex: "🐍" }, { qDays: "forever" }, { qSince: "2099-01-01" }, { tgt: { tDay: [90, 80] } }, { tgt: { tDay: "hot" } }, { care: { mist: -2 } }, { preyPct: [50, 5] }, { name: "   " }, { gear: "UVB" }, { bulbs: [{ id: "x", kind: "uvb", installed: "2099-01-01" }] }];
  for (const ch of upd) { const p = RL.update(lists, { animal: "Rex", changes: ch }, Date.parse("2026-12-21T19:00:00Z")); say(`   update ${JSON.stringify(ch)} → ${p.result.ok ? "ok" : "refused: " + p.result.error} · stores ${p.updates[0] ? JSON.stringify(strip(JSON.parse(p.updates[0].description))) : "-"}`); }
  const logs = [{ type: "weight", animal: "Rex", grams: 0 }, { type: "weight", animal: "Rex", grams: -1500 }, { type: "feed", animal: "Rex", grams: 1e9, count: -2 }, { type: "feed", animal: "Rex", date: "2099-01-01" }, { type: "feed", animal: "Rex", date: "yesterday" }, { type: "reading", animal: "Rex", extra: { tempF: 999, rh: -5 } }, { type: "med", animal: "Rex", what: "Baytril", extra: { days: -3, doseMl: "lots" } }, { type: "sale", what: "Hatchling", price: -100, count: 0 }, { type: "freezer", item: "small_rat", kind: "buy", qty: -10, price: -20 }, { type: "bogus", animal: "Rex" }];
  for (const x of logs) { const p = RL.log(lists, x, Date.parse("2026-12-21T19:00:00Z")); say(`   log ${JSON.stringify(x)} → ${p.result.ok ? "ok" : "refused: " + p.result.error} · stores ${p.adds[0] ? JSON.stringify(strip(JSON.parse(p.adds[0].description))) : "-"}`); }
  // what Corkbark makes of three of them
  {
    const st = (ch) => item("Rex", { id: "rex", name: "Rex", species: "Ball Python", acquired: "2025-01-01", added: "2025-01-01", feedDays: 7, updated: 1, v: 1, ...ch }, "u-rex");
    for (const ch of [{ feedDays: -3 }, { feedDays: 0.5 }, { acquired: "2099-01-01" }, { tgt: { tDay: [90, 80] } }, { preyPct: [50, 5] }]) {
      const T = await L.boot({ store: seedStore({ animals: [st(ch)], log: [item("f", { id: "f", animalId: "rex", type: "feed", date: "2026-12-18", ts: 5, sortKey: Date.parse("2026-12-18T12:00:00Z") }, "u-f")], settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
      const a = T.R.model.byId.rex; say(`   Corkbark with ${JSON.stringify(ch)}: feedDays ${JSON.stringify(a.feedDays)} · "${a.statusText}" · targets ${JSON.stringify(a.targets.map((t) => [t.k, t.min, t.max]))} · preyPct ${JSON.stringify(a.preyPct)} · acquired ${a.acquired} · errors ${T.errors.length}`);
    }
  }

  // ---------- C. the card's Sex box ----------
  say("\n== C. The card's Edit → Sex box takes any text; Corkbark then");
  for (const sx of ["Mael", "🐍", "probably female", "0.1"]) {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { id: "rex", species: "Ball Python", sex: "Male", feedDays: 7 } }] }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn"); h.set("ed_sex", sx); await h.click("#edsave", 40);
    const rec = h.animal("Rex");
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", { ...rec, name: "Rex", updated: 1, v: 1 }, "a1")], settings: { pro: true } }) });
    const a = T.R.model.byId.rex; const BR = T.w.ReptileBreed;
    await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: "rex" }); await act(T, "atab", { t: "details" });
    say(`   card saved sex ${JSON.stringify(rec.sex)} (toast "${h.last()}") → Corkbark sex "${a.sex}" · Details "${(T.text("main").match(/Sex[^A-Z]*[A-Za-z🐍.0-9 ]{0,20}/) || [""])[0]}" · Pair button offered as male: ${/brpairnew/.test(T.$("main").innerHTML)}`);
  }

  // ---------- D. the importer: one cell, two columns ----------
  say("\n== D. Import A Spreadsheet: \"12/26\" (no year) in Hatched and in Acquired");
  {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
    await T.R.addFileBytes("animals.csv", enc(["Name,Species,Hatched,Acquired", "Bo,Corn Snake,12/26,12/26", "Cy,Corn Snake,2026-02-30,2026-02-30", "Di,Corn Snake,13/40/2025,13/40/2025"].join("\n"))); await sleep(80);
    say(`   sheet: ${T.sheet().slice(0, 400)}`);
    const sv = T.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(150); }
    T.R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); say(`   ${it.summary}: hatched ${JSON.stringify(d.hatched)} · acquired ${JSON.stringify(d.acquired)}`); });
    for (const it of T.R.db.lists.animals) { const d = JSON.parse(it.description); await act(T, "tab", { t: "animals" }); await act(T, "animal", { id: d.id }); await act(T, "atab", { t: "details" }); say(`   ${it.summary} details: ${(T.text("main").match(/Hatched.{0,40}/) || ["(no Hatched row)"])[0]}`); }
  }

  // ---------- E. competing inputs ----------
  say("\n== E1. Corkbark Fed: the Prey box starts as the animal's usual prey; picking another Feeder changes Prey Weight, not Prey");
  {
    const T = await L.boot({ store: seedStore({
      animals: [item("Rex", { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, prey: "Small Rat", freezerItem: "small_rat", acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1 }, "u-rex")],
      freezer: [item("Small Rat", { id: "small_rat", name: "Small Rat", grams: 40 }, "f1"), item("Weaned Rat", { id: "weaned_rat", name: "Weaned Rat", grams: 30 }, "f2")],
      log: [item("c1", { id: "c1", type: "freezer", item: "small_rat", kind: "count", qty: 10, date: "2026-12-01", ts: 1, sortKey: Date.parse("2026-12-01T12:00:00Z") }, "u-c1"), item("c2", { id: "c2", type: "freezer", item: "weaned_rat", kind: "count", qty: 10, date: "2026-12-01", ts: 2, sortKey: Date.parse("2026-12-01T12:00:01Z") }, "u-c2")],
      settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
    await act(T, "log", { kind: "feed", id: "rex" });
    const fz = T.$("#f_fz"); say(`   form opens: Feeder ${fz && fz.value} · Prey "${T.$("#f_prey").value}" · Prey Weight "${T.$("#f_preyg").value}"`);
    fz.value = "weaned_rat"; fz.dispatchEvent(new T.w.Event("change", { bubbles: true })); await sleep(20);
    say(`   after picking Weaned Rat: Prey "${T.$("#f_prey").value}" · Prey Weight "${T.$("#f_preyg").value}" · Take One Out ${T.$("#f_pull") && T.$("#f_pull").checked}`);
    T.$('#sheethost [data-act="save"]').click(); await sleep(150);
    const fed = T.R.db.lists.log.map((x) => JSON.parse(x.description)).filter((d) => d.type === "feed").pop();
    say(`   saved feed: prey ${JSON.stringify(fed && fed.prey)} · preyG ${fed && fed.preyG} · freezerItem ${fed && fed.freezerItem} · toast "${T.toast()}"`);
    say(`   freezer now: ${T.R.model.freezer.map((f) => `${f.name} ${f.count}`).join(", ")} · History: ${(T.R.model.byId.rex.lastFeed ? T.R.model.byId.rex.lastFeed.d.prey : "")}`);
  }
  say("\n== E2. Candled: Good typed, the Slugs box left as it starts (0)");
  {
    const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
    const T = await L.boot({ store: seedStore({
      animals: [item("Luna", { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", updated: 1, v: 1 }, "u-luna")],
      log: [item("c", { id: "c1", animalId: "luna", type: "clutch", count: 8, date: "2026-11-25", ts: 3, sortKey: sk("2026-11-25", 3), updated: 1, v: 1 }, "u-c1")],
      settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
    await act(T, "brcandle", { id: "c1" });
    say(`   Candled sheet: ${T.sheet().slice(0, 300)}`);
    say(`   boxes start as: Good "${T.$("#b_good").value}" · Slugs "${T.$("#b_slugs").value}"`);
    T.fill("b_good", "5"); T.$('#sheethost [data-act="save"]').click(); await sleep(150);
    { const c = T.w.ReptileBreed.build(T.R.model).byId.c1; say(`   the clutch now: ${JSON.stringify({ eggs: c.eggs, good: c.good, slugs: c.slugs, stillIncubating: c.left, hatched: c.hatched, lost: c.lost })} (3 of the 8 eggs are in no count)`); }
    const cd = T.R.db.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === "candle");
    say(`   stored candle: ${JSON.stringify(cd && strip(cd))} · toast "${T.toast()}"`);
    await act(T, "editlog", { uid: T.R.db.lists.log.find((x) => JSON.parse(x.description).type === "candle").uid });
    say(`   reopened: Good "${T.$("#b_good") && T.$("#b_good").value}" · Slugs "${T.$("#b_slugs") && T.$("#b_slugs").value}"`);
    T.fill("b_good", "6"); T.$('#sheethost [data-act="save"]').click(); await sleep(150);
    say(`   Good changed to 6, Slugs not touched: ${T.sherr ? "" : ""}${sherr(T) || "saved"} · stored ${JSON.stringify(strip(T.R.db.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === "candle")))}`);
  }
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r6-junk.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r6-junk.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
