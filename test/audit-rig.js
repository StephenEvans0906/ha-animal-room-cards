// The full look audit (docs/design/ecosystem/audit/, test3549): taps through every reachable screen of Siphon, Corkbark and
// Leaflitter at phone size (test/kit-rig.js), and scans each for parts that aren't the shared kit's. Not a test itself.
//   const A = require("./audit-rig"); const screens = await A.crawl(browser, app, { shots: dir }); // [{ key, title, root, path, find }]
// A screen is what a tap from one of the roots (the five tabs, the ⋮ sheet, the detail page and its tabs, the Log sheet,
// Add, Search) leads to: the top sheet or dialog if one opened, else the page. Taps that delete, share, buy or leave the
// app are never made (SKIP).
const R = require("./kit-rig"), path = require("path");
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const DTAB = { siphon: "[data-ttab]", corkbark: ".k-tabs [data-act=atab]", leaflitter: "[data-kdtab]" };
const SKIP = /delete|remove|archive|clear|reset|replace|erase|wipe|sign (in|out)|log out|tend all|^done$|^fed$|^fed today|refused|^misted|cleaned|dose given|^logged|keep them|unlock|^buy|purchase pro|restore purchase|subscribe|^send|share|print|copy|undo|tap again|^save|^add$|add animal|add colony|^log$|^log it|^yes|use its care|report a problem|rate|privacy|terms|website|app store|play store|github|email|feedback|help &|visit|our apps|corkbark$|leaflitter$|siphon$|reload|update now|install|^cancel|^close|^back|^×|got it|start over|demo|samples|try it/i;
// the scan: run in the page, on what's on top (what a tap would reach), in the front sheet / dialog / page
const SCAN = String.raw`(() => { const vt = (e) => { const a = e.getAttribute && e.getAttribute("aria-label"); if (a) return a; let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") w(c); } }; w(e); return t; };
  const deep = window.__deep, vis = window.__vis;
  const deepAt = (x, y) => { let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; } return el; };
  const onTop = (e) => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth) return false; const x = Math.min(Math.max(r.left + r.width / 2, 1), innerWidth - 1), y = Math.min(Math.max(r.top + Math.min(r.height / 2, 20), 1), innerHeight - 1), t = deepAt(x, y); return !!t && (e === t || e.contains(t) || t.contains(e)); };
  const cls = (e) => String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || "");
  const kit = (e) => /(^|\s)k-/.test(cls(e));
  const kitNear = (e) => kit(e) || (e.parentElement && kit(e.parentElement)) || !!e.closest(".k-nav, .k-tabs, .k-chips, .k-pills, .k-group, .k-month, .k-sheet-foot, .k-dfoot, .k-row, .k-empty-acts, .k-tiles, .k-hero, .k-bar, .k-msheet, .k-viewsw");
  const txt = (e) => vt(e).trim().replace(/\s+/g, " ").slice(0, 40);
  const ITEM = /^[\u{1F400}-\u{1F43F}\u{1F980}-\u{1F9AE}\u{1FAB0}-\u{1FABF}\u{1F331}-\u{1F344}\u{1F311}-\u{1F318}\u{1FAA8}\u{1FAB5}\u{1F33E}\u{1F340}-\u{1F343}]/u;
  const EMO = /^[\p{Extended_Pictographic}\u2795\u2716\u2715\u25A6]/u;
  const dlg = deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(vis).filter((e) => !e.closest("[inert]")).pop();
  const front = dlg || null;
  const inFront = (e) => !front || front.contains(e);
  const title = (() => { const s = front ? [...front.querySelectorAll(".k-sheet-title, .mtitle, h1, h2, [role=heading], .k-title")].find(vis) : deep(".k-bar .k-title, .k-title").filter(vis).pop(); return s ? s.textContent.trim().replace(/\s+/g, " ").slice(0, 60) : (front ? txt(front).slice(0, 30) : ""); })();
  const f = { btn: [], emoji: [], head: [], sheet: [] };
  for (const b of deep("button, [role=button], a.btn, a.link").filter(vis)) { if (!inFront(b) || b.closest("[inert], svg, .k-nav") || !onTop(b)) continue;
    if (!kitNear(b)) f.btn.push(txt(b) + " <" + cls(b).slice(0, 30) + ">");
    const t = vt(b).trim(); if (t && EMO.test(t) && !ITEM.test(t) && !b.getAttribute("aria-label")) f.emoji.push(t.slice(0, 30)); }
  for (const h of deep("h1, h2, h3, h4, .sect, .sbt, [role=heading]").filter(vis)) { if (!inFront(h) || h.closest("[inert], button, summary, .k-hero, .k-empty, .k-sheet-head, .k-bar, .k-dhead") || !onTop(h)) continue; if (!kit(h)) f.head.push(txt(h) + " <" + cls(h).slice(0, 30) + ">"); }
  if (front && !kit(front) && !/(^|\s)(tpage|mmodal)(\s|$)/.test(cls(front))) f.sheet.push((title || "?") + " <" + front.tagName.toLowerCase() + "." + cls(front).slice(0, 30) + ">");
  return { title, dialog: !!front, find: f };
})()`;
const TARGETS = String.raw`(() => { const vt = (e) => { const a = e.getAttribute && e.getAttribute("aria-label"); if (a) return a; let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") w(c); } }; w(e); return t; };
  const deep = window.__deep, vis = window.__vis;
  const deepAt = (x, y) => { let el = document.elementFromPoint(x, y); while (el && el.shadowRoot) { const n = el.shadowRoot.elementFromPoint(x, y); if (!n || n === el) break; el = n; } return el; };
  const onTop = (e) => { const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight - 100 || r.width < 8) return false; const t = deepAt(Math.min(r.left + r.width / 2, innerWidth - 1), Math.max(1, Math.min(r.top + Math.min(r.height / 2, 20), innerHeight - 1))); return !!t && (e === t || e.contains(t)); };
  const dlg = deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(vis).filter((e) => !e.closest("[inert]")).pop();
  return deep("button, [role=button], a[href], summary").filter(vis).filter((e) => (!dlg || dlg.contains(e)) && !e.closest("[inert], .k-nav, .k-fabband") && !e.matches(".k-fab, [aria-label=Back], [aria-label=Close], [aria-label='Close Menu'], .k-x, [data-kdtab], [data-ttab], [data-act=atab], input") && !(e.closest(".k-bar, .k-dhead, .tpbar") && /share/i.test(e.getAttribute("aria-label") || "")))
    .map((e) => ({ t: vt(e).trim().replace(/\s+/g, " ").slice(0, 50), top: true }));
})()`;
async function root(h, app, r) {
  const [kind, arg] = r.split(":");
  if (["main", "today", "log", "money", "more"].includes(kind)) { await h.tab(kind); return; }
  await h.tab("main");
  if (kind === "menu") return h.click(MENU[app], 800);
  if (kind === "add") return h.click(ADD[app], 900);
  if (kind === "logsheet") return h.click(LOG[app], 900);
  if (kind === "search") { await h.page.evaluate(() => { const b = window.__deep(".k-bar [aria-label^=Search]").find(window.__vis); if (b) b.click(); }); return h.wait(700); }
  await h.click(OPEN[app], 900);
  if (kind === "dtab") { await h.page.evaluate(([s, i]) => { const e = window.__deep(s).filter(window.__vis)[+i]; if (e) e.click(); }, [DTAB[app], arg]); await h.wait(700); }
  if (kind === "dmenu") await h.click("#tpmenu", 700);
}
async function rootsOf(b, app) {
  const h = await R.open(b, app, { photos: false }); await h.click(OPEN[app], 900);
  const n = await h.page.evaluate((s) => window.__deep(s).filter(window.__vis).length, DTAB[app]); await h.close();
  return ["main", "today", "log", "money", "more", "menu", "add", "logsheet", "search", "detail", ...Array.from({ length: n }, (x, i) => `dtab:${i}`), ...(app === "siphon" ? ["dmenu"] : [])];
}
async function crawl(b, app, { shots = null, log = () => {} } = {}) {
  const seen = new Map(), out = [], second = [], DEEP = ["more", "menu", "dmenu", "money"];
  const record = async (h, rt, pathTxt) => {
    await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); window.__deep(".k-toast").forEach((e) => { e.style.display = "none"; }); });
    const s = await h.page.evaluate(SCAN);
    if (rt.startsWith("dtab")) { const tn = await h.page.evaluate(() => { const t = window.__deep('.k-tabs [aria-selected="true"]').filter(window.__vis).pop(); return t ? t.textContent.trim() : ""; }); if (tn) s.title = `${s.title} · ${tn}`; }
    const key = `${s.dialog ? "sheet" : "page"}:${s.title || "?"}`;
    if (seen.has(key)) return seen.get(key);
    const item = { key, title: s.title || "(untitled)", dialog: s.dialog, root: rt, path: pathTxt, find: s.find, n: out.length + 1 };
    seen.set(key, item); out.push(item);
    if (shots) await h.page.screenshot({ path: path.join(shots, `${app}-${String(item.n).padStart(3, "0")}.png`) });
    log(`${app} #${item.n} ${key} ← ${pathTxt}`);
    return item;
  };
  for (const rt of await rootsOf(b, app)) {
    let h = await R.open(b, app, { photos: false });
    try { await root(h, app, rt); } catch (e) { log(`${app} root ${rt}: ${e.message}`); await h.close(); continue; }
    await record(h, rt, rt);
    const ts = (await h.page.evaluate(TARGETS)).map((t, i) => ({ ...t, i })).filter((t) => t.top && t.t && !SKIP.test(t.t));
    await h.close();
    for (const t of ts.slice(0, 45)) {
      h = await R.open(b, app, { photos: false });
      try {
        await root(h, app, rt);
        const ok = await h.page.evaluate(([src, i, want]) => { const dlg = window.__deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(window.__vis).filter((e) => !e.closest("[inert]")).pop(); const all = window.__deep("button, [role=button], a[href], summary").filter(window.__vis).filter((e) => (!dlg || dlg.contains(e)) && !e.closest("[inert], .k-nav, .k-fabband") && !e.matches(".k-fab, [aria-label=Back], [aria-label=Close], [aria-label='Close Menu'], .k-x, [data-kdtab], [data-ttab], [data-act=atab], input") && !(e.closest(".k-bar, .k-dhead, .tpbar") && /share/i.test(e.getAttribute("aria-label") || "")));
          const vt = (e) => { const a = e.getAttribute && e.getAttribute("aria-label"); if (a) return a; let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") w(c); } }; w(e); return t; }; const nz = (x) => String(x).replace(/[\p{Extended_Pictographic}\uFE0F\u2795\u25A6\s]/gu, ""); const e = all[i]; if (!e || nz(vt(e).trim().replace(/\s+/g, " ").slice(0, 50)) !== nz(want)) return false; try { e.scrollIntoView({ block: "center" }); } catch (x) { /* fine */ } e.click(); return true; }, [TARGETS, t.i, t.t]);
        if (ok) { await h.wait(900); const before = out.length; const it = await record(h, rt, `${rt} → ${t.t}`);
          if (out.length > before && DEEP.includes(rt)) second.push({ rt, first: t, item: it, ts: (await h.page.evaluate(TARGETS)).map((x, i) => ({ ...x, i })).filter((x) => x.t && !SKIP.test(x.t)).slice(0, 8) }); }
      } catch (e) { log(`${app} ${rt} → ${t.t}: ${e.message}`); }
      await h.close();
    }
  }
  // the second level: from a page or sheet a More row, a menu item or Money led to (Breeding → Pairings, Supplies → Add...)
  const clickT = async (h, t) => h.page.evaluate(([i, want]) => { const dlg = window.__deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(window.__vis).filter((e) => !e.closest("[inert]")).pop(); const all = window.__deep("button, [role=button], a[href], summary").filter(window.__vis).filter((e) => (!dlg || dlg.contains(e)) && !e.closest("[inert], .k-nav, .k-fabband") && !e.matches(".k-fab, [aria-label=Back], [aria-label=Close], [aria-label='Close Menu'], .k-x, [data-kdtab], [data-ttab], [data-act=atab], input") && !(e.closest(".k-bar, .k-dhead, .tpbar") && /share/i.test(e.getAttribute("aria-label") || "")));
    const vt = (e) => { const a = e.getAttribute && e.getAttribute("aria-label"); if (a) return a; let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") w(c); } }; w(e); return t; }; const nz = (x) => String(x).replace(/[\p{Extended_Pictographic}\uFE0F\u2795\u25A6\s]/gu, ""); const e = all[i]; if (!e || nz(vt(e).trim().replace(/\s+/g, " ").slice(0, 50)) !== nz(want)) return false; try { e.scrollIntoView({ block: "center" }); } catch (x) { /* fine */ } e.click(); return true; }, [t.i, t.t]);
  for (const sc of second) for (const t of sc.ts) {
    const h = await R.open(b, app, { photos: false });
    try { await root(h, app, sc.rt); if (await clickT(h, sc.first)) { await h.wait(900); if (await clickT(h, t)) { await h.wait(900); await record(h, sc.rt, `${sc.rt} → ${sc.first.t} → ${t.t}`); } } } catch (e) { log(`${app} ${sc.rt} → ${sc.first.t} → ${t.t}: ${e.message}`); }
    await h.close();
  }
  return out;
}
// replay(h, app, steps): from a fresh boot, the root then each tap by its exact words (the screens.md path); true when every
// tap was found. scan(h): the recorded scan of what's on top now.
const CLICKABLE = `const dlg = window.__deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(window.__vis).filter((e) => !e.closest("[inert]")).pop(); return window.__deep("button, [role=button], a[href], summary").filter(window.__vis).filter((e) => (!dlg || dlg.contains(e)) && !e.closest("[inert], .k-nav, .k-fabband"));`;
async function replay(h, app, steps) {
  await root(h, app, steps[0]);
  for (const want of steps.slice(1)) {
    const ok = await h.page.evaluate(([src, want]) => { const all = new Function(src)(); const vt = (e) => { const a = e.getAttribute && e.getAttribute("aria-label"); if (a) return a; let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") w(c); } }; w(e); return t; }; const nz = (x) => String(x).replace(/[\p{Extended_Pictographic}\uFE0F\u2795\u25A6\s]/gu, ""); const e = all.find((x) => nz(vt(x).trim().replace(/\s+/g, " ").slice(0, 50)) === nz(want)) || all.find((x) => nz(want).length > 6 && nz(vt(x)).startsWith(nz(want).slice(0, 24))); if (!e) return false; try { e.scrollIntoView({ block: "center" }); } catch (x) { /* fine */ } e.click(); return true; }, [CLICKABLE, want]);
    if (!ok) return false; await h.wait(900);
  }
  return true;
}
const scan = (h) => h.page.evaluate(SCAN);
module.exports = { crawl, replay, scan, SCAN, R };
