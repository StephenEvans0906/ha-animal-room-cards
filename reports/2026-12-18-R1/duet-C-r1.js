// Duet C (Money): every number the Money tile and popup show, checked against an independent sum in whole cents.
// Run from the repo root:  node reports/2026-12-18-C/duet-C.js   (needs jsdom; runs itself again under TZ=Asia/Tokyo)
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const { JSDOM } = require("jsdom");
const ROOT = process.cwd();
const { Store, memoryBackend } = require(path.join(ROOT, "app/www/store.js"));
const LocalHass = require(path.join(ROOT, "app/www/localhass.js"));
const FishLogic = require(path.join(ROOT, "app/www/fishlogic.js"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const results = []; let fails = 0;
const ok = (name, cond, detail = "") => { results.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${detail}`}`); if (!cond) fails++; };

// A local wall-clock time in this process's TZ, as ms
const localMs = (y, mo, d, h, mi) => new Date(y, mo - 1, d, h, mi).getTime();

async function boot(lists, { pro = true, at = null, dash = false, config = {} } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  if (!dash) w.ARC_DEVICE_DATES = true;
  const RD = w.Date; let shift = at == null ? 0 : at - RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  if (!dash) w.SiphonPro = { active: pro };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  // the scripts run on the page's (shifted) clock, as they do in the app, where both share one clock
  const logic = { ...FishLogic, runScript: (store, svc, data, o) => FishLogic.runScript(store, svc, data, { ...(o || {}), now: w.Date.now() }) };
  const local = LocalHass.createLocalHass(st, logic);
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(dash ? {} : { pro_gate: true, free_tanks: 5 }), ...config });
  w.localStorage.setItem("fishroom/pref.moneyTile", "show");
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  const h = { w, st, card, R, local, $: (id) => R.getElementById(id),
    setShift: (ms) => { shift = ms - RD.now(); },
    set: (id, v, ev = "change") => { const el = R.getElementById(id); if (!el) throw new Error(`#${id} missing`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    rerender: async () => { card.hass = { ...local.hass }; card._render && card._render(); await tick(); } };
  return h;
}

// ---- reading the screen ----
const cents = (s) => { const t = String(s).trim(); const neg = /^[−-]/.test(t); const m = t.match(/\$([\d,]+(?:\.\d+)?)/); if (!m) return null; const v = Math.round(parseFloat(m[1].replace(/,/g, "")) * 100); return neg ? -v : v; };
function tile(h) {
  const b = h.$("moneyopen"); const out = {};
  b.querySelectorAll(":scope > div").forEach((d) => { const l = d.querySelector(".muted"), big = d.querySelector(".big"); if (l && big) out[l.textContent.trim()] = { c: cents(big.textContent), text: big.textContent.trim(), cls: big.className }; });
  const last = [...b.querySelectorAll(":scope > div")].pop();
  out._lines = last.innerHTML.split("<br>").map((x) => x.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").trim()).filter(Boolean);
  out._cat = {};
  out._lines.forEach((ln) => { const m = ln.match(/^(Sold|Spent): (.*)$/); if (m) { out._cat[m[1]] = {}; m[2].split(" · ").forEach((p) => { const k = p.match(/^(.*) (\$[\d,.]+)$/); if (k) out._cat[m[1]][k[1]] = cents(k[2]); }); } });
  return out;
}
function modal(h) {
  const m = h.R.querySelector(".modal"); const out = { kv: {}, sections: {}, months: {}, amt: [], text: m.textContent };
  let sect = "top";
  m.querySelectorAll(".sect, .sect2, .kv, details.earlier > summary, .amtc, .logline").forEach((el) => {
    if (el.matches(".sect, .sect2")) { sect = el.textContent.trim(); out.sections[sect] = []; const mm = sect.match(/^([A-Z][a-z]+ \d{4}) · (\$[\d,.]+)$/); if (mm) out.months[mm[1]] = cents(mm[2]); return; }
    if (el.matches("summary")) { out.sections[el.textContent.trim()] = []; return; }
    if (el.matches(".kv")) { const [a, b] = el.querySelectorAll(":scope > span"); const k = a.textContent.trim(), v = b ? b.textContent.trim() : ""; if (sect === "top") out.kv[k] = { text: v, cls: (b.querySelector("b") || {}).className || "" }; else (out.sections[sect] = out.sections[sect] || []).push([k, v]); return; }
    if (el.matches(".amtc")) { out.amt.push({ sect, cls: el.className, c: cents(el.textContent) }); }
  });
  return out;
}

// ---- the independent oracle (whole cents, written from the spec, not from the card) ----
function oracle(tanks, logs, today) {
  const byId = Object.fromEntries(tanks.map((t) => [t.id, t]));
  const yr = today.slice(0, 4);
  const sales = logs.filter((l) => l.type === "sale" && l.price != null);
  const spends = logs.filter((l) => (l.type === "expense" || l.type === "added") && l.price != null && l.price !== "");
  const c = (l) => Math.round((+l.price || 0) * 100);
  const cat = (l) => l.cat || (l.type === "added" ? ({ Shrimp: "Shrimp", Fish: "Fish" }[(byId[l.tankId] || {}).group] || "Livestock") : "Other");
  const ent = (l, sale) => byId[l.tankId] ? byId[l.tankId].name : sale ? `${l.cat || "Other"} (No Tank)` : "General";
  const view = (Y) => {
    const s = Y === "all" ? sales : sales.filter((l) => l.date.startsWith(Y)), p = Y === "all" ? spends : spends.filter((l) => l.date.startsWith(Y));
    const o = { inC: s.reduce((a, l) => a + c(l), 0), spC: p.reduce((a, l) => a + c(l), 0), nSales: s.length, nSpends: p.length, cat: {}, soldCat: {}, by: {}, months: {} };
    p.forEach((l) => { o.cat[cat(l)] = (o.cat[cat(l)] || 0) + c(l); const e = ent(l, false); (o.by[e] = o.by[e] || { in: 0, sp: 0 }).sp += c(l); });
    s.forEach((l) => { o.soldCat[l.cat || "Other"] = (o.soldCat[l.cat || "Other"] || 0) + c(l); const e = ent(l, true); (o.by[e] = o.by[e] || { in: 0, sp: 0 }).in += c(l); const k = new Date(`${l.date.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }); o.months[k] = (o.months[k] || 0) + c(l); });
    return o;
  };
  return { view, yr, sales, spends, years: [...new Set(sales.concat(spends).map((l) => l.date.slice(0, 4)).concat(yr))].sort().reverse() };
}
const fmtC = (c) => `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toFixed(2)}`;

// ---- random data ----
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function makeData(seed) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const tanks = [{ id: "t1", name: "Neon Tank", group: "Fish" }, { id: "t2", name: "Shrimp Rack", group: "Shrimp" }, { id: "t3", name: "Old 40B", group: "Fish", archived: true }, { id: "t4", name: "Snail Tub", group: "Other" }];
  const tids = ["t1", "t2", "t3", "t4", null];
  const days = ["2025-01-01", "2025-06-15", "2025-12-31", "2026-01-01", "2026-02-28", "2026-07-04", "2026-12-01", "2026-12-18", "2026-12-31", "2027-01-01"];
  const logs = []; const n = 25 + Math.floor(r() * 50);
  for (let i = 0; i < n; i++) {
    const type = pick(["sale", "sale", "expense", "expense", "added", "wc"]);
    const price = r() < 0.15 ? pick([0.1, 0.3, 19.99, 0.01, 999999.99, 0]) : Math.round(r() * 30000) / 100;
    const e = { id: `e${seed}-${i}`, tankId: pick(tids), type, date: pick(days), sortKey: 1000 + i, price, what: `Item ${i}`, count: 1 };
    if (type === "sale") e.cat = pick(["Fish", "Shrimp", "Plants", "Other", "Snails"]);
    if (type === "expense") { if (r() < 0.8) e.cat = pick(["Food", "Equipment", "Meds / Water", "Plants"]); }
    if (type === "added") delete e.cat;
    if (type === "wc") { delete e.price; e.pct = 25; }
    if (type === "added" && e.tankId === null) e.tankId = "t1";
    logs.push(e);
  }
  return { tanks, logs };
}
const toLists = ({ tanks, logs }) => ({ tanks: tanks.map((t) => rec(t.name, { livestock: [], ...t })), log: logs.map((l) => rec(`${l.date} · ${l.type}`, l)) });

async function checkAll(h, o, label, pro) {
  const today = o.yr;
  const T = tile(h), cur = o.view(today), anySale = o.sales.length > 0;
  if (anySale) ok(`${label} tile In This Year`, T["In This Year"] && T["In This Year"].c === cur.inC, `${T["In This Year"] && T["In This Year"].text} vs ${fmtC(cur.inC)}`);
  ok(`${label} tile Spent This Year`, T["Spent This Year"].c === cur.spC, `${T["Spent This Year"].text} vs ${fmtC(cur.spC)}`);
  if (anySale) { const n = cur.inC - cur.spC; ok(`${label} tile Net This Year (value and colour)`, T["Net This Year"].c === n && /\b(pos|neg)\b/.test(T["Net This Year"].cls) && T["Net This Year"].cls.includes(n >= 0 ? "pos" : "neg"), `${T["Net This Year"].text} ${T["Net This Year"].cls} vs ${fmtC(n)}`); }
  ok(`${label} tile Spent-by-category line`, J(T._cat.Spent || {}) === J(Object.fromEntries(Object.entries(cur.cat).filter(([, v]) => v).sort((a, b) => b[1] - a[1]))) || J(Object.entries(T._cat.Spent || {}).sort()) === J(Object.entries(cur.cat).filter(([, v]) => v).sort()), `${J(T._cat.Spent)} vs ${J(cur.cat)}`);
  ok(`${label} tile Sold-by-category line`, J(Object.entries(T._cat.Sold || {}).sort()) === J(Object.entries(cur.soldCat).filter(([, v]) => v).sort()), `${J(T._cat.Sold)} vs ${J(cur.soldCat)}`);
  h.$("moneyopen").click(); await tick();
  const picks = pro ? ["all", ...o.years] : [today];
  for (const Y of picks) {
    if (pro) { h.set("moneyyear", Y); await tick(); }
    const M = modal(h), v = o.view(Y), L = `${label} [${Y === "all" ? "All Time" : Y}]`;
    const kIn = Y === "all" ? "All Time In" : `In (${Y})`, kSp = Y === "all" ? "All Time Spent" : `Spent (${Y})`, kNet = Y === "all" ? "Net" : `Net (${Y})`;
    if (v.nSales) { ok(`${L} In`, M.kv[kIn] && cents(M.kv[kIn].text) === v.inC, `${M.kv[kIn] && M.kv[kIn].text} vs ${fmtC(v.inC)}`); ok(`${L} sale count`, M.kv[kIn] && M.kv[kIn].text.includes(`from ${v.nSales} sale`), M.kv[kIn] && M.kv[kIn].text); }
    ok(`${L} Spent`, M.kv[kSp] && cents(M.kv[kSp].text) === v.spC, `${M.kv[kSp] && M.kv[kSp].text} vs ${fmtC(v.spC)}`);
    if (v.nSales) { const n = v.inC - v.spC; ok(`${L} Net (value and colour)`, M.kv[kNet] && cents(M.kv[kNet].text) === n && M.kv[kNet].cls.includes(n >= 0 ? "pos" : "neg"), `${M.kv[kNet] && M.kv[kNet].text} ${M.kv[kNet] && M.kv[kNet].cls} vs ${fmtC(n)}`); }
    if (Y === "all") { const t = o.view(today); if (o.sales.length) ok(`${L} This Year In`, cents(M.kv["This Year In"].text) === t.inC); ok(`${L} This Year Spent`, cents(M.kv["This Year Spent"].text) === t.spC); }
    const cats = Object.fromEntries((M.sections["Spending By Category"] || []).map(([k, x]) => [k, cents(x)]));
    ok(`${L} Spending by Category`, J(Object.entries(cats).sort()) === J(Object.entries(v.cat).sort()), `${J(cats)} vs ${J(v.cat)}`);
    const by = M.sections["By Tank"] || [];
    const byOk = Object.entries(v.by).every(([k, x]) => { const row = by.find(([n]) => n === k); if (!row) return false; const t = row[1]; if (!v.nSales) return cents(t) === x.sp; const inM = t.match(/(\$[\d,.]+) in/), spM = t.match(/(\$[\d,.]+) spent/); return (x.in ? inM && cents(inM[1]) === x.in : !inM || cents(inM[1]) === 0) && (x.sp ? spM && cents(spM[1]) === x.sp : !spM); }) && by.length === Object.keys(v.by).length;
    ok(`${L} By Tank`, byOk, `${J(by)} vs ${J(v.by)}`);
    const monthsOk = Object.entries(M.months).every(([k, c]) => { const want = (pro ? v : o.view("all")).months[k]; return want === c; });
    ok(`${L} month headers under Every Sale`, monthsOk, `${J(M.months)} vs ${J((pro ? v : o.view("all")).months)}`);
    const nBuy = pro ? v.nSpends : o.spends.length;
    ok(`${L} Every Purchase count`, !nBuy || M.text.includes(`Every Purchase (${nBuy})`), `want ${nBuy}`);
    const badCol = M.amt.filter((a) => (/^Every Purchase|Earlier Years/.test(a.sect) || a.sect.startsWith("Every Purchase")) && a.sect.startsWith("Every Purchase") ? !a.cls.includes("neg") && a.c > 0 : false);
    const saleCol = M.amt.filter((a) => /^[A-Z][a-z]+ \d{4} · /.test(a.sect) && !a.cls.includes("pos"));
    ok(`${L} purchases red, sales green`, !badCol.length && !saleCol.length, J(badCol.concat(saleCol).slice(0, 3)));
  }
  h.R.getElementById("close").click(); await tick(500);
}

async function propertyTest() {
  for (const [seed, at] of [[1, localMs(2026, 12, 18, 10, 0)], [2, localMs(2026, 12, 18, 10, 0)], [3, localMs(2027, 1, 1, 0, 30)], [4, localMs(2026, 12, 31, 23, 30)], [5, localMs(2025, 12, 31, 23, 59)]]) {
    const data = makeData(seed);
    for (const pro of [true, false]) {
      const h = await boot(toLists(data), { pro, at });
      const nd = new h.w.Date(), today = `${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, "0")}-${String(nd.getDate()).padStart(2, "0")}`;
      await checkAll(h, oracle(data.tanks, data.logs, today), `seed ${seed} ${pro ? "Pro" : "Free"} today=${today}`, pro);
    }
  }
}

// ---- targeted cases ----
async function targeted() {
  const Y = "2026", at = localMs(2026, 12, 18, 10, 0);
  const T1 = rec("Neon Tank", { id: "t1", name: "Neon Tank", group: "Fish", livestock: [] });
  const L = (id, d) => rec(id, { id, tankId: "t1", date: `${Y}-03-01`, sortKey: 1, what: id, count: 1, ...d });
  // 1) money in equals money out, but the float sums differ: 0.1 + 0.2 spent vs 0.3 in
  {
    const h = await boot({ tanks: [T1], log: [L("s", { type: "sale", cat: "Fish", price: 0.3 }), L("a", { type: "expense", cat: "Food", price: 0.1 }), L("b", { type: "expense", cat: "Food", price: 0.2 })] }, { at });
    const t = tile(h); ok("break-even tile: 0.30 in, 0.10 + 0.20 spent shows Net +$0 in green", t["Net This Year"].text === "+$0" && /pos/.test(t["Net This Year"].cls), `tile shows "${t["Net This Year"].text}" class "${t["Net This Year"].cls}"`);
    h.$("moneyopen").click(); await tick(); h.set("moneyyear", "all"); await tick();
    const m = modal(h); ok("break-even popup: All Time Net shows +$0 in green", m.kv.Net.text === "+$0" && /pos/.test(m.kv.Net.cls), `popup shows "${m.kv.Net.text}" class "${m.kv.Net.cls}"`);
    const by = (m.sections["By Tank"] || [])[0]; ok("break-even popup: By Tank shows +$0", !by || !/−\$0(?![.,\d])/.test(by[1]), by && by[1]); results.push(`INFO  break-even By Tank row: ${J(m.sections["By Tank"])}`);
  }
  // 2) rounding: $0.10 × 3 purchases, $19.99 × 3 sales, many cents
  {
    const log = [0, 1, 2].map((i) => L(`p${i}`, { type: "expense", cat: "Food", price: 0.1 })).concat([0, 1, 2].map((i) => L(`s${i}`, { type: "sale", cat: "Fish", price: 19.99 })));
    for (let i = 0; i < 100; i++) log.push(L(`c${i}`, { type: "expense", cat: "Supplies", price: 0.07, sortKey: 10 + i }));
    const h = await boot({ tanks: [T1], log }, { at });
    const t = tile(h); ok("rounding tile: 3 × $0.10 + 100 × $0.07 = $7.30 spent", t["Spent This Year"].text === "$7.30", t["Spent This Year"].text);
    ok("rounding tile: 3 × $19.99 = $59.97 in", t["In This Year"].text === "$59.97", t["In This Year"].text);
    ok("rounding tile: net +$52.67", t["Net This Year"].text === "+$52.67", t["Net This Year"].text);
    // $10.10 should read $10.10, not $10.1
    const h2 = await boot({ tanks: [T1], log: [L("x", { type: "expense", cat: "Food", price: 10.1 })] }, { at });
    ok("$10.10 shows with two decimals", tile(h2)["Spent This Year"].text === "$10.10", tile(h2)["Spent This Year"].text);
    const h3 = await boot({ tanks: [T1], log: [L("x", { type: "sale", cat: "Fish", price: 1234567.5 }), L("y", { type: "expense", cat: "Food", price: 1000000 })] }, { at });
    ok("thousands commas", tile(h3)["In This Year"].text === "$1,234,567.50" && tile(h3)["Spent This Year"].text === "$1,000,000", `${tile(h3)["In This Year"].text} / ${tile(h3)["Spent This Year"].text}`);
  }
  // 3) edits and deletes through the popup: totals follow
  {
    const h = await boot({ tanks: [T1], log: [L("s", { type: "sale", cat: "Fish", price: 10, tankId: null }), L("p", { type: "expense", cat: "Food", price: 4, what: "Flakes" })] }, { at });
    h.$("moneyopen").click(); await tick(); h.set("moneyyear", Y); await tick();
    const edit = [...h.R.querySelectorAll("[data-editlog]")].find((b) => b.dataset.editlog === "u-p"); edit.click(); await tick();
    h.set("le_price", "4.35", "input"); h.$("lesave").click(); await tick(200);
    let m = modal(h); ok("edit a purchase $4 -> $4.35: Spent follows", cents(m.kv[`Spent (${Y})`].text) === 435, m.kv[`Spent (${Y})`].text);
    ok("edit a purchase: Net follows (+$5.65)", m.kv[`Net (${Y})`].text === "+$5.65", m.kv[`Net (${Y})`].text);
    const edS = [...h.R.querySelectorAll("[data-editlog]")].find((b) => b.dataset.editlog === "u-s"); edS.click(); await tick();
    h.set("le_date", "2025-12-31", "input"); h.$("lesave").click(); await tick(200);
    m = modal(h); ok("move a sale to last year: this year's In drops to none", !m.kv[`In (${Y})`] && m.kv[`Spent (${Y})`] && cents(m.kv[`Spent (${Y})`].text) === 435, J(m.kv));
    h.set("moneyyear", "2025"); await tick(); m = modal(h); ok("…and 2025 now shows it", m.kv["In (2025)"] && cents(m.kv["In (2025)"].text) === 1000, J(m.kv));
    h.set("moneyyear", Y); await tick();
    const del = () => [...h.R.querySelectorAll("[data-del]")].find((b) => b.dataset.del === "u-p");
    del().click(); await tick(); del().click(); await tick(300);
    m = modal(h); ok("delete the purchase: Spent goes to $0", cents(m.kv[`Spent (${Y})`].text) === 0, J(m.kv));
    // clear the price on a purchase made for a tank (Added): it leaves Money, as it should
    const h2 = await boot({ tanks: [T1], log: [L("a", { type: "added", price: 12, what: "Neon" })] }, { at });
    ok("Added with a price counts as Fish spending", tile(h2)._cat.Spent && tile(h2)._cat.Spent.Fish === 1200, J(tile(h2)._cat));
  }
  // 4) archived and missing tanks
  {
    const arch = rec("Old 40B", { id: "t9", name: "Old 40B", group: "Shrimp", archived: true, livestock: [] });
    const log = [rec("a1", { id: "a1", tankId: "t9", type: "added", date: `${Y}-02-01`, sortKey: 1, what: "Cherry", count: 10, price: 30 }),
      rec("a2", { id: "a2", tankId: "gone", type: "added", date: `${Y}-02-02`, sortKey: 2, what: "Neon", count: 10, price: 25 }),
      rec("s1", { id: "s1", tankId: "gone", type: "sale", cat: "Fish", date: `${Y}-02-03`, sortKey: 3, what: "Neon", count: 2, price: 8 }),
      rec("e1", { id: "e1", tankId: "gone", type: "expense", cat: "Food", date: `${Y}-02-04`, sortKey: 4, what: "Flakes", price: 5 })];
    const h = await boot({ tanks: [T1, arch], log }, { at });
    const t = tile(h);
    ok("archived tank: its Added purchase still counts (Shrimp $30)", t._cat.Spent && t._cat.Spent.Shrimp === 3000, J(t._cat));
    ok("missing tank: Added purchase is still counted ($25)", t["Spent This Year"].c === 6000, t["Spent This Year"].text);
    ok("missing tank: Added purchase keeps a livestock category, not Other", t._cat.Spent && (t._cat.Spent.Livestock === 2500 || t._cat.Spent.Fish === 2500), J(t._cat.Spent));
    h.$("moneyopen").click(); await tick(); const m = modal(h);
    ok("archived tank keeps its own By Tank row", (m.sections["By Tank"] || []).some(([k]) => k === "Old 40B"), J(m.sections["By Tank"]));
    results.push(`INFO  missing tank: By Tank rows ${J((m.sections["By Tank"] || []).map((r) => r[0]))}; categories ${J(m.sections["Spending By Category"])}`);
  }
  // 5) free vs Pro past-years lock
  {
    const log = [L("s26", { type: "sale", cat: "Fish", price: 10 }), L("s25", { type: "sale", cat: "Fish", price: 40, date: "2025-06-02" }), L("p25", { type: "expense", cat: "Food", price: 7, date: "2025-06-03" }), L("p24", { type: "expense", cat: "Food", price: 3, date: "2024-01-03" })];
    const h = await boot({ tanks: [T1], log }, { at, pro: false });
    h.$("moneyopen").click(); await tick(); let m = modal(h);
    ok("free: no year picker, Pro button shown", !h.$("moneyyear") && !!h.$("moneypro"));
    ok("free: totals are this year only", cents(m.kv[`In (${Y})`].text) === 1000 && cents(m.kv[`Spent (${Y})`].text) === 0, J(m.kv));
    ok("free: Earlier Years (1) under Every Sale, (2) under Every Purchase", /Earlier Years \(1\)/.test(m.text) && /Earlier Years \(2\)/.test(m.text), m.text.match(/Earlier Years \(\d+\)/g));
    ok("free: earlier-year month headers still show their totals (June 2025 · $40)", m.months["June 2025"] === 4000, J(m.months));
    h.$("moneyexport").click(); await tick();
    const opts = [...h.R.querySelectorAll("#ex_year option")].map((o) => o.textContent);
    const csv = h.card._exportData("money", "2025").text;
    ok("free: Export > Sales & Expenses offers only this year (past years are Pro)", opts.length === 1 && opts[0] === Y, `year list ${J(opts)}; 2025 CSV has ${csv.trim().split("\n").length - 1} rows: ${J(csv.trim().split("\n").slice(1))}`);
    const hp = await boot({ tanks: [T1], log }, { at, pro: true });
    hp.$("moneyopen").click(); await tick(); ok("Pro: year picker lists 2026, 2025, 2024", J([...hp.R.querySelectorAll("#moneyyear option")].map((o) => o.value)) === J(["all", "2026", "2025", "2024"]));
    // January, Pro: the tile's Last Year line
    const hj = await boot({ tanks: [T1], log: [L("d", { type: "sale", cat: "Fish", price: 19.99, date: "2026-12-31" }), L("e", { type: "expense", cat: "Food", price: 0.1, date: "2026-12-31" })] }, { at: localMs(2027, 1, 2, 9, 0), pro: true });
    ok("January (Pro): tile says Last Year (2026): $19.99 In · $0.10 Spent", tile(hj)._lines.some((x) => x === "Last Year (2026): $19.99 In · $0.10 Spent"), J(tile(hj)._lines));
    const hjf = await boot({ tanks: [T1], log: [L("d", { type: "sale", cat: "Fish", price: 19.99, date: "2026-12-31" })] }, { at: localMs(2027, 1, 2, 9, 0), pro: false });
    ok("January (free): no Last Year line", !tile(hjf)._lines.some((x) => /^Last Year/.test(x)), J(tile(hjf)._lines));
  }
}

// ---- year boundary through the Purchase form, in this process's time zone ----
async function boundary() {
  const tz = process.env.TZ;
  const T1 = rec("Neon Tank", { id: "t1", name: "Neon Tank", group: "Fish", livestock: [] });
  const h = await boot({ tanks: [T1], log: [rec("old", { id: "old", tankId: "t1", type: "sale", cat: "Fish", date: "2026-06-01", sortKey: 1, what: "Neon", count: 1, price: 5 })] }, { at: localMs(2026, 12, 31, 23, 30), pro: true });
  h.$("buyopen").click(); await tick();
  h.set("bcat", "Equipment"); await tick(); h.set("bfor", ""); await tick();
  h.set("bwhat", "Heater", "input"); h.set("bprice", "19.99", "input");
  const shownDate = h.$("bdate").value;
  h.$("bsave").click(); await tick(300);
  const e = h.st.lists.log.map((x) => P(x.description)).find((d) => d.what === "Heater");
  ok(`${tz} 23:30 Dec 31: the form's date is the phone's date`, shownDate === "2026-12-31", shownDate);
  ok(`${tz} 23:30 Dec 31: saved as 2026-12-31, $19.99`, e && e.date === "2026-12-31" && e.price === 19.99, J(e));
  ok(`${tz} 23:30 Dec 31: tile Spent This Year $19.99`, tile(h)["Spent This Year"].text === "$19.99", tile(h)["Spent This Year"].text);
  h.setShift(localMs(2027, 1, 1, 0, 30)); await h.rerender();
  const t = tile(h);
  ok(`${tz} 00:30 Jan 1: tile rolls over to 2027 ($0 spent, $0 in)`, t["Spent This Year"].text === "$0" && t["In This Year"].text === "$0", `${t["Spent This Year"].text} / ${t["In This Year"].text}`);
  ok(`${tz} 00:30 Jan 1 (Pro): Last Year line has the Dec 31 heater`, t._lines.includes("Last Year (2026): $5 In · $19.99 Spent"), J(t._lines));
  // the dashboard (no phone dates) works in Phoenix time whatever the browser's zone
  const d = await boot({ tanks: [T1], log: [rec("x", { id: "x", tankId: "t1", type: "expense", cat: "Food", date: "2026-12-31", sortKey: 1, what: "Flakes", price: 3 })] }, { at: Date.UTC(2027, 0, 1, 6, 30), dash: true });
  ok(`${tz} dashboard at 23:30 Phoenix Dec 31: still 2026`, tile(d)["Spent This Year"].text === "$3", tile(d)["Spent This Year"].text);
}

(async () => {
  const which = process.argv[2] || "main";
  if (which === "boundary") { await boundary(); console.log(results.join("\n")); process.exit(fails ? 1 : 0); }
  await propertyTest(); await targeted(); await boundary();
  console.log(results.join("\n"));
  for (const tz of ["Asia/Tokyo"]) { const r = spawnSync(process.execPath, [__filename, "boundary"], { env: { ...process.env, TZ: tz }, encoding: "utf8" }); console.log(r.stdout + r.stderr); if (r.status) fails++; }
  console.log(`\n${results.filter((x) => x.startsWith("PASS")).length} passed, ${fails} failed (TZ=${process.env.TZ})`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
