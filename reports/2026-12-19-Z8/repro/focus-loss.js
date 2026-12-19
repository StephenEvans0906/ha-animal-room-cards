// O. Accessibility: after a tap on a control that stays on screen, where is keyboard / screen reader focus?
// The card redraws its whole shadow root (innerHTML) on every change, so the tapped button is destroyed.
// Run: node repro/focus-loss.js   Output: repro/out/focus-loss.txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
(async () => {
  const a = await boot(); const R = a.R; const out = [];
  const where = () => { const ae = R().activeElement; return ae ? `${ae.tagName.toLowerCase()}${ae.id ? "#" + ae.id : ""}${ae.dataset && Object.keys(ae.dataset).length ? JSON.stringify(ae.dataset) : ""}` : (a.w.document.activeElement === a.w.document.body ? "BODY (focus lost)" : a.w.document.activeElement.tagName); };
  async function tap(label, get) { const el = get(); if (!el) { out.push(`${label}: control not found`); return; } el.focus(); const before = where(); el.click(); await tick(80); out.push(`${label}: focused before = ${before} → after = ${where()}`); }
  await tap("Supplies: + on Flakes (stays on main page)", () => R().querySelector("[data-supinc]"));
  await tap("Supplies: − on Flakes", () => R().querySelector("[data-supdec]"));
  await tap("Open tank popup", () => R().querySelector('.tile[data-open="u-c40"]'));
  await tap("Tank popup: 🍽️ Fed", () => R().querySelector("[data-feed]"));
  { const d = R().querySelector("details.graph"); if (d) d.open = true; }
  await tap("Tank popup: graph parameter pH (aria-pressed)", () => [...R().querySelectorAll("[data-wp]")].find((b) => b.dataset.wp === "ph"));
  await tap("Tank popup: ✕ on a log line (arms 'Tap Again')", () => R().querySelector("#ov [data-del]"));
  await tap("Tank popup: Archive (arms 'Tap Again To Archive')", () => R().getElementById("archbtn"));
  fs.writeFileSync(path.join(__dirname, "..", "out", "focus-loss.txt"), out.join("\n") + "\n");
  console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
