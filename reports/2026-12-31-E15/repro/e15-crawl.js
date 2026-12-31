// E15: one-level crawl of each app's everyday screens in jsdom (with the shared kit), for comparing two builds.
// From each starting point (tabs, the main menu, Add, the Log sheet, Search, an item's page and its tabs) it taps every
// visible button that isn't destructive or outward-facing (SKIP), each from a fresh boot, and records what came up in
// front (title), the toast, any uncaught error / console.error, and the front's text.
// Usage: REPO=<checkout> node e15-crawl.js <siphon|corkbark|leaflitter> <phone|ipad> [--deep=N] [--label=x]
//   → OUT/out/crawl-<label>-<app>-<size>.json   (compare two with e15-crawl-diff.js)
const fs = require("fs"), path = require("path");
const B = require("./e15-boot");
const { BOOT, tick, ERRS } = B;
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [app, size = "phone"] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const DEEP = +arg("deep", 22), LABEL = arg("label", path.basename(B.REPO));
const SIZES = { phone: { width: 412, height: 915 }, ipad: { width: 1024, height: 1366 }, ipadland: { width: 1366, height: 1024 } };
const OUTD = path.join(__dirname, "..", "out");
process.on("unhandledRejection", (e) => ERRS.push("unhandledRejection: " + String((e && e.stack) || e).split("\n").slice(0, 3).join(" | ")));
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const DTAB = { siphon: "[data-ttab]", corkbark: ".k-tabs [data-act=atab]", leaflitter: "[data-kdtab]" };
const SKIP = /delete|remove|archive|clear|reset|replace|erase|wipe|sign (in|out)|log out|unlock|^buy|purchase pro|restore purchase|subscribe|^send|share|print|copy|undo|tap again|report a problem|rate|privacy|terms|website|app store|play store|google play|github|email|feedback|visit|our apps|reload|update now|install|^×|start over|download|photo|camera|scan|bluetooth|govee cloud|cloud backup|sign|connect|on google play|in the app store/i;
const vt = (e) => { let t = ""; const wv = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && !/^(STYLE|SCRIPT|TEMPLATE)$/.test(c.tagName)) wv(c); } }; wv(e); return t.replace(/\s+/g, " ").trim(); };
const qall = (h, sel) => { const o = []; for (const r of h.roots()) o.push(...r.querySelectorAll(sel)); return o; };
const q = (h, sel) => qall(h, sel);
// shown: not inside .hidden / [hidden] / display:none set inline or by a "hidden" class (jsdom has no layout)
const shown = (e) => { for (let n = e; n && n.nodeType === 1; n = n.parentNode || (n.getRootNode && n.getRootNode().host)) { if (n.hidden || (n.classList && n.classList.contains("hidden")) || (n.style && n.style.display === "none") || n.getAttribute("aria-hidden") === "true" && n !== e) return false; if (!n.parentNode && n.getRootNode && n.getRootNode().host) { n = n.getRootNode().host; if (n.hidden || n.classList.contains("hidden")) return false; } } return true; };
const FRONT = '[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet, #ov > .tpage, .overlay:not(.hidden) .modal';
const front = (h) => { const c = qall(h, FRONT).filter((e) => shown(e) && !e.closest("[inert]")); return c.pop() || null; };
function title(h) {
  const fr = front(h);
  const s = fr ? [...fr.querySelectorAll(".k-sheet-title, .mtitle, h1, h2, [role=heading], .k-title, .sh-t, .shead")].find((x) => shown(x)) : qall(h, ".k-bar .k-title, .appbar h1, .appbar .t").filter((x) => shown(x)).pop();
  return `${fr ? "sheet" : "page"}:${s ? vt(s).slice(0, 60) : fr ? vt(fr).slice(0, 40) : "?"}`;
}
const toastNow = (h) => { const out = []; for (const id of ["toasttext", "toastmsg"]) { const e = h.w.document.getElementById(id); if (e && e.textContent.trim() && shown(e)) out.push(e.textContent.trim()); } return out.join(" / "); };
const tgtEls = (h) => { const fr = front(h); return qall(h, "button, [role=button], a[href], summary").filter((e) => shown(e) && !e.closest("[inert]") && (!fr || fr.contains(e)) && !e.closest(".k-nav, .k-fabband") && !e.matches(".k-fab, [aria-label=Back], [aria-label=Close], .k-x, [data-kdtab], [data-ttab], [data-act=atab]") && !e.disabled); };
const lab = (e) => (e.getAttribute("aria-label") || vt(e)).replace(/\s+/g, " ").slice(0, 60);
function targets(h) {
  const seen = {};
  return tgtEls(h).map((e, i) => { const t = lab(e); const n = (seen[t] = (seen[t] || 0) + 1); return { i, t, n }; })
    .filter((x) => x.t && !SKIP.test(x.t.replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, "")));
}
async function go(h, rt) {
  const [kind, a] = rt.split(":");
  const tabs = qall(h, ".k-nav .k-tab"); const ti = ["main", "today", "log", "money", "more"].indexOf(kind);
  if (ti >= 0) { if (!tabs[ti]) throw new Error("no tab " + kind); tabs[ti].click(); await tick(220); return; }
  if (tabs[0]) { tabs[0].click(); await tick(150); }
  const click = async (sel, ms = 260) => { const e = q(h, sel).filter(shown)[0] || q(h, sel)[0]; if (!e) throw new Error("nothing at " + sel); e.click(); await tick(ms); };
  if (kind === "menu") return click(MENU[app]);
  if (kind === "add") return click(ADD[app]);
  if (kind === "logsheet") return click(LOG[app]);
  if (kind === "search") { const b = qall(h, ".k-bar [aria-label^=Search], #searchbtn, [data-act=search]").filter(shown)[0]; if (!b) throw new Error("no search"); b.click(); await tick(260); return; }
  await click(OPEN[app], 320);
  if (kind === "dtab") { const e = qall(h, DTAB[app]).filter(shown)[+a]; if (!e) throw new Error("no dtab " + a); e.click(); await tick(260); }
  if (kind === "dmenu") await click("#tpmenu");
}
const snap = (h) => { const fr = front(h); const t = fr ? vt(fr) : h.roots().map((r) => vt(r.body || r)).join(" | "); return t.replace(/\b\d{1,2}:\d\d( [AP]M)?\b/g, "HH:MM").slice(0, 700); };
const EMPTY = process.argv.includes("--empty"); // (first run: no sample data)
const FREE = process.argv.includes("--free"); // (Siphon Free; Corkbark is Free unless its samples say otherwise)
const boot = () => BOOT[app]({ ...SIZES[size], ...(EMPTY ? { samples: false } : {}), ...(FREE ? { pro: false } : {}) });
(async () => {
  const t0 = Date.now(), res = { label: LABEL, app, size, routes: {}, taps: {}, bootErrs: [] };
  ERRS.length = 0;
  let h = await boot(); res.bootErrs = [...h.errs, ...ERRS.splice(0)];
  let nt = 0; try { await go(h, "detail"); nt = qall(h, DTAB[app]).filter(shown).length; } catch (e) { res.bootErrs.push("detail: " + e.message); }
  h.w.close();
  const roots = ["main", "today", "log", "money", "more", "menu", "add", "logsheet", "search", "detail", ...Array.from({ length: nt }, (x, i) => `dtab:${i}`), ...(app === "siphon" ? ["dmenu"] : [])];
  for (const rt of roots) {
    h = await boot(); ERRS.length = 0;
    try { await go(h, rt); } catch (e) { res.routes[rt] = { error: e.message }; h.w.close(); continue; }
    const ts = targets(h);
    res.routes[rt] = { title: title(h), text: snap(h), targets: ts.map((x) => x.t + (x.n > 1 ? ` #${x.n}` : "")), errs: ERRS.splice(0) };
    h.w.close();
    for (const t of ts.slice(0, /^(more|menu|dmenu|money)$/.test(rt) ? 2 * DEEP : DEEP)) {
      h = await boot(); ERRS.length = 0;
      const key = `${rt} → ${t.t}${t.n > 1 ? ` #${t.n}` : ""}`;
      try {
        await go(h, rt);
        const els = tgtEls(h).filter((e) => lab(e) === t.t), e = els[t.n - 1];
        if (!e) { res.taps[key] = { gone: true }; h.w.close(); continue; }
        const before = toastNow(h);
        e.click(); await tick(300);
        const ts2 = toastNow(h);
        res.taps[key] = { title: title(h), toast: ts2 !== before ? ts2 : "", text: snap(h), errs: ERRS.splice(0) };
      } catch (er) { res.taps[key] = { error: String(er && er.message || er), errs: ERRS.splice(0) }; }
      h.w.close();
    }
  }
  res.ms = Date.now() - t0;
  fs.mkdirSync(OUTD, { recursive: true });
  const f = path.join(OUTD, `crawl-${LABEL}-${app}-${size}${EMPTY ? "-empty" : ""}${FREE ? "-free" : ""}.json`);
  fs.writeFileSync(f, JSON.stringify(res, null, 1));
  console.log(f, Object.keys(res.taps).length, "taps", Math.round(res.ms / 1000) + "s", "errors:", Object.values(res.taps).filter((x) => x.errs && x.errs.length).length);
  process.exit(0);
})();
