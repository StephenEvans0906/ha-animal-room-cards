// R10 part C: two small no-change cases. (1) Corkbark Edit Animal: changing only the Every of an own care item whose older
// name is over 40 characters cuts and recases the name. (2) Changing only the Every of a gear piece whose older name is
// over 60: Corkbark and the card (use_logic) refuse it, the card's default mode saves it.
// Run: REPO=<checkout> node r10-misc.js   (output OUT/out/r10-misc.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"); const CR = require("../card-rig.js");
const { item, seedStore, act } = L; const J = JSON.stringify;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  {
    const rec = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", careOwn: [{ k: "own_perch", name: "Perch Check " + "p".repeat(38), every: 14 }], care: { own_perch: 14 }, updated: 1, v: 1 };
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rec, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_own_e0", "10"); await T.click('#sheethost [data-act="save"]', 150);
    const a = JSON.parse(T.R.db.lists.animals[0].description);
    say(`(1) Corkbark own care "${rec.careOwn[0].name}" (${rec.careOwn[0].name.length} ch), Every 14 → 10: ${T.toast()} · stored ${J(a.careOwn)}`);
  }
  {
    const gear = [{ name: "Thermostat " + "t".repeat(59), kind: "heat", every: 180, last: "2026-06-01" }];
    const rec = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", gear, updated: 1, v: 1 };
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rec, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100); T.fill("a_gevery0", "90"); await T.click('#sheethost [data-act="save"]', 150);
    say(`(2) Corkbark gear named 70 characters, Every 180 → 90: ${T.toast()} · stored every ${J(JSON.parse(T.R.db.lists.animals[0].description).gear[0].every)}`);
    for (const cfg of [{}, { use_logic: true }]) {
      const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rec }] }, { config: cfg }); await h.ready();
      await h.click("[data-open='a1']"); await h.click("#editbtn"); h.set("ed_gevery_0", "90"); const n0 = h.toasts.length; await h.click("#edsave", 80);
      say(`    card ${cfg.use_logic ? "use_logic" : "default"}: ${J(h.toasts.slice(n0).map((t) => t.message).join(" | "))} · stored every ${J(h.animal("Rex").gear[0].every)}`);
    }
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r10-misc.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
