// E18: the hatch window a clutch shows (rbreed.js hatchWindow / countdown, as the clutch page and Today use them) for the
// five common species from the shipped care guide, at the incubator temperatures keepers use.
// Usage: REPO=<checkout> node incubation.js   (writes ../out/incubation.txt)
const fs = require("fs"), path = require("path"), vm = require("vm");
const REPO = path.resolve(process.env.REPO || "/root/w/e18w"), WWW = path.join(REPO, "apps/reptile/www");
const ctx = { window: {}, console }; ctx.self = ctx.window; vm.createContext(ctx);
for (const f of ["rguide-data.js", "rguide.js"]) vm.runInContext(fs.readFileSync(path.join(WWW, f), "utf8"), ctx);
const Gd = ctx.window.ReptileGuide; const B = require(path.join(WWW, "rbreed.js"));
const out = [];
const cases = { "ball-python": [86, 88, 89, 90, 91, null], "leopard-gecko": [78, 80, 81, 81.5, 82, 84, 85.5, 86, 87, 88, 90, null], "corn-snake": [76, 78, 80, 82, 84, null], "crested-gecko": [68, 72, 76, 78, 80, null], "bearded-dragon": [80, 82, 84, 86, 88, null] };
for (const [id, temps] of Object.entries(cases)) {
  const e = Gd.byId(id), inc = B.incOf(e); out.push(`${e.n}: guide inc ${JSON.stringify(e.inc)} unc-inc ${(e.unc || []).includes("inc")}`);
  for (const t of temps) { const c = { laid: "2026-05-01", ...(t != null ? { incF: t } : {}) }; const w = B.hatchWindow(c, inc); out.push(`   ${t == null ? "no temp " : t + "°F"} → ${w.label} (${w.from}..${w.to})${w.outside ? " [outside]" : ""}`); }
}
console.log(out.join("\n")); fs.writeFileSync(path.join(__dirname, "..", "out", "incubation.txt"), out.join("\n") + "\n");
