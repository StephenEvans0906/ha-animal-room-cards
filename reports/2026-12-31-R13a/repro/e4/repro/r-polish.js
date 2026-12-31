// E4 repro: two small things a first-timer and a frog keeper see every day (test build).
//  A. A New Arrival Checklist started and not ticked keeps its day-0 steps on Today as late jobs for good ("Arrival: Leave
//     Alone 5–7 Days Before Handling" still there six months later); the offer itself goes after 7 days.
//  B. The Humidity chart's top label reads above 100 % (102 %, 103 %): rshare.js rangeChart pads 8 % past the highest value.
// Run: REPO=<checkout> node r-polish.js   (prints ✓ / ✗ lines; writes ../out/r-polish.txt)
const fs = require("fs"), path = require("path");
const { keeper, sleep } = require("./keeper.js");
const out = [], ok = (c, s) => { out.push(`${c ? "✓" : "✗"} ${s}`); };
(async () => {
  const K = await keeper("r-polish-run", { start: "2026-06-15", hour: 18 });
  await K.addAnimal("Gizmo", { a_species: "Leopard Gecko" });
  const id = K.idOf("Gizmo");
  await K.tab("today"); await K.tap("arrstart", { id });
  for (const d of ["2026-06-25", "2026-12-15"]) {
    K.T.setNow(K.at(d, 18)); K.R.refresh(); await K.tab("today");
    const rows = K.model().todayRows.filter((r) => r.kind === "arrival").map((r) => `${r.text} (${r.state}${r.late ? ", " + r.late + "d late" : ""})`);
    out.push(`A. ${d}: arrival rows on Today: ${rows.join(" · ") || "none"}`);
  }
  ok(!K.model().todayRows.some((r) => r.kind === "arrival"), "A. six months on, the first-week steps are no longer on Today");
  // B: a dart frog's humidity readings 85–95 %
  await K.tab("animals"); await K.tap("addanimal"); K.fill("a_name", "Azure"); K.fill("a_species", "Dyeing Poison Frog"); await sleep(120);
  await K.click(K.T.$('#a_sugg [data-act="guse"]'), "guse"); await K.save(); // (the care guide's targets: Day Humidity 80–100 %)
  const f = K.idOf("Azure");
  for (const [i, rh] of [88, 92, 95, 90].entries()) { K.T.setNow(K.at(K.addDays("2026-12-10", i), 12)); K.R.refresh(); await K.logSheet(f, "reading", { f_rh: String(rh), f_tf: "74" }); }
  await K.openAnimal(f); await K.tap("atab", { t: "growth" });
  const svg = K.T.$$("svg.gsvg").find((x) => /Humidity/.test(x.getAttribute("aria-label") || ""));
  const labels = svg ? [...svg.querySelectorAll("text.gtxt")].map((t) => t.textContent) : [];
  out.push(`B. Humidity chart (${svg ? svg.getAttribute("aria-label") : "none"}): axis labels ${labels.join(" / ")}`);
  const top = Math.max(0, ...labels.map((x) => parseFloat(x)).filter((x) => isFinite(x)));
  ok(top <= 100, `B. the humidity axis tops out at 100 % (it reads ${top} %)`);
  const txt = out.join("\n"); console.log(txt); fs.writeFileSync(path.join(__dirname, "..", "out", "r-polish.txt"), txt + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
