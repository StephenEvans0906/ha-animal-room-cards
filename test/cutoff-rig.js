// Cut-off text sweep (test5000-test5003; docs/design/cutoff/): Siphon, Corkbark and Leaflitter in Chromium with worst-case
// made-up data (40+ character names, $12,345.67 and −$2,345.51, 1,250 livestock, long notes, a water change 120 days
// late), every screen of docs/design/ecosystem/audit/screens.json plus EXTRA below, each measured at several phone widths,
// at Android's largest text (200%, text-size-adjust as the WebView's text zoom) and at a tablet width. A text is cut off
// when it is wider or taller than a box that hides overflow (ellipsis, line clamp, overflow hidden), when it runs past
// an ancestor that clips, or when it runs off the side of the screen. Not a test itself.
//   const C = require("./cutoff-rig"); const r = await C.sweep(browser, "siphon", { part: 0, parts: 1 }); // { found, screens, missed }
// To sweep a new screen: add its taps to EXTRA (or re-run the look audit, which rewrites screens.json). Names in the taps
// are the sample names: open() renames them (RENAME) and the taps follow.
const fs = require("fs"), path = require("path");
const R = require("./kit-rig");
const S = require("../scripts/store-shots.js");

// ---------- worst-case data ----------
// Siphon: the store-shots data, renamed and scaled up (tanks, livestock, gear, food, a treatment, money)
const RENAME = {
  siphon: {
    "Planted Community": "Dwarf Crayfish (Diminutus + Texanus) Breeder",
    "Axolotl Tank": "Axolotl Tank (Leucistic Pair, Chilled 40 Breeder)",
    "Bichir Planted": "Endlicher's Bichir (Linguine) Grow-Out Tank",
    "Cory Tank": "Quarantine And Hospital Tank For New Corydoras",
    "Harlequin Rasboras": "Trigonostigma Heteromorpha (Harlequin Rasbora)",
    "Amano Shrimp": "Neocaridina Davidi Blue Dream Shrimp",
    "Endler Guppies": "Endler's Livebearers (Tiger, Black Bar Mix)",
    "Albino Senegal Bichir": "Endlicher's Bichir (Linguine)",
    "Axolotl": "Leucistic Axolotl (Ambystoma Mexicanum)",
    "Ich Medicine": "Seachem ParaGuard Ich And Fungus Treatment",
    "Canister Filter": "Fluval FX6 Canister Filter (Main Return)",
    "Sponge Filter": "Double Sponge Filter With Air Stone",
    "Micro Pellets": "Hikari Micro Pellets And Frozen Baby Brine Shrimp",
  },
  corkbark: {
    "Sample: Noodle": "Sample: Sir Reginald Noodlesworth The Third",
    "Sample: Mango": "Sample: Endlicher's Mango (Tremper Albino)",
    "Ball Python": "Ball Python (Banana Clown Pastel Het Pied)",
    "Leopard Gecko": "Leopard Gecko (Super Giant Tremper Albino)",
    "Dubia Roaches": "Dubia Roaches (Medium, Gut-Loaded)",
    "Small Rat": "Small Frozen/Thawed Rat (Rodent Pro)",
  },
  leaflitter: {
    "Dairy Cow": "Porcellio Laevis 'Dairy Cow' (High White Line)",
    "Rubber Ducky": "Rubber Ducky Cubaris (Breeder Line B, Pale Morph)",
    "Local Expo": "Midwest Reptile And Invertebrate Expo (Booth 14)",
    "Leaf Litter": "Oak, Magnolia And Sea Grape Leaf Litter Mix (5 Gallon Bag)",
  },
};
const LONG_NOTE = "White spots on two panda corys and the albino by the heater; raised the temperature two degrees, added salt and started the treatment. Check the gills again Saturday morning before the water change.";
function siphonSteps() {
  const T = RENAME.siphon, rn = (v) => (typeof v === "string" && T[v] ? T[v] : v);
  return S.steps().map(([svc, d0]) => {
    const d = JSON.parse(JSON.stringify(d0));
    if (d.tank) d.tank = rn(d.tank);
    if (d.what) d.what = rn(d.what);
    if (d.changes) { if (d.changes.food) d.changes.food = rn(d.changes.food); (d.changes.equipmentList || []).forEach((g) => { g.name = rn(g.name); }); }
    if (d.type === "added" && d.what === T["Endler Guppies"]) d.count = 1250;
    if (d.type === "added" && d.what === T["Amano Shrimp"]) d.count = 300;
    if (d.type === "birth") d.count = 250;
    if (d.type === "note") d.note = LONG_NOTE;
    if (d.type === "wc" && d.tank === "Guppy Tank") d.date = (() => { const x = new Date(S.NOW); x.setDate(x.getDate() - 120); return x.toISOString().slice(0, 10); })();
    if (d.type === "expense" && d.what === "Water Conditioner") { d.what = "Custom Rimless Tank And Stand (Low Iron Glass)"; d.price = 12345.67; }
    if (d.type === "sale" && d.extra && d.extra.platform === "Facebook") { d.price = 2345.51; d.extra.platform = "Facebook Marketplace (Local Pickup Only)"; }
    return [svc, d];
  });
}
// the sample names in a text, renamed in one pass (longest first, so "Axolotl Tank" isn't read as "Axolotl")
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function renamed(app, t) { const m = RENAME[app], keys = Object.keys(m).sort((a, b) => b.length - a.length); return String(t).replace(new RegExp(keys.map(esc).join("|"), "g"), (k) => m[k]); }
// Corkbark and Leaflitter: their own samples, then the stored lists rewritten (names, money, counts) and the app opened again
const NUMS = {
  corkbark: [[/(\\"price\\":)120\b/g, "$112345.67"], [/(\\"grams\\":)395\b/g, "$12345"]],
  leaflitter: [[/(\\"price\\":)12\.99\b/g, "$112345.67"], [/(\\"price\\":)35\b/g, "$12345.51"], [/(\\"count\\":)50\b/g, "$11250"], [/(\\"count\\":)\\"24\\"/g, '$1\\"300\\"'], [/(\\"qty\\":)\\"60\\"/g, '$1\\"1250\\"']],
};
async function stretchStored(h, app) {
  await h.page.evaluate(([map, nums]) => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k.startsWith("__sweepfs/")) continue;
      let v = localStorage.getItem(k);
      v = v.replace(new RegExp(Object.keys(map).sort((a, b) => b.length - a.length).map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g"), (x) => map[x]);
      for (const [re, to] of nums) v = v.replace(new RegExp(re[0], re[1]), to);
      localStorage.setItem(k, v);
    }
  }, [RENAME[app], (NUMS[app] || []).map(([re, to]) => [[re.source, re.flags], to])]);
}

