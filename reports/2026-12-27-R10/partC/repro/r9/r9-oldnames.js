// R9 part C: Edit Animal on records saved before R8's text limits (Corkbark e743c5c and earlier saved any length; the card's
// boxes still have no limit): a 70-character name, a lower-case name, a 100-character species, a 70-character gear name.
// Only Notes is typed. Run: REPO=<checkout> node r9-oldnames.js   (output OUT/out/r9-oldnames.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js");
const CR = require("../card-rig.js");
const { item, seedStore, sleep, act, snap, diff, sherr } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
(async () => {
  const cases = [
    ["name 70 characters", { name: "Rex " + "r".repeat(66) }],
    ["name 70 characters, every word capitalized", { name: "Pastel Lesser Clown Het Pied Female 2024 From Bob Smith Reptiles #12A" }],
    ["name 68 characters as an older importer kept it (lower-case words)", { name: "Pastel lesser clown het pied female 2024 from Bob Smith reptiles #12" }],
    ["name in lower case \"rex\"", { name: "rex" }],
    ["species 100 characters", { species: "Ball Python " + "p".repeat(88) }],
    ["gear name 70 characters", { gear: [{ name: "Thermostat " + "t".repeat(59), every: 180, last: "2026-06-01" }] }],
    ["notes 2,500 characters (Notes is the box typed in)", { notes: "n".repeat(2500) }],
  ];
  for (const [label, x] of cases) {
    const rec = { id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, ...x };
    const T = await L.boot({ store: seedStore({ animals: [item(rec.name, rec, "u-rex")], settings: { pro: true } }) });
    await act(T, "editanimal", { id: "rex" }, 100);
    T.fill("a_notes", (x.notes ? x.notes : "") + " calm");
    const s0 = snap(T); await T.click('#sheethost [data-act="save"]'); await sleep(150);
    const ch = diff(s0, snap(T)).filter((c) => c.list === "animals");
    say(`Corkbark Edit Animal, ${label}, only Notes typed: toast ${J(T.toast())} · error ${J(sherr(T))} · ${ch.length ? "wrote " + J(Object.keys(ch[0].after).filter((k) => J(ch[0].after[k]) !== J(ch[0].before[k]) && !["updated", "v"].includes(k))) + (ch[0].after.name !== ch[0].before.name ? ` (name ${J(ch[0].before.name).slice(0, 30)} → ${J(ch[0].after.name).slice(0, 30)})` : "") : "nothing written"}`);
    for (const cfg of [{ use_logic: true }]) {
      const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: rec.name, description: rec }] }, { config: cfg }); await h.ready();
      await h.click("[data-open='a1']"); await h.click("#editbtn"); h.set("ed_notes", (x.notes ? x.notes : "") + " calm"); const n0 = h.toasts.length; await h.click("#edsave", 80);
      say(`   card (use_logic), same: toast ${J(h.toasts.slice(n0).map((t) => t.message).join(" | "))}`);
    }
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, "r9-oldnames.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
