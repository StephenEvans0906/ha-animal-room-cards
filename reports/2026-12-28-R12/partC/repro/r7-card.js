// R7 part C (2), the Reptiles dashboard card (cards/reptile-room-card.js): class 3 (saves that change what wasn't touched)
// and class 2 (two readers) on the shapes R6's new readers take.
//  1. Edit Animal saved with nothing changed, then with only Notes changed, on an animal in the shapes the R6 readers read
//     (targets as text items, prey % as text, gear Last "06/01/2026", care "every 2 days", careSet "12/01/2026", sex "0.1")
//  2. Edit Entry (✏️) on entries only Corkbark writes (breeding, care, gear, bulb, dose, move, brumation, a dusted feed):
//     nothing changed, then only the note changed; every other stored field is compared
// Run: REPO=<checkout> node r7-card.js   (output out/r7-card.txt)
const fs = require("fs"), path = require("path");
const CR = require("./card-rig.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const IGN = new Set(["updated", "v"]);
const fdiff = (b, a) => { const o = []; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { if (IGN.has(k)) continue; if (!(k in a)) o.push(`${k}: ${J(b[k])} → (gone)`); else if (!(k in b)) o.push(`${k}: (new) ${J(a[k])}`); else if (J(a[k]) !== J(b[k])) o.push(`${k}: ${J(b[k])} → ${J(a[k])}`); } return o; };
const sk = (d, n) => Date.parse(d + "T12:00:00-07:00") + n;
(async () => {
  const ace = { id: "ace", name: "Ace", species: "Ball Python", sex: "0.1", feedDays: "2 weeks", preyPct: "10-15%", tgt: { tDay: ["84°F", "88°F"], rhDay: "55-65%" }, care: { mist: "every 2 days", water: 3 }, careSet: { mist: "12/01/2026" },
    gear: [{ name: "UVB Tube", kind: "uvb", every: "180 days", last: "06/01/2026" }], qSince: "12/01/2026", qDays: "60 days", price: "$150", acquired: "Spring 2024", notes: "calm", careOwn: [{ k: "own_x", name: "Perch Check", every: 14 }], updated: 1, v: 1 };
  const seed = () => ({ "todo.reptiles": [{ uid: "a1", summary: "Ace", description: { ...ace } }, { uid: "a2", summary: "Bo", description: { id: "bo", name: "Bo", species: "Ball Python", sex: "Male", feedDays: 7 } }] });
  say("== 1. Edit Animal on the card");
  for (const step of ["nothing", "notes"]) {
    const h = CR.make(seed()); await h.ready();
    await h.click("[data-open='a1']"); await h.click("#editbtn");
    const shown = Object.fromEntries(h.qa("input,select,textarea").filter((x) => x.id && x.id.startsWith("ed_") && x.value !== "" && x.type !== "checkbox").map((x) => [x.id, x.value]));
    if (step === "notes") h.set("ed_notes", "calm, eats well");
    const n0 = h.toasts.length; await h.click("#edsave", 60);
    const after = h.animal("Ace"); delete after._uid;
    const ch = fdiff(ace, after);
    say(`   ${step === "nothing" ? "nothing changed" : "only Notes changed"}: toast ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · ${ch.length ? "WROTE " + ch.join(" · ") : "nothing written"}`);
    if (step === "nothing") say(`      the form showed ${J(shown)}`);
  }
  say("\n== 2. Edit Entry on the card, on entries Corkbark writes");
  const E = [
    ["clutch", { type: "clutch", count: 8, good: 6, slugs: 2, incName: "Hovabator", incF: 88, incRh: 90, method: "Vermiculite", expect: "2027-01-28", mateId: "bo", what: "Bo" }],
    ["clutch (HA chat, 11/30/2026)", { type: "clutch", count: "8", incF: "88°F", method: "perlite" }, "11/30/2026"],
    ["candle", { type: "candle", clutchId: "c1", good: 6, slugs: 2 }],
    ["pair", { type: "pair", mateId: "bo", what: "Bo" }],
    ["care", { type: "care", care: "mist", what: "Misted" }],
    ["gear", { type: "gear", what: "UVB Tube" }],
    ["bulb", { type: "bulb", bulb: "b1", what: "Arcadia T5" }],
    ["dose", { type: "dose", what: "Baytril", doseMl: 0.2 }],
    ["move", { type: "move", what: "Rack 2" }],
    ["brum", { type: "brum", what: "Started", phase: "start" }],
    ["feed (dusted, live)", { type: "feed", prey: "Cricket", count: 6, dust: "calcium", dusted: true, live: true }],
    ["reading (night)", { type: "reading", tempF: 76, rh: 70, night: true }],
    ["handle (minutes)", { type: "handle", minutes: 10 }],
  ];
  for (const [label, d, date] of E) {
    const ed = { id: "e1", animalId: "ace", date: date || "2026-12-18", sortKey: sk("2026-12-18", 1), ts: 1, note: "old note", updated: 1, v: 1, ...d };
    for (const step of ["nothing", "note"]) {
      const h = CR.make({ ...seed(), "todo.reptile_log": [{ uid: "l1", summary: `2026-12-18 · Ace · ${label}`, description: { ...ed } }] }); await h.ready();
      await h.click("[data-open='a1']");
      const btn = h.qa("[data-editlog]").find((b) => b.dataset.editlog === "l1");
      if (!btn) { say(`   ${label}: no ✏️ on its line`); break; }
      btn.click(); await h.tick(30);
      const shown = Object.fromEntries(h.qa("input,select,textarea").filter((x) => x.id && x.id.startsWith("le_")).map((x) => [x.id, x.value]));
      if (step === "note") { const n = h.qa("#le_note")[0]; if (n) h.set("le_note", "new note"); }
      const n0 = h.toasts.length; await h.click("#lesave", 50);
      const it = h.data["todo.reptile_log"].find((x) => x.uid === "l1"), after = JSON.parse(it.description);
      const ch = fdiff(ed, after).filter((x) => !(step === "note" && /^note:/.test(x)));
      say(`   ${label} · ${step === "nothing" ? "nothing changed" : "only the note changed"}: ${J(h.toasts.slice(n0).map((x) => x.message).join(" | "))} · ${ch.length ? "ALSO WROTE " + ch.join(" · ") : "nothing else written"} · summary ${J(it.summary)}${step === "nothing" ? ` · shown ${J(shown)}` : ""}`);
    }
  }
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r7-card.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r7-card.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
