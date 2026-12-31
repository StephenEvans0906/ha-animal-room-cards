// E14 explore: boot one app with its own sample data (the welcome screen's sample button), then write an outline of every
// tab, and of what each button on each tab opens (one level, Back / close after each). Output: OUT/out/screens-<app>/.
//   REPO=<checkout> node explore.js siphon|corkbark|leaflitter
const fs = require("fs"), path = require("path");
const { person, save } = require("./person.js");
const app = process.argv[2] || "siphon";
const NOW = "2027-01-04T08:00:00";
async function bootApp() {
  if (app === "siphon") { const S = require("./sip-boot.js"); S.setNow(NOW); const h = await S.boot({ forcePro: true }); return { h, w: h.w, back: h.back, tabs: ["Tanks", "Today", "Log", "Money", "More"], sample: /Explore With A Sample Tank/ }; }
  if (app === "leaflitter") { const L = require("./leaf-boot.js"); const h = await L.boot({ now: NOW }); return { h, w: h.w, back: h.back, tabs: ["Colonies", "Today", "Log", "Money", "More"], sample: /Try With Sample Colonies/ }; }
  const C = require("./cork-boot.js"); const h = await C.boot({ now: Date.parse(NOW) });
  const st = h.w.document.createElement("style"); st.textContent = fs.readFileSync(path.join(C.REPO, "apps/reptile/www/styles.css"), "utf8"); h.w.document.head.appendChild(st);
  h.R.db.settings.pro = true;
  return { h, w: h.w, back: async () => { const b = h.w.document.querySelector('#sheethost [data-act="close"]'); if (b) { b.click(); await new Promise((r) => setTimeout(r, 60)); } }, tabs: ["Animals", "Today", "Log", "Money", "More"], sample: /Try With Sample Animals/ };
}
(async () => {
  const A = await bootApp(); const P = person(A.w);
  const dir = "screens-" + app;
  save(dir, "00-welcome", P.screen());
  await P.tap(A.sample, 600);
  save(dir, "01-after-sample", P.screen());
  const navTab = (t) => P.controls().find((e) => P.name(e) === t && (e.getAttribute("role") === "tab" || e.closest("nav, .iso-nav, .tabbar, .bnav, [role=tablist]")));
  let n = 2;
  const SKIP = /Delete|Remove|Reset|Erase|Sign Out|Restore|Archive|Cancel Pro|Clear/i;
  for (const t of A.tabs) {
    const el = navTab(t); if (!el) { save(dir, `${String(n++).padStart(2, "0")}-tab-${t}-MISSING`, P.names()); continue; }
    await P.tap(el, 300);
    const base = P.screen(); save(dir, `${String(n++).padStart(2, "0")}-tab-${t}`, base);
    const names = [...new Set(P.names())].filter((x) => !A.tabs.includes(x) && !SKIP.test(x)).slice(0, 40);
    let k = 0;
    for (const nm of names) {
      try {
        const b = P.find(nm); if (!b) continue;
        await P.tap(b, 250);
        const after = P.screen();
        if (after.join("\n") !== base.join("\n")) save(dir + "/" + t, `${String(k++).padStart(2, "0")}-${nm.replace(/[^\w]+/g, "_").slice(0, 40)}`, after);
        await A.back(); await A.back();
        const again = navTab(t); if (again) await P.tap(again, 200);
      } catch (e) { save(dir + "/" + t, `ERR-${nm.replace(/[^\w]+/g, "_").slice(0, 30)}`, String(e.message).slice(0, 2000)); }
    }
  }
  console.log("done", app, P.taps);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
