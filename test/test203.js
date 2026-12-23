// Reptile R4 layout: the Reptiles page and its popups at 320 / 360 / 412 px and at 200% text, measured in Chromium.
// Nothing sticks out sideways, no button or label is clipped, tap targets are at least 44 px tall (inputs 36 px),
// long names wrap. Runs the card from cards/shared.js + cards/reptile-room-card.js on a fake hass (no network).
const assert = require("assert");
const fs = require("fs"), path = require("path");
let chromium; try { ({ chromium } = require("playwright")); } catch (e) { chromium = null; }
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const J = JSON.stringify;
const rec = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J(d) });
const LONG = "Bartholomew The Extremely Long Named Ball Python";
const DATA = {
  "todo.reptiles": [
    rec("a1", LONG, { id: "bp", species: "Ball Python (Python regius) Pastel Enchi Yellowbelly Het Clown", feedDays: 14, freezerItem: "weanedrat", prey: "Weaned rat (30-37 g), F/T", preyPct: [10, 15], enclosure: "PVC 4x2x2 quarantine rack", notes: "A long note ".repeat(30) }),
    rec("a2", "Kyle", { id: "cham", species: "Veiled Chameleon", noFeedTracking: true }),
    rec("a3", "Gus", { id: "gus", species: "Leopard Gecko", feedDays: 7, care: { mist: 2, water: 7 }, careSet: { mist: "2026-12-01", water: "2026-12-01" }, gear: [{ name: "Arcadia T5 HO 12% UVB Kit With Reflector", kind: "uvb", every: 182, last: "2026-06-01" }], qSince: "2026-12-10", qDays: 60 }),
  ],
  "todo.reptile_log": [
    rec("l1", "2026-12-05 · X · Fed", { id: "e1", animalId: "bp", type: "feed", date: "2026-12-05", sortKey: 1, freezerItem: "weanedrat", prey: "Weaned rat", preyG: 33 }),
    rec("l2", "2026-11-05 · X · Weighed · 380 g", { id: "e2", animalId: "bp", type: "weight", date: "2026-11-05", sortKey: 0, grams: 380 }),
    rec("l3", "2026-12-05 · X · Weighed · 400 g", { id: "e3", animalId: "bp", type: "weight", date: "2026-12-05", sortKey: 2, grams: 400 }),
    rec("l4", "2026-12-01 · Freezer · Bought 20 · Weaned rat · $40", { id: "e4", type: "freezer", item: "weanedrat", kind: "buy", qty: 20, price: 40, date: "2026-12-01", sortKey: 0 }),
    rec("l5", "2026-12-10 · General · Sale · Spare hides · 3 · $1234.56 · → Somebody With A Long Name", { id: "e5", type: "sale", what: "Spare hides", count: 3, price: 1234.56, buyer: "Somebody With A Long Name", cat: "Supplies", date: "2026-12-10", sortKey: 3 }),
    rec("l7", "2026-12-20 · Gus · Medication · Baytril", { id: "e7", animalId: "gus", type: "med", what: "Baytril Long Medicine Name Here", days: 7, dosed: true, date: "2026-12-20", sortKey: 5 }),
    rec("l8", "2026-12-15 · Freezer · Bought 50", { id: "e8", type: "freezer", item: "weanedrat", kind: "buy", qty: 50, price: 120, order: "open", date: "2026-12-15", sortKey: 6 }),
    rec("l6", "2026-12-11 · General · Expense · UVB · $99", { id: "e6", type: "expense", what: "Arcadia 12% UVB T5 Bulb Kit", price: 99, cat: "Heat / Light", date: "2026-12-11", sortKey: 4 }),
  ],
  "todo.reptile_freezer": [rec("f1", "Weaned rat", { id: "weanedrat", name: "Weaned rat", low: 2, source: "order", vendor: "RodentPro Wholesale Feeders", nextItem: "smallrat" }), rec("f2", "Small rat", { id: "smallrat", name: "Small rat", source: "shop" })],
  "todo.reptile_briefing": [],
  "todo.reptile_supplies": [rec("p1", "Calcium With D3 Repashy Superfood Powder", { id: "s1", qty: 0, low: 1, unit: "Tubs" }), rec("p2", "Coco Fiber", { id: "s2", qty: 4, expires: "2026-12-30" })],
};
(async () => {
  if (!chromium) { console.log("test203 skipped: no Playwright"); process.exit(0); }
  let browser;
  try { browser = await chromium.launch(); } catch (e) { if (process.env.CI) throw e; console.log("test203 skipped: no Chromium"); process.exit(0); }
  const problems = [];
  for (const [width, scale] of [[320, 1], [360, 1], [412, 1], [360, 2], [412, 2]]) {
    const page = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: 1 });
    const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    await page.addInitScript(() => { const T = Date.parse("2026-12-21T19:00:00Z"); Date.now = () => T; });
    await page.setContent(`<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width"><style>body{margin:0;background:#111;font-family:sans-serif;font-size:${16 * scale}px} reptile-room-card{display:block;font-size:${16 * scale}px}</style></head><body></body></html>`);
    await page.addScriptTag({ content: read("cards/shared.js") });
    await page.addScriptTag({ content: read("cards/reptile-room-card.js") });
    await page.evaluate((DATA) => {
      const hass = { states: {}, services: { script: {} }, connection: { subscribeMessage: (cb, m) => { setTimeout(() => cb({ items: DATA[m.entity_id] || [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true, summary: "x" } }) }, callService: async () => {} };
      const c = document.createElement("reptile-room-card"); c.setConfig({}); document.body.appendChild(c); c.hass = hass; window._c = c;
    }, DATA);
    await page.waitForTimeout(150);
    const measure = (label) => page.evaluate((label) => {
      const out = [], W = window.innerWidth, root = window._c.shadowRoot;
      for (const e of root.querySelectorAll("*")) {
        if (!(e instanceof HTMLElement) || !e.offsetParent && getComputedStyle(e).position !== "fixed") continue;
        const r = e.getBoundingClientRect(); if (!r.width || !r.height) continue;
        const name = `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className).slice(0, 20)} "${(e.textContent || e.placeholder || "").trim().slice(0, 30)}"`;
        let scroller = false; for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") { scroller = true; break; } }
        if ((r.right > W + 1 || r.left < -1) && !scroller) out.push(`${label}: off-screen ${name} ${Math.round(r.left)}..${Math.round(r.right)}`);
        const cs = getComputedStyle(e);
        if ((e.tagName === "BUTTON" || e.tagName === "LABEL") && e.scrollWidth > e.clientWidth + 1 && cs.overflow !== "visible") out.push(`${label}: clipped ${name}`);
        if (e.tagName === "BUTTON" && r.height < 44 && !e.closest("svg")) out.push(`${label}: tap target ${name} ${Math.round(r.width)}x${Math.round(r.height)}`);
        if ((e.tagName === "SELECT" || (e.tagName === "INPUT" && !/checkbox|radio/.test(e.type))) && r.height < 36) out.push(`${label}: small input ${name} ${Math.round(r.height)}`);
      }
      if (document.scrollingElement.scrollWidth > W + 1) out.push(`${label}: page scrolls sideways`);
      // a row's label and value never overprint each other
      root.querySelectorAll(".kv").forEach((kv) => { const sp = [...kv.children].filter((c) => c.tagName === "SPAN"); if (sp.length < 2 || !kv.offsetParent) return; const a = sp[0].getBoundingClientRect(), b = sp[sp.length - 1].getBoundingClientRect();
        if (a.width && b.width && a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1) out.push(`${label}: overlap in row "${(kv.textContent || "").trim().slice(0, 40)}"`); });
      // (a popup scrolls inside itself: anything wider than it shows as sideways scrolling there)
      root.querySelectorAll(".modal").forEach((m) => { if (m.scrollWidth > m.clientWidth + 1) out.push(`${label}: popup scrolls sideways (${m.scrollWidth} > ${m.clientWidth})`); });
      return out;
    }, label);
    const tag = `${width}px@${scale}x`;
    const S = (k, v) => page.evaluate(([k, v]) => { Object.assign(window._c._state, k); window._c._render(); }, [k, v]);
    problems.push(...await measure(`${tag} main`));
    await S({ open: "a1" }); problems.push(...await measure(`${tag} animal`));
    await S({ open: "a1", ev: "feed" }); problems.push(...await measure(`${tag} log feed`));
    await S({ open: "a1", editing: "a1" }); problems.push(...await measure(`${tag} edit animal`));
    await S({ open: null, editing: null, modal: "freezer" }); problems.push(...await measure(`${tag} freezer`));
    await S({ modal: "buy" }); problems.push(...await measure(`${tag} purchase`));
    await S({ modal: "sale" }); problems.push(...await measure(`${tag} sale`));
    await S({ modal: "money" }); problems.push(...await measure(`${tag} money`));
    await S({ modal: "addanimal" }); problems.push(...await measure(`${tag} add animal`));
    await S({ modal: null, open: "a3" }); problems.push(...await measure(`${tag} animal with care`));
    await S({ open: null, modal: "supplies" }); problems.push(...await measure(`${tag} supplies`));
    await S({ modal: "supplies", supEdit: "p1" }); problems.push(...await measure(`${tag} supply edit`));
    await S({ modal: "export", supEdit: null }); problems.push(...await measure(`${tag} export`));
    await S({ modal: "search", sq: "gus" }); problems.push(...await measure(`${tag} search`));
    await S({ modal: "freezer" }); problems.push(...await measure(`${tag} freezer with order`));
    await S({ modal: null }); problems.push(...await measure(`${tag} main with care`));
    if (errs.length) problems.push(`${tag}: page errors ${errs.join("; ")}`);
    await page.close();
  }
  await browser.close();
  const uniq = [...new Set(problems)];
  if (uniq.length) { console.log(uniq.slice(0, +(process.env.N || 80)).join("\n")); console.log(`${uniq.length} problems`); }
  assert.strictEqual(uniq.length, 0, "reptile layout problems");
  console.log("test203 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
