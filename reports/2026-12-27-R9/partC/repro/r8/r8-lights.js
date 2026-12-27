// R8 part C: the dashboard card's Lights On / Lights Off targets (tgt.dayStart / tgt.dayEnd) against R7's
// "Unknown Target" refusal in reptilelogic.js (and the R7 HA prompt, which asks the live scripts for the same check).
// A. the card with use_logic (the bundled script copy): set Lights On 7 / Off 19 in Edit Animal → Save
// B. ReptileLogic.update with the card's own call (what the live script does once the R7 prompt is applied)
// C. the card with use_logic on an animal that already has Lights On / Off: change only the Day target; then Lights On
// D. Corkbark: Hand Over Records of that animal → Import on another phone
// E. Corkbark: Edit Animal on that animal: nothing changed; then only the Day target max changed (is dayStart kept?)
// Run: REPO=<checkout> node r8-lights.js   (output OUT/out/r8-lights.txt)
const fs = require("fs"), path = require("path");
const CR = require("../card-rig.js");
const L = require("../lib.js");
const { act, item, seedStore, sleep, snap, diff, sherr } = L;
const RL = require(path.join(L.REPO, "app/www/reptilelogic.js"));
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const kyle = (tgt) => ({ id: "kyle", name: "Kyle", species: "Veiled Chameleon", sex: "Male", feedDays: 3, acquired: "2025-01-01", tgt, updated: 1, v: 1 });
(async () => {
  say("== A. Card (use_logic: true): Edit Animal → Lights On 7, Lights Off 19 → Save");
  {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Kyle", description: kyle({ tDay: [75, 85] }) }] }, { config: { use_logic: true } }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn");
    h.set("ed_t_dayStart", "7"); h.set("ed_t_dayEnd", "19");
    const n0 = h.toasts.length; await h.click("#edsave", 80);
    say(`   toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored tgt ${J(h.animal("Kyle").tgt)} · edit sheet still open ${!!h.$("edsave")}`);
  }
  say("\n== A2. Card (default: the rig's stand-in scripts, read 2026-12-23, before the R7 prompt): the same");
  {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Kyle", description: kyle({ tDay: [75, 85] }) }] }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn");
    h.set("ed_t_dayStart", "7"); h.set("ed_t_dayEnd", "19");
    const n0 = h.toasts.length; await h.click("#edsave", 80);
    const call = h.scriptCalls("reptile_update").pop();
    say(`   toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored tgt ${J(h.animal("Kyle").tgt)} · the card sent reptile_update ${J(call && call.data)}`);
  }
  say("\n== B. ReptileLogic.update with the card's call (the live script after docs/playbook/ha-prompt-2026-12-27-r7-corkbark.md)");
  {
    const lists = { "todo.reptiles": [{ uid: "a1", summary: "Kyle", description: J(kyle({ tDay: [75, 85] })) }], "todo.reptile_freezer": [] };
    for (const ch of [{ tgt: { dayStart: 7, dayEnd: 19 } }, { tgt: { dayStart: 7 } }]) {
      const p = RL.update(lists, { animal: "Kyle", changes: ch }, Date.parse("2026-12-21T19:00:00Z"));
      say(`   update ${J(ch)} → ${p.result.ok ? "ok" : "refused: " + p.result.error}`);
    }
  }
  say("\n== C. Card (use_logic) on Kyle with Lights On 7 / Off 19 already stored");
  for (const step of ["day max 85 → 86", "Lights On 7 → 8"]) {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Kyle", description: kyle({ tDay: [75, 85], dayStart: 7, dayEnd: 19 }) }] }, { config: { use_logic: true } }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn");
    if (step.startsWith("day")) h.set("ed_t_tDay_1", "86"); else h.set("ed_t_dayStart", "8");
    const n0 = h.toasts.length; await h.click("#edsave", 80);
    say(`   ${step}: toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored tgt ${J(h.animal("Kyle").tgt)}`);
  }
  say("\n== D. Corkbark: Hand Over Records of Kyle (Lights On / Off stored, as the card writes them) → Import on another phone");
  {
    const T = await L.boot({ store: seedStore({ animals: [item("Kyle", kyle({ tDay: [75, 85], dayStart: 7, dayEnd: 19 }), "u-kyle")], log: [item("2026-12-20 · Kyle · Weighed", { id: "w1", animalId: "kyle", type: "weight", grams: 52, date: "2026-12-20", sortKey: 1, updated: 1, v: 1 }, "u-w1")], settings: { pro: true } }) });
    const it = T.R.db.lists.animals[0], IM = T.w.CorkbarkImport;
    const h = IM.makeHandover(it, T.R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-24T10:00:00Z", photo: "" });
    const T3 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T3.R.addFileBytes("r.json", new TextEncoder().encode(h)); await sleep(80);
    say(`   sheet: ${T3.sheet().slice(0, 300)}`);
    const sv = T3.$('#sheethost [data-act="save"]'); if (sv) { sv.click(); await sleep(150); }
    say(`   Add → toast ${J(T3.toast())} · animals on the new phone ${T3.R.db.lists.animals.length} · entries ${T3.R.db.lists.log.length} · sheet error ${J(sherr(T3))}`);
    // control: the same record without dayStart / dayEnd
    const T4 = await L.boot({ store: seedStore({ animals: [item("Kyle", kyle({ tDay: [75, 85] }), "u-kyle")], settings: { pro: true } }) });
    const h4 = IM.makeHandover(T4.R.db.lists.animals[0], [], { names: {}, appName: "Corkbark", made: "2026-12-24T10:00:00Z", photo: "" });
    const T5 = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T5.R.addFileBytes("r.json", new TextEncoder().encode(h4)); await sleep(80);
    const sv5 = T5.$('#sheethost [data-act="save"]'); if (sv5) { sv5.click(); await sleep(150); }
    say(`   control (no Lights On / Off): toast ${J(T5.toast())} · animals ${T5.R.db.lists.animals.length}`);
  }
  say("\n== E. Corkbark: Edit Animal on Kyle with Lights On / Off stored");
  for (const step of ["nothing", "day max 85 → 86"]) {
    const T = await L.boot({ store: seedStore({ animals: [item("Kyle", kyle({ tDay: [75, 85], dayStart: 7, dayEnd: 19 }), "u-kyle")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "kyle" }, 100);
    if (step !== "nothing") T.fill("a_t_tDay_1", "86");
    const s0 = snap(T); const b = T.$('#sheethost [data-act="save"]'); if (b) { b.click(); await sleep(120); }
    const ch = diff(s0, snap(T));
    say(`   ${step}: toast ${J(T.toast())} · ${ch.length ? ch.map((c) => `${c.summary}: tgt ${J(c.before && c.before.tgt)} → ${J(c.after && c.after.tgt)}`).join(" · ") : "nothing written"}`);
  }
  say("\n== F. Corkbark: Make Animals from a clutch whose mother has Lights On / Off stored (no guide targets)");
  for (const tg of [{ tDay: [80, 88], dayStart: 7, dayEnd: 19 }, { tDay: [80, 88] }]) {
    const luna = { id: "luna", name: "Luna", species: "Leopard Gecko", sex: "Female", group: "lizard", feedDays: 7, acquired: "2024-01-01", tgt: tg, updated: 1, v: 1 };
    const log = [item("2026-10-01 · Luna · Clutch Laid · 4", { id: "c1", animalId: "luna", type: "clutch", count: 4, good: 4, date: "2026-10-01", sortKey: Date.parse("2026-10-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-c1"),
      item("2026-12-01 · Luna · Hatched · 2", { id: "h1", animalId: "luna", type: "hatch", clutchId: "c1", count: 2, date: "2026-12-01", sortKey: Date.parse("2026-12-01T12:00:00-07:00"), updated: 1, v: 1 }, "u-h1")];
    const T = await L.boot({ store: seedStore({ animals: [item("Luna", luna, "u-luna")], log, settings: { pro: true } }) });
    await act(T, "brhatchlings", { id: "c1" }, 120);
    const opened = T.sheet().slice(0, 120);
    await act(T, "brmakeall", {}, 200);
    say(`   mother tgt ${J(tg)}: sheet "${opened}" → toast ${J(T.toast())} · animals now ${T.R.db.lists.animals.length} · sheet error ${J(sherr(T))}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-lights.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
