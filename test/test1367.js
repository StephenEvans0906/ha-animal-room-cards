// Leaflitter New Arrival Checklist, the steps (test1367): ARC.ISOARRIVE.steps(entry, kind), a pure function, over every
// guide entry: 5-8 steps, each a Title Case label (sentence-case notes), numbers only from the entry (its moisture
// gradient, its °F range, its substrate, its protein need, its ventilation), "About" where the guide marks the value
// uncertain (`unc`); isopods end with Leave Undisturbed 2 Weeks (day 14) and First Count Update In A Month (day 30),
// protein steps log a Protein entry; springtail cultures get culture steps (no protein, no count); no guide entry →
// generic steps with no numbers. No "tick" wording anywhere; the module is app-only (not in the dashboard bundle).
const fs = require("fs");
const path = require("path");
const { check, done, read, ROOT } = require("./iso-boot.js");
global.window = global;
eval(read("apps/isopod/src/isoguide-data.js"));
eval(read("apps/isopod/src/isoguide.js"));
eval(read("apps/isopod/src/isoarrive.js"));
const G = window.ARC.ISOGUIDE, A = window.ARC.ISOARRIVE;
const titleCase = (t) => t.replace(/[^A-Za-z0-9+ '’–-]/g, " ").split(/\s+/).filter(Boolean).every((w) => /^[A-Z0-9+–-]/.test(w));
const isos = G.list.filter((e) => e.kind !== "springtail"), spring = G.list.filter((e) => e.kind === "springtail");

let bad = [];
for (const e of G.list) {
  const s = A.steps(e, e.kind);
  const ks = s.map((x) => x.k);
  if (s.length < 5 || s.length > 8) bad.push(`${e.id}: ${s.length} steps`);
  if (new Set(ks).size !== ks.length) bad.push(`${e.id}: repeated steps`);
  for (const x of s) {
    if (!titleCase(x.t)) bad.push(`${e.id}: "${x.t}" not Title Case`);
    if (x.n && !/^[A-Z].*[.]$/.test(x.n)) bad.push(`${e.id}: note "${x.n}" not a sentence`);
    if (/tick/i.test(`${x.t} ${x.n || ""}`)) bad.push(`${e.id}: says tick`);
    if (/°C|\bcm\b/.test(`${x.t} ${x.n || ""}`)) bad.push(`${e.id}: metric`);
  }
  // the temperature step: the entry's own numbers, "About" exactly when the guide marks t uncertain
  const t = s.find((x) => x.k === "temp");
  const want = `Keep At ${e.unc.includes("t") ? "About " : ""}${e.t[0]}–${e.t[1]} °F`;
  if (!t || t.t !== want) bad.push(`${e.id}: temp "${t && t.t}" want "${want}"`);
  const m = s.find((x) => x.k === "moist");
  if (!m || /About/.test(m.t) !== e.unc.includes("moist")) bad.push(`${e.id}: moisture About`);
  const v = s.find((x) => x.k === "vent");
  if (!v || v.t !== `Ventilation: ${e.unc.includes("vent") ? "About " : ""}${e.vent}`) bad.push(`${e.id}: vent "${v && v.t}"`);
  const st = s.find((x) => x.k === "still");
  if (!st || st.t !== "Leave Undisturbed 2 Weeks" || st.day !== 14) bad.push(`${e.id}: undisturbed step`);
  if (e.kind === "springtail") {
    if (ks.includes("protein") || ks.includes("count")) bad.push(`${e.id}: a culture with protein / count`);
    if (!ks.includes("food") || !ks.includes("sub")) bad.push(`${e.id}: culture food / substrate`);
  } else {
    const c = s.find((x) => x.k === "count");
    if (!c || c.t !== "First Count Update In A Month" || c.day !== 30 || c.log !== "count" || ks[ks.length - 1] !== "count") bad.push(`${e.id}: count step`);
    const pr = s.find((x) => x.k === "protein");
    const needs = e.pro === "High" || e.pro === "Medium";
    if (needs && (!pr || !/^Protein Every 14 Days/.test(pr.t) || pr.log !== "Protein" || pr.day !== 7)) bad.push(`${e.id}: protein step missing`);
    if (pr && /About/.test(pr.t) !== e.unc.includes("pro")) bad.push(`${e.id}: protein About`);
    const gradOk = e.moist === "humid" ? /Mostly Damp$/.test(m.t) : e.moist === "dry" ? /Mostly Dry$/.test(m.t) : /Half Damp$/.test(m.t);
    if (!gradOk || !/^Moisture Gradient: /.test(m.t)) bad.push(`${e.id}: gradient "${m.t}"`);
    if (e.grad && m.n !== `${e.grad[0].toUpperCase()}${e.grad.slice(1)}.`) bad.push(`${e.id}: gradient note from the guide`);
    const l = s.find((x) => x.k === "litter"), txt = `${e.sub} ${e.diet}`;
    if (!l || (/leaf/i.test(txt) && /wood|bark/i.test(txt) && l.t !== "Add Leaf Litter + Wood") || !l.n || !l.n.startsWith(e.sub.slice(0, 12).replace(/^./, (c) => c.toUpperCase()))) bad.push(`${e.id}: litter step "${l && l.t}"`);
  }
}
check(!bad.length, `every guide entry: 5-8 steps from its own values, About where uncertain${bad.length ? `: ${bad.slice(0, 8).join("; ")}` : ""}`);

const sc = A.steps(G.byId("porcellio-scaber"));
check(sc.map((x) => x.t).join(" | ") === "Moisture Gradient: Half Damp | Keep At About 60–85 °F | Add Leaf Litter + Wood | Ventilation: About High | Protein Every 14 Days (About) | Leave Undisturbed 2 Weeks | First Count Update In A Month", `Porcellio scaber: ${sc.map((x) => x.t).join(" | ")}`);
check(sc[0].n === "Half damp, half dry." && /^Coco fiber or topsoil/.test(sc[2].n), "notes come from the guide's gradient and substrate");
const silver = A.steps(G.byId("springtail-silver"), "springtail");
check(silver.some((x) => x.t === "Keep At About 65–80 °F") && silver.some((x) => x.t === "Moisture: About Damp, Not Wet") && silver.some((x) => x.t === "Ventilation: About Medium"), `an uncertain culture says About (${silver.map((x) => x.t).join(" | ")})`);
const pink = A.steps(G.byId("springtail-tropical-pink"), "springtail");
check(pink.some((x) => x.t === "Keep At 72–82 °F") && pink.some((x) => x.t === "Moisture: Always Damp") && pink.some((x) => x.t === "Ventilation: About Low"), "Tropical Pink: its own range, About only on ventilation");
const ac = isos.filter((e) => e.unc.includes("t"));
check(ac.length > 0 && ac.every((e) => A.steps(e).some((x) => /^Keep At About /.test(x.t))), `${ac.length} isopod entries with an uncertain range say About`);
const lv = A.steps(G.byId("laevis-dairy-cow"));
check(lv.find((x) => x.k === "protein").n === "It needs plenty of protein." && lv.find((x) => x.k === "temp").t === "Keep At About 60–85 °F", "a morph takes its species' values (Dairy Cow: About 60–85 °F from P. laevis, high protein)");

// no guide entry: generic steps, no numbers
const gi = A.steps(null), gs = A.steps(null, "springtail");
check(gi.map((x) => x.t).join(" | ") === "Set A Moisture Gradient | Add Leaf Litter + Wood | Protein Every 14 Days | Leave Undisturbed 2 Weeks | First Count Update In A Month", `generic isopod steps (${gi.length})`);
check(gs.length >= 5 && !gs.some((x) => x.k === "protein" || x.k === "count") && gs.some((x) => x.t === "Keep It At Room Temperature"), "generic culture steps");
check([...gi, ...gs].every((x) => !/\d/.test(`${x.t} ${x.n || ""}`.replace(/Day \d+|\b2 Weeks\b|Every 14 Days/g, ""))), "generic steps have no numbers from nowhere (the protein step's are the colony's own schedule)");

// the module is app-only: the app loads it, the dashboard bundle doesn't
const html = read("apps/isopod/src/index.html");
check(html.indexOf('<script src="isoarrive.js">') > html.indexOf('<script src="isoguide.js">') && html.indexOf('<script src="isoarrive.js">') < html.indexOf('<script src="isoapp.js">'), "index.html loads isoarrive.js after the guide, before the app shell");
const dist = path.join(ROOT, "dist/ha-animal-room-cards.js");
check(!fs.existsSync(dist) || !fs.readFileSync(dist, "utf8").includes("ISOARRIVE"), "not in the dashboard bundle");
check(!/tick/i.test(read("apps/isopod/src/isoarrive.js").replace(/\/\/.*$/gm, "")), "no \"tick\" wording");
done("test1367");
