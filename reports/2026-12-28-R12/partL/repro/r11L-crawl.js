// R11 part L: walk every screen of Leaflitter in jsdom and tap everything, two levels deep.
// With KIT=1 the app boots with every script index.html loads (the shared app kit, apps/shared/appkit.js, included: the new
// look); without it, test/iso-boot.js as D9-R10 ran (on 594b96e that is the R10 app, which had no kit).
// Data: the app's own sample colonies (More/first run "Try With Sample Colonies"), plus one of the keeper's own colonies with
// an open online order, a sale, a purchase and a supply, so Money, orders and the Sales Log have something.
// For every tab (Colonies, Today, Log, Money, More) and every button, link-like row and select on it: a fresh tab, the tap,
// then what happened (a popup or sheet and its title, a toast, a page error, text with NaN / undefined / [object Object],
// a button with no accessible name). Every button of a popup or sheet that opened is tapped the same way (level 2).
// Run: REPO=<checkout> [KIT=1] [LABEL=x] node r11L-crawl.js   → out/r11L-crawl-<label>.txt and .json
const path = require("path"), fs = require("fs");
const { app, tick, REPO } = require("./lib.js");
const LABEL = process.env.LABEL || (process.env.KIT ? "kit" : "plain");
const BAD = /\bNaN\b|\bundefined\b|\bInfinity\b|\[object Object\]|\bnull\b/;
const lines = []; const say = (s) => { lines.push(s); if (process.env.VERBOSE) console.log(s); };
const J = JSON.stringify;
const sk = (date) => Date.parse(`${date}T19:00:00Z`);
const OWN = {
  tanks: [{ summary: "Dairy Cow", d: { id: "own1", added: "2026-11-01", count: 40, last_care: "2026-12-20" } }],
  log: [
    { summary: "Dec 21 · Dairy Cow · Bought 10 · $30 · Starter Culture", d: { type: "event", id: "own-o1", date: "2026-12-21", sortKey: sk("2026-12-21"), species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what: "Starter Culture", cat: "Isopods", order: "open" } },
    { summary: "Dec 22 · Dairy Cow · Sold 5 · $25", d: { type: "event", id: "own-s1", date: "2026-12-22", sortKey: sk("2026-12-22"), species: "Dairy Cow", event: "Sold", qty: 5, price: 25, buyer: "Lee", cat: "Isopods" } },
    { summary: "Dec 23 · General · Bought · $12 · Leaf Litter", d: { type: "event", id: "own-b1", date: "2026-12-23", sortKey: sk("2026-12-23"), species: "", event: "Bought", price: 12, what: "Leaf Litter", cat: "Supplies" } },
  ],
  supplies: [{ summary: "Oak Leaves", d: { id: "own-sup1", qty: 2, unit: "bags", low: 3 } }],
};

const deepText = (a) => a.sr().textContent + " " + (a.w.document.getElementById("appsheet").classList.contains("hidden") ? "" : a.w.document.getElementById("appsheet").textContent);
// what is open: the card's popups (.overlay) and the app's own sheet
function openState(a) {
  const doc = a.w.document, sh = doc.getElementById("appsheet"), out = [];
  for (const ov of a.$$(".overlay")) { const t = ov.querySelector(".mtitle, [role=heading], h2, .k-sheet-title"); out.push(`popup:${(t ? t.textContent : "").replace(/\s+/g, " ").trim().slice(0, 50)}`); }
  if (sh && !sh.classList.contains("hidden")) out.push(`sheet:${doc.getElementById("sheett").textContent.trim().slice(0, 50)}`);
  if (doc.documentElement.classList.contains("sitter-open")) out.push("sitter");
  return out;
}
// a tappable element's key, the same across a re-render (id, then data-* attributes, then its words)
function keyOf(el) {
  if (el.id) return `#${el.id}`;
  const d = [...el.attributes].filter((x) => x.name.startsWith("data-") && !/^data-(said|label|fit)$/.test(x.name)).map((x) => `[${x.name}="${x.value.replace(/["\\]/g, "\\$&")}"]`).join("");
  if (d) return `${el.tagName.toLowerCase()}${d}`;
  return `text:${el.tagName.toLowerCase()}:${(el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40)}`;
}
function findKey(a, root, key) {
  const all = tappables(a, root);
  return all.find((el) => keyOf(el) === key) || null;
}
function tappables(a, root) {
  const roots = root ? [root] : [a.sr(), a.w.document.getElementById("appsheet")];
  const out = [];
  for (const r of roots) for (const el of r.querySelectorAll("button, [role=button], select, a[href]")) {
    if (el.closest("[inert]") && !root) continue;
    if (el.disabled || el.closest(".hidden") || el.hidden || el.closest("[hidden]")) continue;
    out.push(el);
  }
  return out;
}
const name = (el) => (el.getAttribute("aria-label") || el.textContent || el.getAttribute("title") || "").replace(/\s+/g, " ").trim();
const SKIPWORDS = /^(Send Feedback|Privacy)$/; // (open the mail app / a web page: no screen in the app)

