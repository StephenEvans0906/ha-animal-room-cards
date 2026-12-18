// J: what the dashboard shows before and after the update, on the same Home Assistant lists (old card vs new card):
// the main page and each tank's popup, text only. Lines that differ are printed. Also the Money popup.
// Run: node display-compare.js   (needs out/ from build-old.js)
const L = require("./lib.js");
const { OUT, J, P, tick, fakeHA, dashboard } = L;
const fs = require("fs"), path = require("path");
const oldHA = P(fs.readFileSync(path.join(OUT, "old-ha.json"), "utf8"));
const text = (el) => (el.textContent || "").replace(/\s+/g, " ").trim();
async function grab(repo) {
  const ha = fakeHA(oldHA); const d = await dashboard(repo, ha); await tick(300);
  const R = d.R, o = { main: text(R) };
  for (const b of [...R.querySelectorAll("[data-open]")]) {
    const name = text(b).slice(0, 40); b.click(); await tick(40);
    const ov = R.getElementById("ov"); o[`tank: ${name}`] = ov ? text(ov) : "(no popup)"; const x = R.getElementById("close"); if (x) { x.click(); await tick(20); }
  }
  const m = [...R.querySelectorAll("button")].find((b) => /Spent|Money/.test(b.textContent));
  if (m) { m.click(); await tick(60); const ov = R.getElementById("ov"); o.money = ov ? text(ov) : ""; }
  o.writes = ha.writes.length;
  return o;
}
(async () => {
  const a = await grab(L.OLD), b = await grab(L.NEW);
  const words = (s) => s.split(/(?<=[.·:])\s|\s(?=[A-Z0-9⚠✅🐟])/);
  const out = { writes: { old: a.writes, new: b.writes } };
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (k === "writes") continue;
    if (a[k] === b[k]) { out[k] = "same"; continue; }
    const A = new Set(words(a[k] || "")), B = new Set(words(b[k] || ""));
    out[k] = { onlyOld: [...A].filter((x) => !B.has(x)).slice(0, 25), onlyNew: [...B].filter((x) => !A.has(x)).slice(0, 25) };
  }
  console.log(J(out, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