// ---------- the app ----------
// Siphon keeps its files in memory: they are kept across a reload in sessionStorage, so each screen starts from a reload
const KEEP = `(() => { try { const k = sessionStorage.getItem("__cutfiles"); if (k && window.__files) Object.assign(window.__files, JSON.parse(k)); } catch (e) {} addEventListener("pagehide", () => { try { if (window.__files) sessionStorage.setItem("__cutfiles", JSON.stringify(window.__files)); } catch (e) {} }); })();`;
// the phone's text size, set before the app draws (as Android's font scale is), kept across reloads
const ZOOM = `(() => { const z = sessionStorage.getItem("__cutzoom"); if (!z || z === "1") return; const s = () => { document.documentElement.style.cssText += ";-webkit-text-size-adjust:" + z * 100 + "%;text-size-adjust:" + z * 100 + "%"; }; if (document.documentElement) s(); else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); s(); } }).observe(document, { childList: true }); })();`;
async function open(b, app) {
  const h = await R.open(b, app, { samples: app !== "siphon" });
  await h.ctx.addInitScript(ZOOM);
  if (app === "siphon") {
    const bad = await h.page.evaluate(async (list) => {
      const c = document.querySelector("fish-room-card"), out = [];
      for (const [service, data] of list) { const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r || !r.response || r.response.ok === false) out.push(service + " " + JSON.stringify(r && r.response).slice(0, 120)); }
      return out;
    }, siphonSteps());
    if (bad.length) throw new Error("Siphon seed: " + bad.join("; "));
    // livestock rows linked to the guide (each with its species chip): one named as its species ("Clown Pleco": a short
    // "ⓘ Care"), one with a long species name of its own, and the long-named axolotl
    await h.page.evaluate(() => {
      const f = window.__files, k = Object.keys(f).find((x) => /tanks\.json$/.test(x)), list = JSON.parse(f[k]);
      const it = list.find((x) => /^Axolotl Tank/.test(x.summary)), d = JSON.parse(it.description);
      d.livestock[0].species = "axolotl";
      d.livestock.push({ name: "Clown Pleco", count: 1, species: "clown-pleco" }, { name: "Leopard Bushfish", count: 2, species: "leopard-ctenopoma" });
      it.description = JSON.stringify(d); f[k] = JSON.stringify(list);
    });
    await h.ctx.addInitScript(KEEP);
    await h.page.evaluate(() => sessionStorage.setItem("__cutfiles", JSON.stringify(window.__files)));
  } else await stretchStored(h, app);
  h.reset = async () => { await h.page.reload(); await h.page.waitForTimeout(app === "siphon" ? 700 : 600); await h.page.evaluate(new Function(DEEP_SRC)); await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); }); };
  await h.reset();
  return h;
}
const DEEP_SRC = `window.__deep = (sel, root = document) => { const out = []; const walk = (r) => { r.querySelectorAll(sel).forEach((e) => out.push(e)); r.querySelectorAll("*").forEach((e) => { if (e.shadowRoot) walk(e.shadowRoot); }); }; walk(root); return out; };
window.__vis = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const c = getComputedStyle(e); return c.visibility !== "hidden" && c.opacity !== "0"; };`;

