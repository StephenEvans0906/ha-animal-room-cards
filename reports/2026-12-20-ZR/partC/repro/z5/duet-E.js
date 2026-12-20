// Duet item E: security and robustness. Run from the repo root after npm ci:  node reports/2026-12-18-E/duet-E.js
// Part 1 puts an HTML tag in every user text and opens every screen; Part 2 sends malformed todo items through the real sync;
// Part 3 checks where the Home Assistant sign-in ends up. jsdom only (no Chrome here).
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = process.env.REPO || process.cwd();
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));

async function boot(files = {}, { pro = true } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const opened = [];
  w.open = (u) => { opened.push(u); return null; };
  const notif = { scheduled: [], perm: "granted" };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: { async share(x) { opened.push("share:" + (x.title || x.url || "")); } }, Browser: { async open({ url }) { opened.push(url); } },
    App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  // the app's own toasts (not hass-notification) land in #toasttext: watch it too
  const tt = w.document.getElementById("toasttext");
  new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  return { w, files, opened, notif, toasts, card, R, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
}


// ---- what a step said ----
const steps = [];
const silent = [];
async function act(h, name, fn, { expectToast = true, wait = 120 } = {}) {
  const before = h.toasts.length;
  let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(before);
  steps.push({ name, said, err: err && String(err.message || err) });
  console.log(`• ${name}${err ? `  !! ERROR ${err.message || err}` : ""}\n    ${said.length ? said.map((x) => `toast: ${x}`).join("\n    ") : "(no toast)"}`);
  if (expectToast && !said.length) silent.push(name);
  return said;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const pickEv = (h, ev) => set(h, "ev", ev, "change");


// ---------- E. Security and robustness ----------
// Part 1: every user text field carries an HTML tag; every screen is opened and searched for that tag as a real element.
// Part 2: malformed Home Assistant todo items go through the real sync code into the phone, then every screen is opened again.
// Part 3: token handling (where the sign-in is kept, what reaches feedback, backups, the problems list).
const errs = [];
const PAY = (k) => `<i data-xss="${k}">X</i>"'><b data-xss="${k}-b">`;
function leaks(h, where, seenLeaks) {
  const found = [];
  for (const r of [h.w.document, h.R()]) {
    r.querySelectorAll("[data-xss]").forEach((el) => found.push(`${el.tagName.toLowerCase()}[data-xss=${el.getAttribute("data-xss")}]`));
    r.querySelectorAll("*").forEach((el) => { for (const a of el.attributes) if (/^on/i.test(a.name)) found.push(`${el.tagName.toLowerCase()}[${a.name}]`); });
  }
  const odd = new Set();
  for (const r of [h.w.document.body, h.R()]) { const t = r.textContent || ""; for (const m of t.matchAll(/.{0,40}(NaN|undefined|\[object Object\]|Infinity|\bnull\b).{0,40}/g)) odd.add(m[0].replace(/\s+/g, " ").trim()); }
  for (const o of odd) { const k = "TEXT:" + o; if (!seenLeaks.has(k)) { seenLeaks.set(k, where); console.log(`  ?? odd text on "${where}": ${o}`); } }
  for (const f of new Set(found)) { const k = `${f}`; if (!seenLeaks.has(k)) { seenLeaks.set(k, where); console.log(`  !! LEAK on "${where}": ${f}`); } }
  return found.length;
}
function watchErrors(h, tag) {
  h.w.addEventListener("error", (e) => { errs.push(`${tag}: ${e.message || e.error}`); console.log(`  !! ERROR (${tag}): ${e.message || e.error}`); });
  h.w.addEventListener("unhandledrejection", (e) => { const m = (e.reason && e.reason.message) || String(e.reason); errs.push(`${tag}: ${m}`); console.log(`  !! REJECTION (${tag}): ${m}`); });
}
// visit every screen: main, each tank popup, edit tank, edit entry, move form, log forms, sale/purchase, money, export, supplies, data page
async function visitAll(h, label, seenLeaks, { quiet = false } = {}) {
  const v = async (where, fn) => { try { await fn(); await tick(80); } catch (e) { console.log(`  !! ${label}: "${where}" failed: ${e.message}`); errs.push(`${label}: ${where}: ${e.message}`); } leaks(h, `${label}: ${where}`, seenLeaks); };
  await v("main page", async () => {});
  const tiles = () => [...h.R().querySelectorAll("[data-open]")];
  const n = tiles().length;
  if (!quiet) console.log(`  ${label}: ${n} tank tiles`);
  for (let i = 0; i < n; i++) {
    await v(`tank ${i + 1} popup`, async () => { if (h.$("ov")) { click(h, "close"); await tick(); } tiles()[i].click(); });
    if (h.$("recentmore")) await v(`tank ${i + 1} more recent`, async () => click(h, "recentmore"));
    for (const g of [...h.R().querySelectorAll("[data-wp]")].slice(0, 4)) await v(`tank ${i + 1} graph ${g.getAttribute("data-wp")}`, async () => { const det = h.R().querySelector("details.graph"); if (det) det.open = true; g.click(); });
    for (const ev of ["added", "loss", "test", "dose", "filter", "sale", "expense", "count", "note"]) await v(`tank ${i + 1} log form ${ev}`, async () => { if (!h.$("ev")) { tiles()[i].click(); await tick(); } pickEv(h, ev); });
    const eds = [...h.R().querySelectorAll("[data-editlog]")];
    for (let j = 0; j < Math.min(eds.length, 8); j++) await v(`tank ${i + 1} edit entry ${j + 1}`, async () => { const b = [...h.R().querySelectorAll("[data-editlog]")][j]; if (!b) { tiles()[i].click(); await tick(); } ([...h.R().querySelectorAll("[data-editlog]")][j]).click(); });
    await v(`tank ${i + 1} move form`, async () => { if (h.$("ov")) click(h, "close"); await tick(); tiles()[i].click(); await tick(); if (h.$("movebtn")) click(h, "movebtn"); });
    await v(`tank ${i + 1} edit tank`, async () => { if (h.$("ov")) click(h, "close"); await tick(); tiles()[i].click(); await tick(); if (h.$("editbtn")) click(h, "editbtn"); });
    if (h.$("edcancel")) { click(h, "edcancel"); await tick(); }
  }
  if (h.$("ov")) { click(h, "close"); await tick(); }
  await v("sale form", async () => { click(h, "saleopen"); await tick(); const f = h.$("sfor"); if (f && f.options.length > 1) set(h, "sfor", f.options[1].value, "change"); });
  if (h.$("ov")) { click(h, "close"); await tick(); }
  await v("purchase form", async () => { click(h, "buyopen"); });
  if (h.$("ov")) { click(h, "close"); await tick(); }
  await v("money", async () => { click(h, "moneyopen"); });
  await v("money export", async () => { click(h, "moneyexport"); });
  if (h.$("ov")) { click(h, "close"); await tick(); }
  for (const b of [...h.R().querySelectorAll("[data-supopen]")]) await v("supply popup", async () => { if (h.$("ov")) { click(h, "close"); await tick(); } ([...h.R().querySelectorAll("[data-supopen]")].find((x) => x.getAttribute("data-supopen") === b.getAttribute("data-supopen")) || b).click(); });
  if (h.$("ov")) { click(h, "close"); await tick(); }
  await v("data page", async () => { click(h, "dataopen", h.w.document); await tick(200); });
  await v("back to card", async () => { click(h, "back", h.w.document); await tick(100); });
}
// keep ids, dates and fixed choices; change every other string the same way everywhere (so names still match up)
const KEEP = new Set(["id", "tankId", "type", "date", "rid", "source", "kind", "volumeUnit", "list", "started", "last", "move", "moveTank", "tank", "on", "dimUnit", "waterPreset", "k", "v"]);
const tags = new Map(); let tagN = 0;
function tagOf(s, field) { if (!tags.has(s)) tags.set(s, { n: ++tagN, field }); return `${s}${PAY("f" + tags.get(s).n)}`; }
function poison(x, key, path) {
  if (typeof x === "string") { if (KEEP.has(key) || /^\d{4}-\d\d-\d\d/.test(x) || /^(app|sup|r|sample)-/.test(x) || x === "") return x; return tagOf(x, path); }
  if (Array.isArray(x)) return x.map((y, i) => poison(y, key, `${path}[]`));
  if (x && typeof x === "object") { const o = {}; for (const [k, v] of Object.entries(x)) { const nk = path.endsWith(".gear") ? (tags.has(k) || k ? tagOf(k, path + " key") : k) : k; o[nk] = poison(v, k, `${path}.${k}`); } return o; }
  return x;
}

(async () => {
  // ===== Part 1: build real data through the app, then put a tag in every text =====
  console.log("=== Part 1: HTML in every user text field ===");
  const h0 = await boot({});
  click(h0, "trysamples"); await tick(600);
  click(h0, "saleopen"); await tick(); { const o = [...h0.$("sfor").options].find((x) => /Planted/.test(x.textContent)); set(h0, "sfor", o.value, "change"); await tick(); if (h0.$("swhat_sel")) { set(h0, "swhat_sel", "__other__", "change"); await tick(); } set(h0, "swhat", "Neon Tetras"); set(h0, "sqty", "2"); set(h0, "sprice", "5"); set(h0, "sbuyer", "Club Buyer"); set(h0, "snote", "Sale note"); click(h0, "ssave"); await tick(400); if (h0.$("dym_no")) { click(h0, "dym_no"); await tick(300); } }
  click(h0, "buyopen"); await tick(); if (h0.$("bwhat_sel")) { set(h0, "bwhat_sel", "__other__", "change"); await tick(); } set(h0, "bwhat", "Fish Food"); set(h0, "bprice", "9"); set(h0, "bnote", "Buy note"); click(h0, "bsave"); await tick(400);
  click(h0, "supadd"); await tick(); set(h0, "sp_name", "Seachem Prime"); set(h0, "sp_qty", "1"); set(h0, "sp_low", "1"); set(h0, "sp_note", "Supply note"); if (h0.$("sp_unit")) { try { set(h0, "sp_unit", h0.$("sp_unit").options ? h0.$("sp_unit").options[1].value : "bottle", "change"); } catch (e) {} } click(h0, "spsave"); await tick(400);
  openTank(h0, "Planted 29"); await tick(); click(h0, "editbtn"); await tick();
  for (const [id, val] of [["ed_food", "Flake Food"], ["ed_lights", "Fluval Light"], ["ed_plants", "Java Fern"], ["ed_notes", "Tank notes"], ["ed_line", "Wild Line"], ["ed_startedNote", "Started note"], ["ed_stock", "Stock notes"], ["ed_equipment", "Equipment notes"]]) if (h0.$(id)) set(h0, id, val);
  for (const kind of ["dose", "wp"]) { const b = h0.R().querySelector(`[data-addrow="${kind}"]`); if (b) { b.click(); await tick(); } }
  { const d = [...h0.R().querySelectorAll('[data-row="dose"]')].pop(); if (d) { d.querySelector(".r-name").value = "Easy Green"; d.querySelector(".r-amt").value = "2"; d.querySelector(".r-every").value = "7"; } }
  { const w = [...h0.R().querySelectorAll('[data-row="wp"]')].pop(); if (w) { const k = w.querySelector(".r-k"); k.value = "custom"; k.dispatchEvent(new h0.w.Event("change", { bubbles: true })); await tick(); w.querySelector(".r-cname").value = "Copper"; w.querySelector(".r-cunit").value = "ppm"; w.querySelector(".r-hi").value = "0.1"; } }
  click(h0, "edsave"); await tick(400);
  // a water test and a dose so the graph and the dose line have data
  if (!h0.$("ov")) { openTank(h0, "Planted 29"); await tick(); }
  pickEv(h0, "note"); await tick(); if (h0.$("fnote")) set(h0, "fnote", "A log note"); click(h0, "logbtn"); await tick(400);
  const files1 = {};
  for (const k of ["tanks", "log", "supplies", "deleted"]) {
    const l = P(h0.files[`fishroom/${k}.json`]);
    files1[`fishroom/${k}.json`] = J(l.map((it) => {
      const d = P(it.description); delete d.sample;
      if (typeof d.name === "string") d.name = d.name.replace(/^Sample: /, "");
      const pd = poison(d, "", k);
      let sum = it.summary.replace(/Sample: /g, "");
      if (k === "tanks" || k === "supplies") sum = tagOf(sum, `${k}.summary`);
      else for (const [orig] of [...tags].sort((a, b) => b[0].length - a[0].length)) if (orig.length > 3 && sum.includes(orig)) sum = sum.split(orig).join(tagOf(orig, ""));
      return { ...it, summary: sum, description: J(pd) };
    }));
  }
  console.log(`  ${tags.size} distinct texts tagged:`, [...tags].map(([s, t]) => `f${t.n}=${t.field}`).join(", "));
  const h1 = await boot({ ...files1 }); watchErrors(h1, "part 1");
  const leaked = new Map();
  await visitAll(h1, "tagged data", leaked);
  // toasts with tagged names (shown with textContent? an element would show up in the scan)
  openTank(h1, "Planted 29"); await tick();
  await act(h1, "Log a WC on a tagged tank", () => clickSel(h1, '[data-wc="30"]'), { wait: 300 }); leaks(h1, "toast after WC", leaked);
  if (h1.$("ov")) { click(h1, "close"); await tick(); }
  // a tag typed straight into forms
  await act(h1, "Add a tank named with a tag", async () => { click(h1, "addtankbtn"); await tick(); set(h1, "ed_name", `Typed ${PAY("typed-tank")}`); click(h1, "edsave"); }, { wait: 400 });
  await visitAll(h1, "after typing a tag", leaked, { quiet: true });
  // CSV export: formulas
  console.log("\n--- CSV export of a name that starts with = ---");
  await act(h1, "Add a tank named =HYPERLINK(...)", async () => { click(h1, "addtankbtn"); await tick(); set(h1, "ed_name", '=HYPERLINK("http://example.invalid","Click")'); click(h1, "edsave"); }, { wait: 400 });
  { openTank(h1, "HYPERLINK"); await tick(); pickEv(h1, "note"); await tick(); if (h1.$("fnote")) set(h1, "fnote", "+SUM(1,2)"); click(h1, "logbtn"); await tick(400); if (h1.$("ov")) { click(h1, "close"); await tick(); } }
  click(h1, "moneyopen"); await tick(); click(h1, "moneyexport"); await tick();
  for (const id of ["ex_log", "ex_money"]) if (h1.$(id)) { click(h1, id); await tick(300); }
  const csvs = Object.entries(h1.files).filter(([k]) => /\.csv$/.test(k));
  for (const [k, t] of csvs) { const bad = String(t).split("\n").filter((l) => /(^|,)"?[=+\-@]/.test(l)); console.log(`  ${k}: ${bad.length} line(s) with a cell starting = + - @`); bad.slice(0, 3).forEach((l) => console.log("    ", l.slice(0, 160))); }
  // backup round trip: a tagged backup pasted back in, and one with a damaged record named with a tag
  console.log("\n--- Paste Backup with tags ---");
  const json = Object.entries(h1.files).find(([k]) => /\.json$/.test(k) && /exports\//.test(k));
  const bk = { format: "fish-room-backup", version: 1, exported: "2026-12-18T00:00:00Z", lists: { tanks: [{ summary: `Bad ${PAY("skipped")}`, description: "not json" }, ...P(files1["fishroom/tanks.json"])], log: P(files1["fishroom/log.json"]), supplies: P(files1["fishroom/supplies.json"]), deleted: [] } };
  click(h1, "dataopen", h1.w.document); await tick(200); click(h1, "pasteopen", h1.w.document); await tick();
  set(h1, "pastetext", J(bk), "input", h1.w.document); click(h1, "pastego", h1.w.document); await tick(400);
  console.log("  message:", h1.$a("msg").textContent.slice(0, 300));
  leaks(h1, "paste backup preview", leaked);
  const imp = [...h1.w.document.querySelectorAll("button")].find((b) => /Import|Replace/i.test(b.textContent) && !b.closest(".hidden"));
  if (imp) { imp.click(); await tick(300); const again = [...h1.w.document.querySelectorAll("button")].find((b) => /Import|Replace|Again|Sure/i.test(b.textContent) && !b.closest(".hidden")); if (again && again !== imp) { again.click(); } else imp.click(); await tick(600); console.log("  after import:", h1.$a("msg").textContent.slice(0, 300)); leaks(h1, "after import", leaked); }
  console.log(`\nPart 1 result: ${leaked.size} leak(s).`, [...leaked].map(([k, w]) => `${k} @ ${w}`).join("\n  "));

  // ===== Part 2: malformed todo items from Home Assistant, through the real sync =====
  console.log("\n=== Part 2: malformed todo items from Home Assistant ===");
  const FishStore = require(path.join(ROOT, "app/www/store.js")), FishSync = require(path.join(ROOT, "app/www/sync.js"));
  const big = "W".repeat(200000);
  const tank = (id, name, extra = {}) => ({ uid: "u-" + id, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 5 }], ...extra }) });
  const logI = (id, extra) => ({ uid: "u-" + id, summary: `entry ${id}`, status: "needs_action", description: J({ id, tankId: "t-ok", type: "wc", date: "2026-12-10", ts: 1, ...extra }) });
  const cases = {
    "tank: livestock is a string": tank("t1", "Tank Livestock String", { livestock: "lots" }),
    "tank: livestock rows of wrong kinds": tank("t2", "Tank Bad Rows", { livestock: [null, 5, "x", { name: 5, count: "many" }, { count: 3 }, { name: "Ok Row", count: -4 }] }),
    "tank: equipmentList is an object": tank("t3", "Tank Gear Object", { equipmentList: { a: 1 } }),
    "tank: gear rows bad": tank("t4", "Tank Gear Bad", { equipmentList: [{ name: "F", every: "soon", last: "yesterday" }, null, { name: {} }] }),
    "tank: wcDays text / negative / huge": tank("t5", "Tank Days Bad", { wcDays: "often", feedDays: -3, testDays: 1e12 }),
    "tank: waterParams and doses wrong": tank("t6", "Tank Params Bad", { waterParams: [{ k: 5 }, null, { k: "ph", lo: "x", hi: {} }], doses: "daily" }),
    "tank: name a number, archived text": tank("t7", "Tank Types", { name: 12345, archived: "yes", planned: "no", volume: "big", size: { a: 1 } }),
    "tank: id is an object": { uid: "u-t8", summary: "Tank Id Object", status: "needs_action", description: J({ id: { x: 1 }, name: "Tank Id Object" }) },
    "tank: id is a number": tank(808, "Tank Id Number"),
    "tank: huge name (200,000 chars)": tank("t9", "Huge " + big, { name: "Huge " + big }),
    "tank: description not JSON": { uid: "u-t10", summary: "Not Json", status: "needs_action", description: "{not json" },
    "tank: description null": { uid: "u-t11", summary: "Null Desc", status: "needs_action", description: null },
    "tank: description JSON array": { uid: "u-t12", summary: "Array Desc", status: "needs_action", description: "[1,2]" },
    "tank: no summary": { uid: "u-t13", summary: "", status: "needs_action", description: J({ id: "t13", name: "x" }) },
    "tank: no uid": { summary: "No Uid", status: "needs_action", description: J({ id: "t14", name: "No Uid" }) },
    "tank: status weird": { ...tank("t15", "Weird Status"), status: 42 },
    "tank: duplicate id": tank("t-ok", "Duplicate Of Good"),
    "log: unknown tank": logI("l1", { tankId: "nope" }),
    "log: bad date": logI("l2", { date: "2026-02-30" }),
    "log: date a number": logI("l3", { date: 20261210 }),
    "log: count/price text": logI("l4", { type: "sale", what: "Guppy", count: "many", price: "free" }),
    "log: what/note/buyer wrong types": logI("l5", { type: "sale", what: { a: 1 }, note: [1, 2], buyer: 7 }),
    "log: unknown type": logI("l6", { type: "explode" }),
    "log: pct huge": logI("l7", { pct: 1e9 }),
    "log: fx damaged": logI("l8", { type: "loss", what: "Guppy", count: 1, fx: "x", row: 5 }),
    "log: ts/sortKey text": logI("l9", { ts: "x", sortKey: "y", updated: "z" }),
    "supply: qty text, low object": { uid: "u-s1", summary: "Supply Bad", status: "needs_action", description: J({ id: "s1", qty: "lots", low: {}, unit: 5, exp: "never" }) },
    "deleted: list unknown / deleted text": { uid: "u-d1", summary: "Del", status: "needs_action", description: J({ id: "t-ok", list: "bogus", deleted: "now" }) },
  };
  const good = { tanks: [tank("t-ok", "Good Tank")], log: [logI("l-ok", {})], supplies: [], deleted: [] };
  const per = [];
  for (const [name, item] of Object.entries(cases)) {
    const list = name.startsWith("log") ? "log" : name.startsWith("supply") ? "supplies" : name.startsWith("deleted") ? "deleted" : "tanks";
    const ha = { tanks: good.tanks.slice(), log: good.log.slice(), supplies: [], deleted: [] }; ha[list] = ha[list].concat([item]);
    const files = {}; const store = new FishStore.Store(FishStore.memoryBackend(files)); await store.load();
    const conn = { async call(m) { if (m.type === "todo/item/list") { const l = Object.entries(FishSync.ENTITY).find(([, e]) => e === m.entity_id)[0]; return { items: ha[l] }; } if (m.type === "call_service") { const l = Object.entries(FishSync.ENTITY).find(([, e]) => e === m.target.entity_id)[0]; const d = m.service_data; if (m.service === "add_item") ha[l].push({ uid: "h" + Math.random(), summary: d.item, status: "needs_action", description: d.description }); else if (m.service === "update_item") { const i = ha[l].findIndex((x) => x.uid === d.item); if (i >= 0) ha[l][i] = { ...ha[l][i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; } else if (m.service === "remove_item") ha[l] = ha[l].filter((x) => ![].concat(d.item).includes(x.uid)); return {}; } return {}; } };
    let r, syncErr = null;
    try { r = await FishSync.runSync({ conn, store, review: false }); } catch (e) { syncErr = e.message; }
    const onPhone = store.lists[list].some((x) => x.uid !== undefined && (x.summary === item.summary)) ;
    const notes = r && r.plan ? r.plan.notes : [];
    // now open the app on that phone data
    const pf = {}; for (const k of ["tanks", "log", "supplies", "deleted"]) pf[`fishroom/${k}.json`] = J(store.lists[k]);
    const before = errs.length;
    const hh = await boot(pf); watchErrors(hh, name);
    const problems = (hh.w.FishStoreProblems || []);
    await visitAll(hh, name, new Map(), { quiet: true });
    // a normal edit on the good tank must still save and leave the odd record as it was
    let saveOk = null;
    try { openTank(hh, "Good Tank"); await tick(); const t0 = hh.toasts.length; clickSel(hh, '[data-wc="30"]'); await tick(300); saveOk = hh.toasts.slice(t0).join(" | "); } catch (e) { saveOk = "FAILED: " + e.message; }
    const after = P(hh.files[`fishroom/${list}.json`]);
    const kept = after.find((x) => x.summary === item.summary);
    const changed = kept && item.description != null && kept.description !== item.description;
    const row = { name, sync: syncErr ? `sync threw: ${syncErr}` : `${r.status}${notes.length ? ` (${notes.join("; ")})` : ""}`, onPhone, uiErrors: errs.slice(before), save: saveOk, changed };
    per.push(row);
    console.log(`• ${name}\n    sync: ${row.sync.slice(0, 200)} | copied to phone: ${onPhone}\n    screen errors: ${row.uiErrors.length ? row.uiErrors.map((x) => x.slice(0, 160)).join(" || ") : "none"}\n    WC on Good Tank: ${String(saveOk).slice(0, 160)}${changed ? "\n    !! the odd record's text changed after the save" : ""}`);
  }
  // HA answering with items that aren't a list at all
  console.log("\n--- todo/item/list answers that aren't a list ---");
  for (const [label, ans] of [["items is an object", { items: { a: 1 } }], ["items is a string", { items: "abc" }], ["no items key", {}], ["answer is null", null], ["items has a null", { items: [null] }], ["item is a string", { items: ["x"] }]]) {
    const files = {}; const store = new FishStore.Store(FishStore.memoryBackend(files)); await store.load();
    const conn = { async call(m) { if (m.type === "todo/item/list") return ans; return {}; } };
    try { const r = await FishSync.runSync({ conn, store, review: false }); console.log(`  ${label}: ${r.status}${r.plan && r.plan.notes.length ? ` (${r.plan.notes.join("; ")})` : ""}`); }
    catch (e) { console.log(`  ${label}: sync threw "${e.message}" (the app shows: "⚠️ ${e.message} Your phone data still works, and syncs when Home Assistant is back." and the line "can't reach Home Assistant")`); }
  }

  // ===== Part 3: tokens =====
  console.log("\n=== Part 3: where the Home Assistant sign-in goes ===");
  const SECRET = { base: "https://ha.example.invalid", clientId: "x", access: "ACCESS-TOKEN-SECRET", refresh: "REFRESH-TOKEN-SECRET", expiresAt: Date.now() + 3600e3 };
  const hs = await boot({ "fishroom/ha-auth.json": J(SECRET) });
  console.log("  (harness has no SecureStoragePlugin, so this is the fallback path)");
  console.log("  ha-auth.json on disk after start:", hs.files["fishroom/ha-auth.json"] ? (hs.files["fishroom/ha-auth.json"].includes("REFRESH") ? "PLAIN TEXT TOKENS" : "empty") : "(none)");
  // with a secure store
  // backup / exports / problems / feedback
  click(hs, "dataopen", hs.w.document); await tick(200);
  hs.w.dispatchEvent(new hs.w.ErrorEvent("error", { message: "boom with token REFRESH-TOKEN-SECRET" }));
  await tick();
  try { click(hs, "feedback", hs.w.document); } catch (e) {}
  await tick(200);
  const mail = decodeURIComponent(String(hs.w.__lastMailto || ""));
  console.log("  feedback email has the token:", /TOKEN-SECRET/.test(mail) ? "YES (only because an error message held it)" : "no");
  console.log("  feedback email body:\n" + mail.slice(mail.indexOf("body=") + 5).split("\n").map((l) => "    | " + l).join("\n"));
  console.log("  feedback email has the Home Assistant address:", /example\.invalid/.test(mail) ? "yes" : "no");
  click(hs, "back", hs.w.document); await tick();
  click(hs, "moneyopen"); await tick(); click(hs, "moneyexport"); await tick(); if (hs.$("ex_json")) { click(hs, "ex_json"); await tick(300); }
  const exp = Object.entries(hs.files).filter(([k]) => /exports\//.test(k));
  console.log("  exports written:", exp.map(([k]) => k).join(", ") || "(none)", "| any with a token:", exp.some(([, t]) => /TOKEN-SECRET/.test(t)) ? "YES" : "no");
  console.log("\nAll screen errors:", errs.length ? "\n  " + errs.join("\n  ") : "none");
  process.exit(0);
})().catch((e) => { console.log("FATAL", e); process.exit(1); });
