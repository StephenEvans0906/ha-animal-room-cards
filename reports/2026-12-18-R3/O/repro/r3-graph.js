// R3: the water test graph (O #11): out-of-range points drawn as a cross, and the <svg> has role=img and a name.
// Also the tile's WC Due / WC Overdue badge when page settings hide the status line.
// Run: node repro/r3-graph.js  Output: repro/out/r3-graph.txt
const fs = require("fs"), path = require("path");
const { boot, tick } = require("./boot.js");
(async () => {
  const a = await boot(); const R = a.R, out = [];
  const t = R().querySelector('.tile[data-open="u-c40"]'); t.click(); await tick(80);
  for (const [no3, ph, dt] of [["10", "7.0", 6], ["35", "8.0", 5]]) { // two more tests, so the graph has three points
    const sel = R().getElementById("ev"); sel.value = "test"; sel.dispatchEvent(new a.w.Event("change", { bubbles: true })); await tick(40);
    R().getElementById("f_p_no3").value = no3; R().getElementById("f_p_ph").value = ph;
    R().getElementById("fdate").value = new Date(Date.now() - dt * 864e5).toISOString().slice(0, 10);
    R().getElementById("logbtn").click(); await tick(300);
  }
  const d = R().querySelector("details.graph"); if (d) d.open = true;
  for (const k of ["no3", "ph", "temp"]) {
    const b = R().querySelector(`[data-wp="${k}"]`); if (b) { b.click(); await tick(60); }
    const svg = R().querySelector("svg.wchart2");
    out.push(`${k}: svg role=${svg && svg.getAttribute("role")} name="${svg && svg.getAttribute("aria-label")}" crosses=${svg ? svg.querySelectorAll("path").length : 0} dots=${svg ? svg.querySelectorAll("circle").length : 0}`);
  }
  R().getElementById("close").click(); await tick(60);
  const c = a.card(); const show = c._show.bind(c); c._show = (k) => (k === "status" ? false : show(k)); c._render(); await tick(30);
  out.push("status line hidden: " + [...R().querySelectorAll(".tile")].map((x) => `${x.querySelector(".tname").textContent} [${[...x.querySelectorAll(".badge")].map((b) => b.textContent.trim()).join(" | ")}] class=${x.className}`).join("  ;  "));
  fs.writeFileSync(path.join(__dirname, "out", "r3-graph.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
