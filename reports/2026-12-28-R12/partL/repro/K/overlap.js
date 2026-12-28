// R11 part K (3): by the CSS cascade, on every main screen of the three apps: does the page's end padding clear + Log's band,
// + Log and the tab bar (with no toast showing, scrolled to the end)? And the layering (z-index) of the tab bar, + Log, its
// band, the toast and an open sheet. Insets as a phone: --sab 24px (Android gesture bar) / 34px (iPhone home indicator).
//   REPO=<checkout> node overlap.js
const { BOOT, tick, REPO } = require("./boot"); const { Cascade } = require("./cascade"); const fs = require("fs"), path = require("path");
const PAGE = { siphon: ["#ov > .tpage", "ha-card.app", "main#dataview"], corkbark: ["main"], leaflitter: [".iso-app"] };
const q = (h, sel) => { for (const r of h.roots()) { const e = [...r.querySelectorAll(sel)]; if (e.length) return e; } return []; };
(async () => {
  const out = [];
  for (const ib of [24, 34]) for (const app of ["siphon", "corkbark", "leaflitter"]) {
    for (const tab of ["main", "today", "log", "money", "more"]) {
      const h = await BOOT[app](); const w = h.w;
      w.document.documentElement.style.setProperty("--sab", ib + "px"); w.document.documentElement.style.setProperty("--sat", "32px");
      const tabs = q(h, ".k-nav .k-tab"); tabs[["main", "today", "log", "money", "more"].indexOf(tab)].click(); await tick(250);
      w.document.querySelectorAll("link[rel=stylesheet]").forEach((l) => { const f = path.join(REPO, "apps/reptile/www", l.getAttribute("href")); if (fs.existsSync(f)) l._cssText = fs.readFileSync(f, "utf8"); });
      // the measured bar (Siphon's navFit) as a phone would measure it: 64 + the inset
      if (app === "siphon") { w.document.body.style.setProperty("--navh", 64 + ib + "px"); h.card().style.setProperty("--navh", 64 + ib + "px"); }
      // no toast showing: hide it and clear what each app's fitToast set while it showed (jsdom has no layout, so it measured 0)
      for (const id of ["toast"]) { const t = w.document.getElementById(id); if (t) t.classList.add("hidden"); }
      for (const el of [w.document.documentElement, w.document.body, h.card()].filter(Boolean)) for (const v of ["--k-toastclear", "--toastlift", "--arc-overlay-bottom", "--toasth"]) el.style.setProperty(v, "0px");
      const cs = new Cascade(w, w.APPKIT.css);
      const fab = q(h, ".k-fab").find((e) => cs.shown(e) && !e.closest("[inert]"));
      const band = q(h, ".k-fabband").find((e) => cs.shown(e));
      const nav = q(h, ".k-nav")[0];
      const page = PAGE[app].map((s) => q(h, s).find((e) => cs.shown(e))).find(Boolean);
      const px = (e, p) => (e ? cs.px(e, p) : null);
      const navbar = px(nav, "min-height");
      const fabTop = fab ? px(fab, "bottom") + px(fab, "height") : null;
      const bandTop = band ? px(band, "bottom") + px(band, "height") : null;
      const padB = px(page, "padding-bottom");
      const need = Math.max(navbar || 0, fabTop || 0, bandTop || 0);
      const ok = padB != null && padB >= need - 0.5;
      out.push(`${app.padEnd(10)} ib=${ib} ${tab.padEnd(6)} page ${page ? page.tagName.toLowerCase() + (page.className ? "." + String(page.className).split(" ")[0] : "") : "?"} end padding ${padB}px (from: ${page ? (cs.cascaded(page)["padding-bottom"] || {}).sel : "?"}) | tab bar ${navbar}px, + Log ${fab ? "top " + fabTop + "px" : "hidden"}, band ${band ? "top " + bandTop + "px" : "none"} → ${ok ? "clears" : `SHORT BY ${Math.round(need - padB)}px: the last ${Math.round(need - padB)}px of the page stay under ${bandTop && need === bandTop ? "+ Log's opaque band" : fab && need === fabTop ? "+ Log" : "the tab bar"} at its end`}`);
      if (ib === 24 && tab === "main") {
        const z = (e) => (e ? cs.value(e, "z-index") : "-");
        out.push(`${app.padEnd(10)} layers: tab bar z=${z(nav)}, + Log z=${z(fab)}, band z=${z(band)}, toast z=${z(w.document.querySelector(".k-toast") || q(h, ".k-toast")[0])}`);
      }
      w.close();
    }
  }
  fs.writeFileSync(path.join(__dirname, "../out/overlap.txt"), out.join("\n") + "\n"); console.log(out.join("\n")); process.exit(0);
})();