async function freshTab(a, t) { await a.closeAll(); const sx = a.w.document.getElementById("sheetx"); if (sx && !a.w.document.getElementById("appsheet").classList.contains("hidden")) { sx.click(); await tick(40); } if (a.w.document.documentElement.classList.contains("sitter-open")) { const b = a.w.document.querySelector("#sitterclose, .sitter-close, [data-sitter=close]"); if (b) { b.click(); await tick(60); } } await a.tab(t); await tick(40); }

async function tapRecord(a, el, errs) {
  const e0 = errs.length, before = openState(a).join("|"), txt0 = a.sr().textContent;
  const t0 = a.toast();
  try {
    if (el.tagName === "SELECT") { const o = [...el.options].find((x) => !x.selected && !x.disabled); if (o) { el.value = o.value; el.dispatchEvent(new a.w.Event("change", { bubbles: true })); } }
    else el.click();
  } catch (e) { errs.push(`tap threw: ${e.message}`); }
  await tick(140);
  const after = openState(a), toast = a.toast();
  const txt = deepText(a), m = txt.match(BAD);
  return { opened: after.join("|") !== before ? after : null, changed: a.sr().textContent !== txt0, toast: toast && toast !== t0 ? toast : (toast && /⚠️|✅|Saved|Deleted|Logged/.test(toast) ? toast : ""), err: errs.slice(e0), bad: m ? txt.slice(Math.max(0, txt.indexOf(m[0]) - 60), txt.indexOf(m[0]) + 30).replace(/\s+/g, " ") : "" };
}

async function boot() {
  const a = await app({ freeColonies: 3 });
  const errs = [];
  a.w.addEventListener("error", (e) => errs.push(`error: ${(e.error && e.error.message) || e.message}`));
  a.w.addEventListener("unhandledrejection", (e) => errs.push(`rejection: ${(e.reason && e.reason.message) || e.reason}`));
  const ce = a.w.console.error; a.w.console.error = (...x) => { errs.push(`console.error: ${x.map(String).join(" ").slice(0, 200)}`); };
  // the app's own sample colonies, then the keeper's own colony
  const s = a.$$("[data-app=samples]")[0] || a.w.document.querySelector("[data-app=samples]");
  if (s) { s.click(); await tick(500); }
  const st = a.A.store;
  const item = (k, x, i) => ({ uid: `own-${k}-${i}`, summary: x.summary, status: "needs_action", description: J(x.d) });
  for (const k of ["tanks", "log", "supplies"]) st.lists[k] = (st.lists[k] || []).concat(OWN[k].map((x, i) => item(k, x, i)));
  try { await st.save && st.save(); } catch (e) { /* in memory */ }
  a.A.local.notify(); await tick(200);
  return { a, errs };
}

