// R8 part C: Corkbark Add An Animal / Edit Animal with a gear piece and Replace Every left blank (no schedule, as the
// form's hint allows) after R7's script-copy gear check (reptilelogic.js: every is read as "days1", 1 to 3,650).
// Run: REPO=<checkout> node r8-gearblank.js   (output OUT/out/r8-gearblank.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
(async () => {
  for (const every of ["", "   ", "90"]) {
    const T = await L.boot({ store: seedStore({ settings: { pro: true } }) });
    await T.tab("animals"); await T.click('[data-act="addanimal"]');
    T.fill("a_name", "Gus"); T.fill("a_species", "Leopard Gecko"); T.fill("a_gear0", "Cork Hide"); T.fill("a_gevery0", every);
    const hint = (T.$("#a_gevery0") || {}).placeholder;
    await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const a = T.R.db.lists.animals[0] ? JSON.parse(T.R.db.lists.animals[0].description) : null;
    say(`Add An Animal, gear "Cork Hide", Replace Every ${J(every)} (box placeholder ${J(hint)}): toast ${J(T.toast())} · sheet error ${J(sherr(T))} · stored gear ${J(a && a.gear)}`);
  }
  for (const every of ["", "60"]) {
    const rex = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", gear: [{ name: "Thermostat", every: 180, last: "2026-06-01" }], updated: 1, v: 1 };
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100);
    T.fill("a_gear1", "Cork Hide"); T.fill("a_gevery1", every);
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals");
    say(`Edit Animal (Rex has Thermostat every 180): add "Cork Hide" with Replace Every ${J(every)}: toast ${J(T.toast())} · sheet error ${J(sherr(T))} · ${ch.length ? "stored gear " + J(ch[0].after.gear) : "nothing written"}`);
  }
  // an existing piece with no schedule (every 0, as Corkbark saved it before R7): change only its name
  {
    const rex = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", gear: [{ name: "Cork Hide", every: 0, last: "2026-11-01" }], updated: 1, v: 1 };
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100);
    T.fill("a_gear0", "Cork Hide Big");
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals");
    say(`Edit Animal: rename a stored no-schedule piece (every 0) "Cork Hide" → "Cork Hide Big": toast ${J(T.toast())} · ${ch.length ? "stored gear " + J(ch[0].after.gear) : "nothing written"}`);
  }
  {
    const rex = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", gear: [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }], updated: 1, v: 1 };
    for (const nm of ["Thermostat 2", "thermostat"]) {
      const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], settings: { pro: true } }) });
      const before = T.R.model.byId.rex.gearList[0];
      await act(T, "editanimal", { id: "rex" }, 100);
      T.fill("a_gear0", nm);
      const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
      const ch = diff(s0, snap(T)).filter((c) => c.list === "animals"); const g = T.R.model.byId.rex.gearList[0];
      say(`Edit Animal: rename "Thermostat" (kind heat, every 180, last Jun 1, overdue) → ${J(nm)}, nothing else: toast ${J(T.toast())} · stored gear ${ch.length ? J(ch[0].after.gear) : "(nothing written)"} · page before ${J([before.name, before.due, before.late])} after ${J([g.name, g.due, g.late])}`);
    }
  }
  for (const cfg of [{ use_logic: true }, {}]) {
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7, gear: [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01" }] } }] }, { config: cfg }); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn");
    h.set("ed_gname_1", "Cork Hide"); h.set("ed_gevery_1", "");
    const n0 = h.toasts.length; await h.click("#edsave", 80);
    const call = h.scriptCalls("reptile_update").pop();
    say(`Card (${cfg.use_logic ? "use_logic: the script copy" : "default: the rig's stand-in scripts, before the R7 prompt"}): add gear "Cork Hide" with Every blank → toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · stored gear ${J(h.animal("Rex").gear)}${call ? " · sent " + J(call.data.changes.gear) : ""}`);
  }
  const OUT = path.join(__dirname, "..", "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r8-gearblank.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
