// R11 part K (2): axe-core's naming rules on the main screens and the Add / Log / ⋮ sheets of each app, in jsdom (layout-free:
// axe's color-contrast and target-size need a browser and are covered by the build session's scripts/device/a11y.js).
//   REPO=<checkout> node axe.js
const { BOOT, tick, REPO } = require("./boot"); const fs = require("fs"), path = require("path");
const AXE = fs.readFileSync(path.join(REPO, "node_modules/axe-core/axe.min.js"), "utf8");
const q = (h, sel) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; };
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const RULES = ["button-name", "link-name", "input-button-name", "label", "select-name", "aria-command-name", "aria-input-field-name", "aria-toggle-field-name", "aria-progressbar-name", "aria-dialog-name", "nested-interactive", "aria-allowed-attr", "aria-required-attr", "aria-valid-attr-value", "aria-roles", "duplicate-id-aria", "image-alt", "svg-img-alt", "role-img-alt"];
(async () => {
  const out = []; const tot = {};
  for (const app of ["siphon", "corkbark", "leaflitter"]) for (const scr of ["main", "today", "log", "money", "more", "menu", "add", "detail", "logsheet"]) {
    const h = await BOOT[app](); const w = h.w;
    const tabs = q(h, ".k-nav .k-tab"); const ti = ["main", "today", "log", "money", "more"].indexOf(scr);
    if (ti >= 0) tabs[ti].click(); else { tabs[0].click(); await tick(150); const b = q(h, { menu: MENU, add: ADD, detail: OPEN, logsheet: LOG }[scr][app])[0]; if (b) b.click(); }
    await tick(300);
    w.eval(AXE);
    const res = await w.axe.run(w.document, { runOnly: { type: "rule", values: RULES }, resultTypes: ["violations"], elementRef: false });
    for (const v of res.violations) for (const n of v.nodes) { const k = `${app} | ${v.id} | ${n.target.join(" ").slice(0, 120)}`; if (tot[k]) continue; tot[k] = 1; out.push(`${app.padEnd(10)} ${scr.padEnd(8)} ${v.id}: ${n.target.join(" ")}  ${n.html.slice(0, 140)}`); }
    w.close();
  }
  fs.writeFileSync(path.join(__dirname, "../out/axe.txt"), (out.join("\n") || "no violations") + "\n"); console.log(out.join("\n") || "no violations"); process.exit(0);
})();
