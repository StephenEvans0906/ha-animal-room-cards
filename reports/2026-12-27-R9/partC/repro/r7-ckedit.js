// R7 part C (2), class 3, Corkbark: Edit Animal on the shapes R6's new readers take (targets as text items ["84°F","88°F"],
// prey % "10-15%", gear Last "06/01/2026" + every "180 days", care "every 2 days", careSet "12/01/2026", sex "0.1"),
// saved with nothing changed, then with only Notes changed. Also For Sale and a bulb (went in "06/01/2026") with one box changed.
// Run: REPO=<checkout> node r7-ckedit.js   (output out/r7-ckedit.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { item, seedStore, sleep, act, snap, diff, sherr, sheetOpen } = L;
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const J = JSON.stringify;
const IGN = new Set(["updated", "v"]);
const fdiff = (b, a) => { if (!b || !a) return ["record " + (b ? "removed" : "added")]; const o = []; for (const k of new Set([...Object.keys(b), ...Object.keys(a)])) { if (IGN.has(k)) continue; if (!(k in a)) o.push(`${k}: ${J(b[k])} → (gone)`); else if (!(k in b)) o.push(`${k}: (new) ${J(a[k])}`); else if (J(a[k]) !== J(b[k])) o.push(`${k}: ${J(b[k])} → ${J(a[k])}`); } return o; };
(async () => {
  const ace = { id: "ace", name: "Ace", species: "Ball Python", sex: "0.1", feedDays: "2 weeks", preyPct: "10-15%", tgt: { tDay: ["84°F", "88°F"], rhDay: "55-65%" }, care: { mist: "every 2 days", water: 3 }, careSet: { mist: "12/01/2026" },
    gear: [{ name: "UVB Tube", kind: "uvb", every: "180 days", last: "06/01/2026" }], qSince: "12/01/2026", qDays: "60 days", price: "$150", acquired: "Spring 2024", notes: "calm", careOwn: [{ k: "own_x", name: "Perch Check", every: 14 }],
    forSale: { since: "12/01/2026", price: "150 obo", platform: "MorphMarket" }, bulbs: [{ id: "b1", kind: "uvb", type: "t5", brand: "arcadia", strength: "12", installed: "06/01/2026", months: "12" }], added: "2024-01-01", updated: 1, v: 1 };
  const boot = () => L.boot({ store: seedStore({ animals: [item("Ace", ace, "u-ace")], settings: { pro: true } }), now: Date.parse("2026-12-21T19:00:00Z") });
  const run = async (label, open, change) => {
    const T = await boot(); await act(T, open[0], open[1], 80);
    if (!sheetOpen(T)) { say(`${label}: sheet didn't open: ${T.sheet().slice(0, 120)}`); return; }
    const shown = {}; T.$$("#sheethost input, #sheethost textarea, #sheethost select").forEach((e) => { if (e.id && e.type !== "hidden" && e.value !== "" && e.type !== "checkbox") shown[e.id] = e.value; });
    if (change) change(T);
    const s0 = snap(T); T.$('#sheethost [data-act="save"]').click(); await sleep(150);
    const ch = diff(s0, snap(T));
    say(`${label}: ${sherr(T) ? "REFUSED " + sherr(T) : ""} toast "${T.toast()}" · ${ch.length ? ch.map((c) => fdiff(c.before, c.after).join(" · ") || "(only updated / v)").join(" | ") : "nothing written"}`);
    if (!change) say(`   the form showed ${J(shown).slice(0, 900)}`);
  };
  const setv = (id, v) => (T) => { const e = T.w.document.getElementById(id); e.value = v; e.dispatchEvent(new T.w.Event("input", { bubbles: true })); e.dispatchEvent(new T.w.Event("change", { bubbles: true })); };
  await run("Edit Animal, nothing changed", ["editanimal", { id: "ace" }]);
  await run("Edit Animal, only Notes changed", ["editanimal", { id: "ace" }], setv("a_notes", "calm, eats well"));
  await run("For Sale, only the note changed", ["forsale", { id: "ace" }], setv("fs_note", "ready"));
  await run("Bulb (went in 06/01/2026), only the brand changed", ["bulbedit", { id: "ace", b: "b1" }], setv("b_brand", "Arcadia"));
  fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "out", "r7-ckedit.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.mkdirSync(path.join(__dirname, "..", "out"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "..", "out", "r7-ckedit.txt"), lines.join("\n") + "\nCRASH " + e.stack); process.exit(1); });
