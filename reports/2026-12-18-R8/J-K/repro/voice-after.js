// J: voice after the upgrade. Home Assistant's script.fish_log (Jinja) stays incremental and matches spoken names loosely
// ("neon" -> "Neon Tetra"). Its stand-in here is the OLD fishlogic (the Jinja port on main: loose match, no row / rid),
// with fx kept (variant A) or without fx (variant B, as the fixture's real Home Assistant output has none).
// After a voice Loss on a row that already has a baseline, the next log on the phone or the dashboard, and the recount.
// Run: node voice-after.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, req } = L;
const fs = require("fs"), path = require("path");
const NFL = req(L.NEW, "app/www/fishlogic.js"), OFL = req(L.OLD, "app/www/fishlogic.js");
const files = P(fs.readFileSync(path.join(OUT, "old-phone-files.json"), "utf8"));
for (const [variant, keepFx] of [["A: voice entry with fx", true], ["B: voice entry without fx", false]]) {
  for (const spoken of ["neon", "Neon Tetra"]) {
    const lists = { tanks: P(files["tanks.json"]), log: P(files["log.json"]), supplies: [], deleted: [] };
    const apply = (ops) => L.applyOps(lists, ops, "v");
    const n = () => P(lists.tanks.find((x) => x.summary === "Community 75g").description).livestock.find((x) => x.name === "Neon Tetra").count;
    let now = Date.now() - 600e3; const steps = [`start ${n()}`];
    let r = NFL.fishLog(lists, { tank: "community-75g", type: "added", what: "Neon Tetra", count: 2 }, { now: now += 1000 }); apply(r.ops); steps.push(`app Added 2 -> ${n()}`);
    r = OFL.fishLog(lists, { tank: "community-75g", type: "loss", what: spoken, count: 1 }, { now: now += 1000, source: "ha", tz: -420 });
    for (const op of r.ops) if (op.op === "add") { const d = P(op.description); if (!keepFx) delete d.fx; op.description = J(d); }
    apply(r.ops); steps.push(`voice Loss 1 "${spoken}" -> ${n()}`);
    r = NFL.fishLog(lists, { tank: "community-75g", type: "added", what: "Neon Tetra", count: 1 }, { now: now += 1000, source: "ha", tz: -420 }); apply(r.ops); steps.push(`dashboard Added 1 -> ${n()}`);
    r = NFL.fishRecount(lists, { rows: [], gone: {} }, { now: now += 1000 }); apply(r.ops); steps.push(`recount -> ${n()}`);
    const want = P(files["tanks.json"].length ? "0" : "0") + 28 + 2 - 1 + 1; // 28 at the upgrade
    console.log(`${variant}, spoken "${spoken}": ${steps.join(" · ")} ${n() === want ? "OK" : `WRONG (expected ${want})`}`);
  }
}
