// R7 part C (2): new cases in Corkbark (apps/reptile) for the four classes.
//  A. Hand Over Records: values R6 didn't try (a file's own sortKey, careSet in the future, a 9,999-egg clutch, an
//     expected hatch in 2099, a name of spaces, a care entry for no schedule, a null care value, minutes -30)
//  B. Breeding Edit, competing inputs: Eggs Laid changed on an old clutch (Good 6, Slugs 2); Kind flipped and back
//  C. Feeder cultures (rfeeders.js): Edit → Save with nothing changed
//  D. Import A Spreadsheet: junk in every column (a list of animals, then a log)
//  E. Supplies, two readers (owner link): Corkbark's Restocked / Low on a supply the card counted, read back by the card
// Run: REPO=<checkout> node r7-corkbark.js   (output out/r7-corkbark.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const CR = require("./card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const enc = (s) => new TextEncoder().encode(s);
const NOW = Date.parse("2026-12-21T19:00:00Z");
const sk = (d, n) => Date.parse(d + "T15:00:00Z") + n;
const IGN = new Set(["updated", "v"]);
const strip = (d) => Object.fromEntries(Object.entries(d || {}).filter(([k]) => !["id", "importKey", "ts", "updated", "v", "source", "animalId"].includes(k)));
function fieldDiff(b, a) {
  if (!b || !a) return [b ? "record REMOVED" : "record ADDED"];
  const out = [];
  for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) {
    if (IGN.has(k)) continue;
    if (!(k in a)) out.push(`${k}: ${J(b[k])} → (gone)`); else if (!(k in b)) out.push(`${k}: (new) ${J(a[k])}`); else if (J(a[k]) !== J(b[k])) out.push(`${k}: ${J(b[k])} → ${J(a[k])}`);
  }
  return out;
}
const save = async (T, ms = 150) => { const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(ms); } return !!b; };
const setv = (T, id, v) => { const e = T.w.document.getElementById(id); e.value = v; e.dispatchEvent(new T.w.Event("input", { bubbles: true })); e.dispatchEvent(new T.w.Event("change", { bubbles: true })); };
(async () => {
  // ---------- A ----------
  say("== A. Hand Over Records: values R6 didn't try");
  const ho = { format: "corkbark-handover", version: 1, app: "Corkbark", made: "2026-12-20T10:00:00Z", id: "junk2",
    animal: { name: "Ivy", species: "Crested Gecko", care: { mist: 3, water: null }, careSet: { mist: "2099-01-01" }, careOwn: [{ k: "own_a", name: "   ", every: 4 }], feedMode: "bogus", feedDays: 7, stage: "<b>x</b>" },
    log: [
      { id: "k1", type: "feed", date: "2026-12-01", prey: "Old Feed", sortKey: 9e15 },
      { id: "k2", type: "feed", date: "2026-12-19", prey: "Newest Feed", sortKey: Date.parse("2026-12-19T12:00:00Z") },
      { id: "k3", type: "clutch", date: "2026-12-01", count: 9999, expect: "2099-01-01" },
      { id: "k4", type: "care", date: "2026-12-18", care: "bogus" },
      { id: "k5", type: "handle", date: "2026-12-18", minutes: -30 },
      { id: "k6", type: "shed", date: "2026-02-30" },
    ] };
  {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }), now: NOW });
    await T.R.addFileBytes("records.json", enc(J(ho))); await sleep(80);
    say(`   sheet: ${T.sheet().slice(0, 700)}`);
    await save(T);
    say(`   toast: ${T.toast()}`);
    const it = T.R.db.lists.animals[0], a = it ? JSON.parse(it.description) : null;
    say(`   animal stored (summary ${J(it && it.summary)}): ${J(a && strip(a))}`);
    T.R.db.lists.log.forEach((x) => say(`   entry stored: ${J(strip(JSON.parse(x.description)))}`));
    const m = a && T.R.model.byId[a.id];
    if (m) {
      say(`   model: name ${J(m.name)} · last fed ${m.lastFeed ? `${m.lastFeed.d.date} "${m.lastFeed.d.prey}"` : "none"} · status "${m.statusText}" · care ${J(m.careDue.map((c) => [c.name, c.due, c.late]))}`);
      await act(T, "tab", { t: "animals" }); say(`   Animals list: ${T.text("main").slice(0, 200)}`);
      await act(T, "animal", { id: a.id }); await act(T, "atab", { t: "overview" }); say(`   overview: ${T.text("main").slice(0, 700)}`);
      const BR = T.w.ReptileBreed; if (BR) { const c = Object.values(BR.build(T.R.model).byId || {})[0]; if (c) say(`   clutch: ${J({ eggs: c.eggs, good: c.good, left: c.left, expect: c.expect || c.due })}`); }
    }
    say(`   errors: ${J(T.errors).slice(0, 300)}`);
  }
  // ---------- B ----------
  say("\n== B. Breeding Edit, competing inputs");
  {
    const luna = item("Luna", { id: "luna", name: "Luna", species: "Ball Python", sex: "Female", feedDays: 7, acquired: "2024-01-01", added: "2024-01-01", updated: 1, v: 1 }, "u-luna");
    const clutch = item("2026-11-25 · Luna · Clutch Laid · 8", { id: "c1", animalId: "luna", type: "clutch", count: 8, good: 6, slugs: 2, date: "2026-11-25", sortKey: sk("2026-11-25", 1), ts: 1, updated: 1, v: 1 }, "u-c1");
    const boot = () => L.boot({ store: seedStore({ animals: [luna], log: [clutch], settings: { pro: true } }), now: NOW });
    // B1: Eggs Laid 8 → 10 only
    let T = await boot(); let before = snap(T);
    await act(T, "editlog", { uid: "u-c1" });
    say(`   B1 clutch Edit opens: Eggs ${J(T.$("#b_count").value)} · Good ${J(T.$("#b_good").value)} · Slugs ${J(T.$("#b_slugs").value)}`);
    setv(T, "b_count", "10"); await sleep(20);
    say(`      Eggs Laid typed 10 (nothing else touched): Good ${J(T.$("#b_good").value)} · Slugs ${J(T.$("#b_slugs").value)}`);
    await save(T);
    diff(before, snap(T)).forEach((d) => say(`      saved → toast "${T.toast()}" · ${d.summary}: ${fieldDiff(d.before, d.after).join(" · ")}`));
    // B2: Kind flipped to Live Birth and back to Eggs, nothing else
    T = await boot(); before = snap(T);
    await act(T, "editlog", { uid: "u-c1" });
    const kb = (v) => T.$(`#sheethost [data-act="brkind"][data-v="${v}"]`);
    if (kb("birth") && kb("eggs")) { kb("birth").click(); await sleep(40); kb("eggs").click(); await sleep(40); }
    say(`   B2 Kind → Live Birth → Eggs: boxes Eggs ${J(T.$("#b_count") && T.$("#b_count").value)} · Good ${J(T.$("#b_good") && T.$("#b_good").value)} · Slugs ${J(T.$("#b_slugs") && T.$("#b_slugs").value)}`);
    await save(T);
    const d2 = diff(before, snap(T)); say(`      saved → toast "${T.toast()}"${d2.length ? " · " + d2.map((d) => `${d.summary}: ${fieldDiff(d.before, d.after).join(" · ")}`).join(" | ") : " · nothing written"}`);
    // B3: Candled on the same clutch, a new one: Slugs typed first (3), then Good (4)
    T = await boot();
    await act(T, "brcandle", { id: "c1" });
    setv(T, "b_slugs", "3"); await sleep(10); const g1 = T.$("#b_good").value; setv(T, "b_good", "4"); await sleep(10);
    say(`   B3 new Candled: Slugs typed 3 → Good shows ${J(g1)}; then Good typed 4 → Slugs ${J(T.$("#b_slugs").value)}`);
    await save(T); say(`      saved → ${sherr(T) || T.toast()}`);
  }
  // ---------- C ----------
  say("\n== C. Feeder cultures: Edit → Save with nothing changed");
  {
    const cultures = [{ id: "cf-1", name: "fruit flies #1", kind: "ff", started: "2026-12-10", restart: 14, care: null, level: "low", lastCare: "" }, { id: "cf-2", name: "Dubia Colony", kind: "dubia", started: "12/01/2026", restart: null, care: "3", level: "ok", lastCare: "2026-12-19", extra: "kept" }];
    for (const c of cultures) {
      const T = await L.boot({ store: seedStore({ settings: { pro: true, cultures } }), now: NOW });
      const b0 = J(T.R.db.settings.cultures);
      await act(T, "cfedit", { id: c.id });
      const shown = Object.fromEntries(["cf_name", "cf_start", "cf_restart", "cf_care"].map((id) => [id, T.$("#" + id) ? T.$("#" + id).value : null]));
      await save(T);
      const after = (T.R.db.settings.cultures || []).find((x) => x.id === c.id), before = JSON.parse(b0).find((x) => x.id === c.id);
      const fd = fieldDiff(before, after);
      say(`   ${c.name} (${J({ started: c.started, restart: c.restart, care: c.care })}): toast "${T.toast()}" · ${fd.length ? "WROTE " + fd.join(" · ") : "nothing changed"} · shown ${J(shown)}`);
    }
  }
  // ---------- D ----------
  say("\n== D. Import A Spreadsheet: junk in every column");
  {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }), now: NOW });
    const csv = ["Name,Species,Sex,Hatched,Acquired,Morph,Hets,Enclosure,Notes,Temp,Humidity",
      `"<b>Bold</b>",Corn Snake,probably female,2026-12-01,2026-12-01,${"m".repeat(300)},het?,Rack 1,ok,999,500%`,
      `"   ",Corn Snake,M,,,,,,,,`,
      `Zed,"${"s".repeat(400)}",🐍,1800-01-01,1850-06-01,,,,"${"n".repeat(5000)}",abc,-5`,
      `Ann,Ball Python,F,2026-12-01,2026-11-01,,,,,"88-90°F","55-65%"`].join("\n");
    await T.R.addFileBytes("animals.csv", enc(csv)); await sleep(100);
    say(`   animals sheet: ${T.sheet().slice(0, 700)}`);
    await save(T, 200);
    T.R.model.animals.forEach((a) => say(`   model ${J(a.name)}: targets ${J(a.targets.map((t) => [t.k, t.min, t.max]))} · sex ${J(a.sex)}`));
    T.R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); let s = J(strip(d)); if (s.length > 400) s = s.slice(0, 400) + `… (${s.length})`; say(`   stored ${J(it.summary).slice(0, 60)}: ${s}`); });
    // a log for Ann
    const log = ["Animal,Date,Event,Weight,Prey,Prey Weight,Count,Shed,Length,Temp,Humidity",
      "Ann,2026-12-10,Weighed,-5,,,,,,,", "Ann,2026-12-11,Weighed,99999999,,,,,,,", "Ann,2026-12-12,Weighed,abc,,,,,,,",
      "Ann,2026-12-13,Fed,,Mouse,-3,1000000000,,,,", "Ann,2099-01-01,Fed,,Mouse,10,1,,,,", "Ann,2026-12-14,Shed,,,,,<b>bad</b>,,,",
      "Ann,2026-12-15,Temp,,,,,,,999,500", "Ann,2026-12-16,Weighed,,,,,,-40,,", "Ann,2026-02-30,Fed,,Mouse,10,1,,,,"].join("\n");
    const b4 = T.R.db.lists.log.length;
    await T.R.addFileBytes("log.csv", enc(log)); await sleep(100);
    say(`   log sheet: ${T.sheet().slice(0, 900)}`);
    await save(T, 300);
    say(`   log import saved → toast "${T.toast()}" · sheet error ${J(sherr(T))} · sheet still open ${!!T.$('#sheethost [data-act="save"]')}`);
    T.R.db.lists.log.slice(b4).forEach((it) => say(`   log stored: ${J(strip(JSON.parse(it.description)))}`));
    say(`   errors: ${J(T.errors).slice(0, 300)}`);
  }
  // ---------- E ----------
  say("\n== E. Supplies, two readers (Corkbark and the card read todo.reptile_supplies over the owner link)");
  {
    const sups = [{ uid: "s1", summary: "Paper Towels", description: { id: "pt", name: "Paper Towels", qty: 0, low: 1, level: "out", updated: 1, v: 1 } },
      { uid: "s2", summary: "Calcium", description: { id: "ca", name: "Calcium", qty: 5, low: 1, level: "ok", updated: 1, v: 1 } }];
    const T = await L.boot({ store: seedStore({ supplies: sups.map((s) => item(s.summary, s.description, s.uid)), settings: { pro: true } }), now: NOW });
    await act(T, "suplevel", { id: "pt", v: "ok" }); await sleep(40); const t1 = T.toast();
    await act(T, "suplevel", { id: "ca", v: "low" }); await sleep(40); const t2 = T.toast();
    const back = T.R.db.lists.supplies.map((it) => ({ uid: it.uid, summary: it.summary, description: JSON.parse(it.description) }));
    say(`   Corkbark: Paper Towels (qty 0, Out) → Restocked: "${t1}" · Calcium (qty 5) → Low: "${t2}"`);
    back.forEach((s) => say(`      stored ${s.summary}: ${J(strip(s.description))}`));
    say(`      Corkbark reads: ${J(T.R.model.supplies.map((x) => [x.name, x.level]))}`);
    const h = CR.make({ "todo.reptile_supplies": back }); await h.ready();
    const card = h.el ? h.el : null;
    const c = h.w.document.querySelector("reptile-room-card");
    const list = c && c._supplies ? c._supplies() : [];
    say(`      the card reads: ${J(list.map((x) => ({ name: x.name, qty: x.qty, level: x.level, isLow: x.isLow, out: x.out })))}`);
    say(`      the card's main page Supplies: ${(c && c.shadowRoot ? c.shadowRoot.textContent.replace(/\s+/g, " ").match(/📦 Supplies.{0,160}/) || [""] : [""])[0]}`);
  }
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r7-corkbark.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r7-corkbark.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