// ---------- the screens ----------
const MENU = { siphon: "#appmenu", corkbark: "[data-act=mainmenu]", leaflitter: "[data-isotool=tools]" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const LOG = { siphon: "#appfab", corkbark: ".fab", leaflitter: "#isofab" };
const DTAB = { siphon: "[data-ttab]", corkbark: ".k-tabs [data-act=atab]", leaflitter: "[data-kdtab]" };
// screens the look audit doesn't list: a toast, the Pro sheet, empty states (each: title and taps, as screens.json)
const EXTRA = {
  siphon: [
    { title: "Toast", steps: ["main", "@toast"] },
    { title: "Money · Breakdown", steps: ["money", "Breakdown"] },
    { title: "Money · Transactions", steps: ["money", "Transactions"] },
  ],
  corkbark: [
    { title: "Toast", steps: ["main", "@toast"] },
    { title: "Money · See All", steps: ["money", "See All Money"] },
  ],
  leaflitter: [
    { title: "Toast", steps: ["main", "@toast"] },
    { title: "Leaflitter Pro", steps: ["more", "Pro (Unlocked On This Test Build)"] },
  ],
};
function screens(app) {
  const list = JSON.parse(fs.readFileSync(path.join(__dirname, "../docs/design/ecosystem/audit/screens.json"), "utf8")).filter((s) => s.app === app && !s.variantOf);
  const ren = (t) => renamed(app, t);
  // (the same sheet opened from another of the item page's tabs, "Add A Photo · Photos" after "Add A Photo · Overview": once)
  const seen = new Set();
  const one = list.filter((s) => { const base = s.kind === "sheet" && s.title.includes(" · ") ? s.title.replace(/ · [^·]+$/, "") : null; if (base && [...seen].some((t) => t.includes(" · ") && t.replace(/ · [^·]+$/, "") === base)) return false; seen.add(s.title); return true; });
  return [...one, ...EXTRA[app]].map((s, i) => ({ title: ren(s.title), steps: s.steps.map(ren), orig: s.steps, n: i + 1 }));
}
const wait = (h, ms) => h.page.waitForTimeout(ms);
// until the screen holds still: no animation running, nothing added or moved for two looks in a row (at most 2.5 s)
const SETTLE = String.raw`async () => { const sig = () => { let n = 0, hgt = 0; const walk = (r) => { for (const e of r.querySelectorAll("*")) { n++; if (e.shadowRoot) walk(e.shadowRoot); } }; walk(document); const m = document.querySelector("fish-room-card, isopod-room-card"); hgt = (m && m.shadowRoot ? m.shadowRoot.innerHTML.length : 0) + document.body.innerHTML.length; return n + ":" + hgt; };
  const t0 = performance.now(); let last = "", same = 0;
  while (performance.now() - t0 < 2500) { await new Promise((r) => setTimeout(r, 70)); const run = document.getAnimations().some((a) => a.playState === "running" && a.effect && a.effect.getComputedTiming().endTime !== Infinity); const s = sig(); if (!run && s === last) { if (++same >= 2) return; } else same = 0; last = s; } }`;
const settle = (h) => h.page.evaluate(new Function("return " + SETTLE)()).catch(() => {});
const clickSel = (h, sel) => h.page.evaluate((s) => { const e = window.__deep(s).find(window.__vis) || window.__deep(s)[0]; if (!e) return false; e.click(); return true; }, sel);
async function root(h, app, r) {
  const [kind, arg] = r.split(":");
  const tab = (key) => h.page.evaluate((i) => { const b = window.__deep(".k-nav .k-tab")[i]; if (!b) return false; b.click(); return true; }, ["main", "today", "log", "money", "more"].indexOf(key));
  if (["main", "today", "log", "money", "more"].includes(kind)) { const ok = await tab(kind); await wait(h, 450); return ok; }
  if (kind === "menu") return clickSel(h, MENU[app]);
  if (kind === "add") return clickSel(h, ADD[app]);
  if (kind === "logsheet") return clickSel(h, LOG[app]);
  if (!(await clickSel(h, OPEN[app]))) return false;
  await wait(h, 500);
  if (kind === "dtab") { const ok = await h.page.evaluate(([s, i]) => { const e = window.__deep(s).filter(window.__vis)[+i]; if (!e) return false; e.click(); return true; }, [DTAB[app], arg]); await wait(h, 350); return ok; }
  if (kind === "dmenu") return clickSel(h, "#tpmenu");
  return true;
}
const CLICK = String.raw`([want]) => { const dlg = window.__deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(window.__vis).filter((e) => !e.closest("[inert]")).pop();
  const all = window.__deep("button, [role=button], a[href], summary").filter(window.__vis).filter((e) => (!dlg || dlg.contains(e)) && !e.closest("[inert], .k-nav, .k-fabband"));
  const vt = (e) => { const a = e.getAttribute && e.getAttribute("aria-label"); if (a) return a; let t = ""; const w = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) t += c.textContent; else if (c.nodeType === 1 && !c.hidden && c.tagName !== "STYLE") w(c); } }; w(e); return t; };
  const nz = (x) => String(x).replace(/[\p{Extended_Pictographic}\uFE0F\u2795\u25A6\s]/gu, "");
  const e = all.find((x) => nz(vt(x).trim().replace(/\s+/g, " ").slice(0, 50)) === nz(want)) || all.find((x) => nz(want).length > 6 && nz(vt(x)).startsWith(nz(want).slice(0, 24))) || all.find((x) => nz(want).length > 6 && nz(vt(x)).includes(nz(want).slice(0, 18)));
  if (!e) return false; try { e.scrollIntoView({ block: "center" }); } catch (x) { /* fine */ } e.click(); return true; }`;
async function go(h, app, steps, orig = steps, z = 1) {
  await h.page.evaluate((z) => sessionStorage.setItem("__cutzoom", String(z)), z);
  await h.reset();
  if (!(await root(h, app, steps[0]))) return false;
  await wait(h, 200); await settle(h);
  for (const [i, want] of steps.slice(1).entries()) {
    if (want === "@toast") { await h.toast("✅ Saved: Water Change For " + RENAME.siphon["Planted Community"], true); continue; }
    const tap = (w) => h.page.evaluate(new Function("return " + CLICK)(), [w]).catch(() => false);
    if (!(await tap(want)) && !(orig[i + 1] !== want && (await tap(orig[i + 1])))) return false; // (a name the guide keeps: the sample's own words)
    await wait(h, 250); await settle(h);
  }
  return true;
}

// ---------- the measure ----------
// What's cut off on what's showing now (the front sheet or dialog, else the page), through shadow roots.
const MEASURE = String.raw`(() => {
  const deep = window.__deep, vis = window.__vis, out = [];
  const dlg = deep('[role="dialog"], .k-sheet, .k-full, .k-msheet, .bsheet .modal, .overlay > .modal, .sheet').filter(vis).filter((e) => !e.closest("[inert]")).pop();
  const W = innerWidth;
  const parentOf = (e) => e.parentElement || (e.parentNode && e.parentNode.host) || null;
  const cls = (e) => String(e.className && e.className.baseVal !== undefined ? e.className.baseVal : e.className || "").trim().split(/\s+/).slice(0, 2).join(".");
  const sel = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (cls(e) ? "." + cls(e) : "");
  const where = (e) => { const p = []; let x = e; for (let i = 0; x && i < 3; i++) { p.unshift(sel(x)); x = parentOf(x); } return p.join(" > "); };
  const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  const shown = (e) => { for (let x = e; x && x.nodeType === 1; x = parentOf(x)) { const c = getComputedStyle(x); if (c.display === "none" || c.visibility === "hidden" || c.opacity === "0") return false; if (x.hidden || x.matches("[inert]")) return false; if (c.position === "absolute" && (c.clip !== "auto" || (/hidden|clip/.test(c.overflow) && x.getBoundingClientRect().width <= 2))) return false; } return true; }; // (a screen reader's words, visually hidden: .k-vh)
  const tRect = (nodes) => { let L = 1e9, Rr = -1e9, T = 1e9, B = -1e9; for (const n of nodes) { const rg = document.createRange(); rg.selectNodeContents(n); for (const r of rg.getClientRects()) { if (r.width < 1) continue; L = Math.min(L, r.left); Rr = Math.max(Rr, r.right); T = Math.min(T, r.top); B = Math.max(B, r.bottom); } } return Rr < L ? null : { left: L, right: Rr, top: T, bottom: B }; };
  const els = (dlg ? deep("*", dlg).concat([dlg]) : deep("*")).filter((e) => !/^(STYLE|SCRIPT|SVG|PATH|TITLE|OPTION|TEXTAREA|INPUT|SELECT|TEMPLATE|NOSCRIPT)$/i.test(e.tagName) && !(e.closest && e.closest("svg")));
  const seen = new Set();
  const inlineOnly = (e) => e.children.length > 0 && [...e.children].every((c) => /^inline/.test(getComputedStyle(c).display) && !c.children.length) && e.textContent.trim();
  const split = (n) => { const s = n.textContent, re = /[^\s\-\u2010-\u2014/·]{3,}/g; let m; while ((m = re.exec(s))) { const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length); const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top))); if (tops.size > 1) return m[0]; } return null; };
  for (const e of els) {
    const t = own(e); if (!(t.length || inlineOnly(e)) || !vis(e)) continue;
    const r0 = e.getBoundingClientRect(); // (all of it, also what's further down: it scrolls into view)
    if (!shown(e)) continue;
    const cs = getComputedStyle(e);
    if (cs.position === "absolute" && (cs.clip !== "auto" || r0.width <= 2 || r0.height <= 2)) continue; // (screen reader only)
    const text = (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 60);
    const add = (kind, extra) => { const key = kind + where(e) + text; if (seen.has(key)) return; seen.add(key); out.push({ kind, text, where: where(e), full: (e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 120), aria: e.getAttribute("aria-label") || (e.closest("[aria-label]") || {}).ariaLabel || "", title: e.getAttribute("title") || "", ...extra }); };
    // 1) the element itself hides what doesn't fit
    const hidesX = /hidden|clip/.test(cs.overflowX), hidesY = /hidden|clip/.test(cs.overflowY), clamp = cs.webkitLineClamp && cs.webkitLineClamp !== "none";
    if ((hidesX || cs.textOverflow === "ellipsis") && e.scrollWidth > e.clientWidth + 1) add(cs.textOverflow === "ellipsis" ? "ellipsis" : "clipped", { by: e.scrollWidth - e.clientWidth });
    else if ((hidesY || clamp) && e.scrollHeight > e.clientHeight + 2) add(clamp ? "clamped" : "clipped-y", { by: e.scrollHeight - e.clientHeight });
    // 1b) a word broken over two lines ("Problem / s")
    for (const n of t) { const wd = split(n); if (wd) { add("word-split", { word: wd }); break; } }
    if (!t.length) continue;
    // 2) the text runs past an ancestor that clips (not one that scrolls), or off the side of the screen
    const tr = tRect(t); if (!tr) continue;
    let scrollsX = false;
    for (let a = parentOf(e); a; a = parentOf(a)) {
      if (a.nodeType !== 1) continue;
      const ac = getComputedStyle(a);
      if (/auto|scroll/.test(ac.overflowX)) { scrollsX = true; }
      const ar = a.getBoundingClientRect();
      if (/hidden|clip/.test(ac.overflowX) && !scrollsX && (tr.right > ar.right + 1.5 || tr.left < ar.left - 1.5)) { add("past-parent", { by: Math.round(Math.max(tr.right - ar.right, ar.left - tr.left)), parent: sel(a) }); break; }
      if (/hidden|clip/.test(ac.overflowY) && !/auto|scroll/.test(ac.overflowX) && ar.height > 4 && (tr.bottom > ar.bottom + 2 || tr.top < ar.top - 2) && !(a === dlg)) {
        // (a parent that scrolls up and down between them: the text scrolls into view)
        let sY = false; for (let b2 = parentOf(e); b2 && b2 !== a; b2 = parentOf(b2)) if (b2.nodeType === 1 && /auto|scroll/.test(getComputedStyle(b2).overflowY)) sY = true;
        if (!sY && tr.top < ar.bottom && tr.bottom > ar.top) { add("past-parent-y", { by: Math.round(Math.max(tr.bottom - ar.bottom, ar.top - tr.top)), parent: sel(a) }); break; }
      }
      if (/auto|scroll/.test(ac.overflowY)) break; // (inside a scroller: what's past its edge scrolls in)
    }
    if (!scrollsX && (tr.right > W + 1.5 || tr.left < -1.5)) add("off-screen", { by: Math.round(Math.max(tr.right - W, -tr.left)) });
  }
  const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth; if (wide > 1) out.push({ kind: "page-wide", text: "the page scrolls sideways", where: "html", by: wide, full: "" });
  return out;
})()`;
// The widths each screen is measured at: every screen at 320 and at 412 with 200% text (the hardest two), and one of 360,
// 412 and 800 in turn, so every width is seen on a third of the screens and the sweep stays quick.
const CONFIGS = [{ w: 320, z: 1 }, { w: 412, z: 2 }];
const TURN = [{ w: 360, z: 1 }, { w: 412, z: 1 }, { w: 800, z: 1 }];
async function measureAt(h, { w, z }) {
  await h.page.setViewportSize({ width: w, height: 915 });
  await h.page.evaluate((z) => {
    const st = document.documentElement.style; st.setProperty("-webkit-text-size-adjust", z === 1 ? "" : `${z * 100}%`); st.setProperty("text-size-adjust", z === 1 ? "" : `${z * 100}%`);
    const c = document.querySelector("fish-room-card"); if (c && c._moneyFit) c._moneyFit();
    dispatchEvent(new Event("resize"));
  }, z);
  await wait(h, 80); await settle(h);
  return h.page.evaluate(MEASURE);
}
async function sweep(b, app, { part = 0, parts = 1, workers = 2, shots = null, configs = null, log = () => {} } = {}) {
  const all = screens(app), size = Math.ceil(all.length / parts), mine = all.slice(part * size, part * size + size);
  const found = [], missed = [], queue = [...mine];
  await Promise.all(Array.from({ length: Math.min(workers, queue.length) }, async () => {
    const h = await open(b, app);
    try {
      while (queue.length) {
        const s = queue.shift();
        // (the biggest text first, the app drawn at that size; then the same screen made smaller, which only ever gives
        // the fitted parts more room than they were fitted for)
        const list = (configs || [...CONFIGS, TURN[s.n % TURN.length]]).slice().sort((a, b) => b.z - a.z);
        await h.page.setViewportSize({ width: list[0].w, height: 915 });
        if (!(await go(h, app, s.steps, s.orig, list[0].z))) { missed.push(`#${s.n} ${s.title} (${s.steps.join(" → ")})`); continue; }
        await h.page.evaluate(new Function(DEEP_SRC));
        for (const c of list) {
          const res = await measureAt(h, c);
          for (const x of res) found.push({ app, screen: s.title, n: s.n, w: c.w, z: c.z, ...x });
          if (shots && res.length) await h.page.screenshot({ path: path.join(shots, `${app}-${String(s.n).padStart(3, "0")}-${c.w}${c.z > 1 ? "-big" : ""}.png`) });
        }
        await h.page.setViewportSize({ width: 412, height: 915 });
        log(`${app} #${s.n} ${s.title}`);
      }
    } finally { await h.close(); }
  }));
  return { found, screens: mine.length, missed };
}
// what is left on purpose: clamped free text that a tap opens in full (app, part of where, why)
const DELIBERATE = [];
const deliberate = (x) => DELIBERATE.find((d) => d.app === x.app && x.where.includes(d.where) && (!d.kind || d.kind === x.kind));
// the test: one app's screens (a part of them), none cut off; run(app, part, parts, test number)
async function run(app, part, parts, num) {
  const assert = require("assert"), { chromium } = require("playwright");
  const t0 = Date.now(), b = await chromium.launch();
  let r; try { r = await sweep(b, app, { part, parts, shots: process.env.CUTOFF_SHOTS || null }); } finally { await b.close(); }
  const bad = r.found.filter((x) => !deliberate(x)).map((x) => `${x.screen} at ${x.w}px${x.z > 1 ? ` with ${x.z * 100}% text` : ""}: ${x.kind} "${x.text}"${x.word ? ` (${x.word})` : ""} in ${x.where}`);
  assert.deepStrictEqual(r.missed, [], `${app}: every screen reached`);
  assert.deepStrictEqual(bad, [], `${app}: nothing cut off`);
  console.log(`ok test${num}: ${app} screens part ${part + 1} of ${parts} (${r.screens}) at 320, 360, 412, 800 px and 200% text: nothing cut off (${Math.round((Date.now() - t0) / 1000)} s)`);
}
module.exports = { run, sweep, open, go, screens, measureAt, MEASURE, RENAME, EXTRA, DELIBERATE, deliberate, CONFIGS, TURN };

// ---------- the dashboard versions (dist/app-look.js: layout "app" cards on a stand-in Home Assistant page) ----------
// The same worst-case data: Siphon's steps through the Fish Room card's scripts, Corkbark's and Leaflitter's stored lists
// (from the app, renamed as above) as Home Assistant's todo lists. Each page is opened at a size and text size and its five
// tabs, the first item's page and that page's tabs are measured in turn.
const DASH_ROUTES = ["tab:0", "tab:1", "tab:2", "tab:3", "tab:4", "item", "itab:1", "itab:2", "itab:3", "itab:4"];
async function dashLists(b, app) {
  const h = await open(b, app);
  try {
    return await h.page.evaluate(() => { const o = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const m = /^__sweepfs\/\w+\/(\w+)\.json$/.exec(k); if (m) o[m[1]] = JSON.parse(localStorage.getItem(k) || "[]"); } return o; });
  } finally { await h.close(); }
}
const unsample = (it) => { try { const d = JSON.parse(it.description || "{}"); if (d && typeof d === "object") { delete d.sample; return { ...it, description: JSON.stringify(d) }; } } catch (e) { /* not JSON */ } return it; };
async function dashSites(b) {
  const os = require("os"), ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cutoff-dash-")), sites = {};
  const dist = (dir) => { fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(path.join(ROOT, "dist"))) if (/^ha-animal-room-cards(\.\w+)?\.js$/.test(f)) fs.copyFileSync(path.join(ROOT, "dist", f), path.join(dir, f)); };
  const head = (title) => `<!DOCTYPE html><html lang="en" style="--header-height:56px"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;background:#111;color:#e1e1e1;font-family:Roboto,system-ui,sans-serif}.hd{position:fixed;top:0;left:0;right:0;height:56px;z-index:4;display:flex;align-items:center;gap:20px;padding:0 16px;background:#101e24;font-size:20px}#view{padding-top:56px}</style>`;
  // Fish Room: docs/design/applook/fish/dash-page.js (its own server) with the worst-case steps
  const D = require("../docs/design/applook/fish/dash-page.js");
  const srv = await D.serve(siphonSteps());
  sites.siphon = { url: `http://127.0.0.1:${srv.address().port}/`, ready: () => window.__ready, close: () => srv.close(), clock: true };
  // Reptile Room: test/applook-rep-rig.js's bundle and stand-in Home Assistant, over Corkbark's lists
  const RR = require("./applook-rep-rig"), rep = path.join(tmp, "rep"), cl = await dashLists(b, "corkbark");
  dist(path.join(rep, "dist")); fs.writeFileSync(path.join(rep, "dist/app-look.js"), RR.bundle());
  let n = 9000; const uid = () => `01JC${(n++).toString(36).toUpperCase()}`;
  const repData = {}; for (const [l, eid] of Object.entries({ animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" })) repData[eid] = (cl[l] || []).map((it) => ({ ...unsample(it), uid: uid() }));
  fs.writeFileSync(path.join(rep, "index.html"), `${head()}<script src="dist/ha-animal-room-cards.js"></script><script src="dist/app-look.js"></script></head><body><div class="hd">☰ <span>Reptile Room</span></div><div id="view"></div><script>
const fakeHass = ${RR.fakeHass.toString()}; const H = fakeHass(${JSON.stringify(repData)}); const card = document.createElement("reptile-room-card");
card.setConfig({ type: "custom:reptile-room-card", layout: "app", app_base: ${JSON.stringify("file://" + path.join(ROOT, "apps/reptile/www") + "/")} }); document.getElementById("view").appendChild(card); card.hass = H.hass; window.__ready = true;</script></body></html>`);
  sites.corkbark = { url: "file://" + path.join(rep, "index.html"), ready: () => window.__ready && document.querySelector("reptile-room-card"), close: () => {} };
  // Isopod Grove: docs/design/applook/iso/capture.js's page, over Leaflitter's lists
  const iso = path.join(tmp, "iso"), ll = await dashLists(b, "leaflitter");
  dist(iso); fs.mkdirSync(path.join(iso, "applook"), { recursive: true });
  fs.writeFileSync(path.join(iso, "app-look.js"), JSON.parse(read("build/applook-iso.json")).map((f) => `// ${f}\n${read(f)}`).join("\n;\n"));
  for (const f of ["cormorant-garamond-600.woff2", "cormorant-garamond-700.woff2", "icon-leaflitter.png"]) fs.copyFileSync(path.join(ROOT, "apps/isopod/src", f), path.join(iso, "applook", f));
  fs.copyFileSync(path.join(ROOT, "apps/isopod/src/isohass.js"), path.join(iso, "fake-isohass.js")); fs.copyFileSync(path.join(ROOT, "apps/isopod/src/isoscripts.js"), path.join(iso, "fake-isoscripts.js"));
  const isoLists = { tanks: (ll.tanks || []).map(unsample), log: (ll.log || []).map(unsample), supplies: ll.supplies || [], deleted: [] };
  fs.writeFileSync(path.join(iso, "index.html"), `${head()}</head><body><div class="hd">☰ <span>Isopod Grove</span></div><div id="view"></div>
<script src="ha-animal-room-cards.js"></script><script src="app-look.js"></script><script src="fake-isoscripts.js"></script><script src="fake-isohass.js"></script><script>
const lists = ${JSON.stringify(isoLists)}; let n = 0;
const store = { lists, async applyOps(ops) { const next = {}; const get = (k) => next[k] || (next[k] = store.lists[k].slice());
  for (const op of ops) { const a = get(op.list); if (op.op === "add") a.push({ uid: "ha" + (++n), summary: op.summary, status: op.status === "completed" ? "completed" : "needs_action", description: op.description == null ? "" : String(op.description) });
    else { const i = a.findIndex((x) => x.uid === op.uid); if (i < 0) throw new Error("not found"); if (op.op === "remove") a.splice(i, 1); else { const it = { ...a[i] }; if (op.rename != null) it.summary = op.rename; if (op.description != null) it.description = op.description; if (op.status) it.status = op.status; a[i] = it; } } }
  Object.assign(store.lists, next); return []; } };
const lh = IsoHass.createLocalHass(store, IsoScripts); const hass = { ...lh.hass }; delete hass.local;
const card = document.createElement("isopod-room-card"); card.setConfig({ type: "custom:isopod-room-card", layout: "app", host: "dashboard", title: "Isopod Grove" });
document.getElementById("view").appendChild(card); card.hass = hass; window.__ready = true;</script></body></html>`);
  sites.leaflitter = { url: "file://" + path.join(iso, "index.html"), ready: () => window.__ready && document.querySelector("isopod-room-card"), close: () => {} };
  sites.close = () => { srv.close(); fs.rmSync(tmp, { recursive: true, force: true }); };
  return sites;
}
async function sweepDash(b, { configs = [{ w: 412, z: 2 }, { w: 320, z: 1 }, { w: 800, z: 1 }], shots = null } = {}) {
  const sites = await dashSites(b), found = [], missed = [];
  try {
    for (const app of ["siphon", "corkbark", "leaflitter"]) {
      const site = sites[app];
      for (const c of configs) {
        const ctx = await b.newContext({ viewport: { width: c.w, height: 915 }, deviceScaleFactor: 1, colorScheme: "dark", locale: "en-US", timezoneId: S.TZ, ...(c.w < 600 ? { isMobile: true, hasTouch: true } : {}) });
        if (c.z > 1) await ctx.addInitScript(`(() => { const s = () => { document.documentElement.style.cssText += ";-webkit-text-size-adjust:${c.z * 100}%;text-size-adjust:${c.z * 100}%"; }; if (document.documentElement) s(); else new MutationObserver((m, o) => { if (document.documentElement) { o.disconnect(); s(); } }).observe(document, { childList: true }); })();`);
        const page = await ctx.newPage(), h = { page };
        try {
          await page.clock.install({ time: new Date(app === "siphon" ? S.NOW : "2026-12-24T10:00:00") });
          await page.goto(site.url); await page.waitForFunction(site.ready, null, { timeout: 15000 }); await page.waitForTimeout(900);
          // (the Reptile Room card draws Corkbark in a frame of its own: measured in there, the text size set there too)
          let tgt = page;
          if (app === "corkbark") {
            tgt = page.frames().find((f) => f !== page.mainFrame()); if (!tgt) { missed.push(`${app} dashboard: no frame`); continue; }
            if (c.z > 1) await tgt.evaluate((z) => { document.documentElement.style.cssText += `;-webkit-text-size-adjust:${z * 100}%;text-size-adjust:${z * 100}%`; dispatchEvent(new Event("resize")); if (window.APPKIT) window.APPKIT.kitify(document.body); }, c.z);
            h.page = tgt;
          }
          await tgt.evaluate(new Function(DEEP_SRC)); await settle(h);
          for (const r of DASH_ROUTES) {
            const [kind, i] = r.split(":");
            const ok = await tgt.evaluate(([kind, i, open, dtab]) => {
              const pick = (s, n = 0) => { const e = window.__deep(s).filter(window.__vis)[n]; if (!e) return false; e.click(); return true; };
              if (kind === "tab") return pick(".k-nav .k-tab", +i);
              if (kind === "item") { pick(".k-nav .k-tab", 0); return new Promise((res) => setTimeout(() => res(pick(open)), 400)); }
              return pick(dtab, +i);
            }, [kind, i, OPEN[app], DTAB[app]]);
            if (!ok) { if (kind !== "itab") missed.push(`${app} dashboard ${r} at ${c.w}`); continue; }
            await page.waitForTimeout(250); await settle(h);
            const res = await tgt.evaluate(MEASURE);
            for (const x of res) found.push({ app: app + " dashboard", screen: r, w: c.w, z: c.z, ...x });
            if (shots && res.length) await page.screenshot({ path: path.join(shots, `dash-${app}-${r.replace(":", "")}-${c.w}${c.z > 1 ? "-big" : ""}.png`) });
          }
        } finally { await ctx.close(); }
      }
    }
  } finally { sites.close(); }
  return { found, missed };
}
module.exports.sweepDash = sweepDash;
module.exports.runDash = async function runDash(num) {
  const assert = require("assert"), { chromium } = require("playwright");
  const t0 = Date.now(), b = await chromium.launch();
  let r; try { r = await sweepDash(b, { shots: process.env.CUTOFF_SHOTS || null }); } finally { await b.close(); }
  const bad = r.found.filter((x) => !deliberate(x)).map((x) => `${x.app} ${x.screen} at ${x.w}px${x.z > 1 ? ` with ${x.z * 100}% text` : ""}: ${x.kind} "${x.text}"${x.word ? ` (${x.word})` : ""} in ${x.where}`);
  assert.deepStrictEqual(r.missed, [], "every dashboard tab reached");
  assert.deepStrictEqual(bad, [], "nothing cut off on the dashboards");
  console.log(`ok test${num}: the three dashboard cards (layout: app), five tabs and an item's page, at 320 and 800 px and 412 px with 200% text: nothing cut off (${Math.round((Date.now() - t0) / 1000)} s)`);
};
