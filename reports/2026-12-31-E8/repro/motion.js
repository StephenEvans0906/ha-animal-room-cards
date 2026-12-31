// E8 (motion): with Reduce Motion on (prefers-reduced-motion: reduce), does anything still slide, fade or spin?
// 1) element level: each app booted with the media query on, on its main screens and sheets; every shown element whose
//    cascaded transition / animation is still on. 2) rule level: every CSS rule (kit, each app's own, the cards' shadow
//    styles, Corkbark's styles.css) that moves something, and the reduce rule that turns it off in the same root, if any
//    (the cascade skips ::before / ::after, so those are judged here).  REPO=<checkout> node motion.js
const fs = require("fs"), path = require("path");
const { BOOT, REPO, tick } = require("./boot"); const { cascadeFor } = require("./csfor"); const A = require("./a11ylib"); const { parse, splitTop, mediaOk } = require("./cascade");
const OUT = path.resolve(__dirname, "../out");
const ROUTES = { siphon: ["#nav_tanks", "#appmenu", "#addtankbtn", "#appfab", "[data-open]", "#nav_today", "#nav_log", "#nav_money", "#nav_more"], corkbark: ["[data-act=mainmenu]", "[data-act=addanimal]", ".fab", "[data-act=animal]", "[data-t=today]", "[data-t=log]", "[data-t=money]", "[data-t=more]"], leaflitter: ["[data-isotool=tools]", "#addbtn", "#isofab", "[data-open]", "[data-tab=today]", "[data-tab=log]", "[data-tab=money]", "[data-tab=more]"] };
const moving = (cs, e) => { const out = []; const tr = cs.value(e, "transition") || ""; const td = cs.value(e, "transition-duration"); const an = cs.value(e, "animation") || ""; const anm = cs.value(e, "animation-name");
  if (tr && tr !== "none" && !/^(all\s+)?0s?\b/.test(tr) && /\d/.test(tr) && !/^\s*(0s|0ms)\s*$/.test(td || "x")) out.push("transition: " + tr.slice(0, 60) + ` (${(cs.cascaded(e).transition || {}).sel || ""})`);
  if (an && an !== "none" && !/^none\b/.test(an) && /[a-z]/i.test(an) && anm !== "none") out.push("animation: " + an.slice(0, 60) + ` (${(cs.cascaded(e).animation || {}).sel || ""})`);
  return out; };
(async () => {
  const lines = [];
  for (const app of ["siphon", "corkbark", "leaflitter"]) {
    const hits = new Map(); let screens = 0;
    for (const r of ROUTES[app]) {
      const h = await BOOT[app]({ motion: "reduce" });
      const e = A.qDeep(h.w.document, r)[0]; if (e) { e.click(); await tick(300); }
      const cs = cascadeFor(h); screens++;
      for (const el of A.walk(h.w.document)) { if (!cs.shown(el)) continue; for (const m of moving(cs, el)) { const k = `${A.describe(el)} ${m}`; hits.set(k, (hits.get(k) || []).concat(r)); } }
      // the same screen without Reduce Motion: what would move (to show the check sees motion at all)
      if (r === ROUTES[app][0]) { const h2 = await BOOT[app](); const e2 = A.qDeep(h2.w.document, r)[0]; if (e2) { e2.click(); await tick(300); } const cs2 = cascadeFor(h2); let n = 0; for (const el of A.walk(h2.w.document)) if (cs2.shown(el) && moving(cs2, el).length) n++; lines.push(`${app}: ${n} shown elements move on "${r}" with Reduce Motion OFF (the check sees motion)`); h2.w.close(); }
      h.w.close();
    }
    lines.push(`${app}: ${screens} screens with Reduce Motion ON: ${hits.size ? hits.size + " elements still move" : "nothing moves"}`);
    for (const [k, rs] of hits) lines.push(`   STILL MOVES ${k}  ← ${rs.join(", ")}`);
    // rule level, with ::before / ::after
    const h = await BOOT[app]({ motion: "reduce" }); const roots = A.allRoots(h.w.document);
    const css = []; for (const r of roots) { for (const s of r.querySelectorAll("style")) if (!s.hasAttribute("data-appkit")) css.push({ root: r === h.w.document ? "document" : `<${r.host.tagName.toLowerCase()}> shadow`, text: s.textContent }); }
    if (app === "corkbark") css.push({ root: "document", text: fs.readFileSync(path.join(REPO, "apps/reptile/www/styles.css"), "utf8") });
    css.push({ root: "every root (kit)", text: h.w.APPKIT.css });
    const reduceSels = []; for (const c of css) for (const rule of parse(c.text)) if (rule.media.some((m) => /prefers-reduced-motion\s*:\s*reduce/.test(m))) for (const d of rule.decls) if (/^(transition|animation)$/.test(d.p) && /none/.test(d.v)) reduceSels.push({ root: c.root, sel: rule.sel, imp: d.imp, p: d.p });
    let n = 0, un = [];
    for (const c of css) for (const rule of parse(c.text)) { if (rule.media.some((m) => /prefers-reduced-motion/.test(m))) continue; for (const d of rule.decls) { if (!/^(transition|animation)(-name|-duration)?$/.test(d.p) || /^(none|0s|0ms)$/.test(d.v.trim())) continue; n++;
      for (const one of splitTop(rule.sel, ",").map((s) => s.trim())) { const cov = reduceSels.filter((r) => (r.root === c.root || r.root === "every root (kit)") && (/^\*|^:host \*/.test(r.sel.trim()) || (/\[class\*="k-"\]/.test(r.sel) && /\.k-[\w-]+[^\s>+~]*$/.test(one.replace(/::?(before|after)$/, "")))) || r.sel.split(",").map((x) => x.trim()).includes(one)); if (!cov.length) un.push(`${c.root}: ${one} { ${d.p}: ${d.v.slice(0, 50)} }`); } } }
    lines.push(`${app}: ${n} rule declarations move something; ${un.length ? un.length + " selectors with no reduce rule over them in their root:" : "every one has a reduce rule over it in its root"}`);
    for (const u of [...new Set(un)]) lines.push("   NOT COVERED " + u);
    h.w.close();
  }
  fs.writeFileSync(path.join(OUT, "motion.txt"), lines.join("\n") + "\n"); console.log(lines.join("\n")); process.exit(0);
})();
