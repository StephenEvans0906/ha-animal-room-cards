// R11 part L: the colony's page on the new look (KIT=1): every tab (Overview, Growth, Log, Photos, Details) and every
// button in each, so the screens 594b96e's popup reached directly (Species Guide, Care Card, Bin Label, Pet Sitter Sheet)
// are checked one tab deeper. Records the screen each tap opens and the toasts.
// Run: REPO=<checkout> KIT=1 node r11L-detail.js   → out/r11L-detail.txt
const path = require("path"), fs = require("fs");
const { app, tick } = require("./lib.js");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const nm = (el) => (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 50);
(async () => {
  const boot = async () => { const a = await app({ freeColonies: 99 }); const s = a.w.document.querySelector("[data-app=samples]") || a.$$("[data-app=samples]")[0]; if (s) { s.click(); await tick(500); } return a; };
  const a0 = await boot(); await a0.open("Dairy Cow");
  const tabs = a0.$$("[data-kdtab]").map((t) => t.dataset.kdtab);
  say(`Dairy Cow's page: tabs ${JSON.stringify(tabs)} · hero "${(a0.$(".k-hero") || {}).textContent ? a0.$(".k-hero").textContent.replace(/\s+/g, " ").trim().slice(0, 80) : "(none)"}" · pills ${a0.$$(".k-pills button").map(nm).join(" | ")}`);
  for (const t of tabs) {
    const a = await boot(); await a.open("Dairy Cow"); await a.click(`[data-kdtab="${t}"]`, 120);
    const panel = a.$(`[data-kdp="${t}"]`); const btns = panel ? [...panel.querySelectorAll("button")].filter((b) => !b.disabled && !b.closest("[hidden]")) : [];
    say(`\n== ${t}: ${btns.length} buttons · selected ${a.$(`[data-kdtab="${t}"]`).getAttribute("aria-selected")}`);
    const keys = btns.map((b) => [b.id ? `#${b.id}` : [...b.attributes].filter((x) => x.name.startsWith("data-")).map((x) => `[${x.name}="${x.value.replace(/"/g, '\\"')}"]`).join(""), nm(b)]).filter(([k]) => k);
    for (const [k, n] of keys.slice(0, 30)) {
      const b = await boot(); await b.open("Dairy Cow"); await b.click(`[data-kdtab="${t}"]`, 100);
      let el = null; try { el = b.$(`[data-kdp="${t}"] ${k}`) || b.$(k); } catch (e) { el = null; }
      if (!el) { say(`   ${n.padEnd(40)} (gone)`); continue; }
      const before = b.$$(".overlay").length, t0 = b.toast();
      el.click(); await tick(160);
      const sh = b.w.document.getElementById("appsheet"), ovs = b.$$(".overlay"), top = ovs[ovs.length - 1];
      const what = !sh.classList.contains("hidden") ? `sheet "${b.w.document.getElementById("sheett").textContent}"` : b.w.document.documentElement.classList.contains("sitter-open") ? "Pet Sitter Sheet" : ovs.length !== before || (top && top.querySelector(".mtitle") && !/Dairy Cow/.test(top.querySelector(".mtitle").textContent)) ? `popup "${(top.querySelector(".mtitle, [role=heading]") || {}).textContent || ""}"` : "";
      const tt = b.toast();
      say(`   ${n.padEnd(40)} ${k.slice(0, 40).padEnd(40)} → ${what || (tt && tt !== t0 ? `toast "${tt.slice(0, 80)}"` : "(same page)")}`);
      try { b.dom.window.close(); } catch (e) { /* */ }
    }
  }
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, "r11L-detail.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