(async () => {
  const t0 = Date.now();
  const res = { label: LABEL, repo: REPO, kit: !!process.env.KIT, tabs: {} };
  const noName = new Set(), badSeen = new Set(), errSeen = new Set();
  let taps = 0;
  for (const t of (process.env.TABS || "colonies,today,log,money,more").split(",")) {
    const { a, errs } = await boot();
    await freshTab(a, t);
    const keys = [...new Set(tappables(a).map(keyOf))];
    for (const el of tappables(a)) if (!name(el)) noName.add(`${t}: ${keyOf(el)} ${el.outerHTML.slice(0, 120)}`);
    const tabRes = res.tabs[t] = { keys: keys.length, taps: [] };
    say(`\n== ${t}: ${keys.length} tappable`);
    for (const k of keys) {
      if (/^#(close|sheetx)$/.test(k)) continue;
      const B = await boot(); const b = B.a;
      await freshTab(b, t);
      const el = findKey(b, null, k);
      if (!el) { tabRes.taps.push({ k, gone: true }); continue; }
      const nm = name(el); if (SKIPWORDS.test(nm)) continue;
      const r = await tapRecord(b, el, B.errs); taps++;
      const row = { k, nm: nm.slice(0, 50), ...r, inner: [] };
      if (r.err.length) r.err.forEach((x) => errSeen.add(`${t} › ${nm.slice(0, 40)}: ${x}`));
      if (r.bad) badSeen.add(`${t} › ${nm.slice(0, 40)}: ${r.bad}`);
      // level 2: every button of what opened
      if (r.opened && r.opened.length) {
        const top = () => { const sh = b.w.document.getElementById("appsheet"); if (!sh.classList.contains("hidden")) return sh; const ovs = b.$$(".overlay"); return ovs[ovs.length - 1] || null; };
        const root = top();
        const ik = root ? [...new Set(tappables(b, root).map(keyOf))] : [];
        if (root) for (const x of tappables(b, root)) if (!name(x)) noName.add(`${t} › ${nm.slice(0, 30)}: ${keyOf(x)} ${x.outerHTML.slice(0, 120)}`);
        for (const k2 of ik.slice(0, 40)) {
          if (/^#(close|sheetx|rgo)$/.test(k2)) continue;
          await freshTab(b, t); const e1 = findKey(b, null, k); if (!e1) { row.inner.push({ k: k2, gone: "parent" }); continue; }
          await tapRecord(b, e1, B.errs);
          const r2root = top(); const e2 = r2root ? findKey(b, r2root, k2) : null;
          if (!e2) { row.inner.push({ k: k2, gone: true }); continue; }
          const nm2 = name(e2); if (SKIPWORDS.test(nm2)) continue;
          const r2 = await tapRecord(b, e2, B.errs); taps++;
          row.inner.push({ k: k2, nm: nm2.slice(0, 50), ...r2 });
          if (r2.err.length) r2.err.forEach((x) => errSeen.add(`${t} › ${nm.slice(0, 30)} › ${nm2.slice(0, 30)}: ${x}`));
          if (r2.bad) badSeen.add(`${t} › ${nm.slice(0, 30)} › ${nm2.slice(0, 30)}: ${r2.bad}`);
        }
      }
      tabRes.taps.push(row);
      say(`  ${nm.slice(0, 40).padEnd(40)} ${k.slice(0, 50).padEnd(50)} → ${r.opened ? r.opened.join("|") : r.toast ? `toast "${r.toast.slice(0, 70)}"` : r.changed ? "(page changed)" : "(nothing seen)"}${r.err.length ? ` · ERR ${r.err.join("; ").slice(0, 120)}` : ""}${row.inner.length ? ` · ${row.inner.length} inner` : ""}`);
      try { B.a.dom.window.close(); } catch (e) { /* */ }
    }
    try { a.dom.window.close(); } catch (e) { /* */ }
  }
  res.noName = [...noName]; res.bad = [...badSeen]; res.errors = [...errSeen]; res.taps = taps; res.secs = Math.round((Date.now() - t0) / 1000);
  say(`\n== ${taps} taps in ${res.secs}s`);
  say(`\n== Page errors (${errSeen.size})`); [...errSeen].forEach((x) => say(`  ${x}`));
  say(`\n== NaN / undefined / null / [object Object] on screen (${badSeen.size})`); [...badSeen].forEach((x) => say(`  ${x}`));
  say(`\n== Buttons with no accessible name (${noName.size})`); [...noName].forEach((x) => say(`  ${x}`));
  const OUTD = path.join(__dirname, "..", process.env.OUTDIR || "out"); fs.mkdirSync(OUTD, { recursive: true });
  fs.writeFileSync(path.join(OUTD, `r11L-crawl-${LABEL}.txt`), lines.join("\n") + "\n");
  fs.writeFileSync(path.join(OUTD, `r11L-crawl-${LABEL}.json`), JSON.stringify(res));
  console.log(`done ${taps} taps ${res.secs}s errors ${errSeen.size} bad ${badSeen.size} noname ${noName.size}`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
