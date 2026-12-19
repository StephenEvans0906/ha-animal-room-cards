// Search → open each kind of result → what the user sees → go back by ✕, Esc and Android back.
const L = require("./lib.js");
const { roomHarness, dumpRes } = require("./s1_queries.js");
const where = (h) => {
  const s = h.card()._state; const ed = h.$("lesave") ? "editor open" : "";
  const ph = h.R().querySelector(".plhist"); const foc = h.R().querySelector("#recentnewest") ? "neighbourhood view" : "";
  return `[${h.title()}${s.modal === "search" ? ` q="${s.q}"` : ""}${ed ? " · " + ed : ""}${ph ? " · plant history: " + L.txt(ph.querySelector("b")) : ""}${foc ? " · " + foc : ""}]`;
};
async function search(h, q) { if (!h.$("sq")) { h.$("searchbtn").click(); await L.tick(); } L.set(h, "sq", q); await L.tick(30); }
async function tapResult(h, grp, re) {
  const box = h.$("sres"); let g = ""; let hit = null;
  for (const el of box.children) { if (el.classList.contains("offrow")) { if (g === grp && re.test(el.textContent)) { hit = el; break; } } else g = L.txt(el); }
  if (!hit) throw new Error(`no ${grp} result ${re}`); hit.click(); await L.tick(120); return L.txt(hit);
}
module.exports = { where, search, tapResult };
if (require.main === module) (async () => {
  const h = await roomHarness();
  const cases = [
    ["tank", "shrimp rack", "Tanks", /Shrimp Rack/],
    ["livestock", "otocinclus", "Livestock", /Otocinclus/],
    ["plant", "rotala", "Plants", /Rotala/],
    ["removed plant", "monte", "Plants", /Monte/],
    ["log: a note (recent)", "cloudy", "Log", /Note/],
    ["log: an old entry (>12 back)", "neon tetra", "Log", /Added/],
    ["log: a General purchase", "fluval", "Log", /Fluval/],
    ["archived tank", "betta", "Tanks", /Betta Bowl/],
    ["livestock in archived tank", "betta", "Livestock", /Betta/],
    ["log in archived tank", "old age", "Log", /Loss/],
  ];
  for (const how of ["✕", "Esc", "Android back"]) {
    console.log(`\n================ back by ${how} ================`);
    for (const [kind, q, grp, re] of cases) {
      await search(h, q);
      const before = h.toasts.length;
      let tapped; try { tapped = await tapResult(h, grp, re); } catch (e) { console.log(`  ${kind}: ${e.message}`); continue; }
      const trail = [where(h)];
      if (how === "✕") {
        // what is on screen: for a log result, the entry itself
        if (q === "cloudy" || q === "neon tetra" || q === "fluval" || q === "old age") {
          const ed = h.R().querySelector(".logedit"); trail.push(`editing: "${ed ? L.txt(ed.querySelector(".muted")) : "-"}" fields: ${ed ? [...ed.querySelectorAll("label")].map((l) => L.txt(l).split(/\s/)[0]).join(",") : "-"} | ✕ on that line: ${ed && ed.parentElement.querySelector(`[data-del]`) ? "yes" : "no"}`);
        }
      }
      for (let i = 0; i < 4 && h.$("ov"); i++) {
        if (how === "✕") L.click(h, "close"); else if (how === "Esc") await h.esc(); else await h.androidBack();
        await L.tick(120); trail.push(h.$("ov") ? where(h) : "[main page]");
      }
      const said = h.toasts.slice(before);
      console.log(`  ${kind}: tapped "${tapped.slice(0, 60)}"\n     ${trail.join(" → ")}${said.length ? "\n     toasts: " + said.join(" | ") : ""}`);
    }
  }
  // Android back with nothing open leaves the app
  const n = h.opened.length; await h.androidBack(); console.log("\nAndroid back on the main page:", h.opened.slice(n));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
