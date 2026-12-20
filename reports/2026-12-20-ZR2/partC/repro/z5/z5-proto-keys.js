// Z5: names that are also built-in JavaScript property names ("__proto__", "constructor", "toString", ...).
// Code that keeps a plain {} keyed by a user's text (a tank, buyer, category, row or plant name) can mix them up with
// the object's built-ins: a hidden total, NaN, a crash, or (with "__proto__") properties written onto Object.prototype,
// which every other object in the app then inherits.
// Part 1 types the names into the app (Add Tank, Added, Sale, Purchase, Supply) and opens every screen.
// Part 2 puts them in the fields a backup or Home Assistant can carry (category, gear, plants, custom water value).
// Part 3 runs the real sync twice with a tank whose id is "constructor" (a tank named "Constructor" gets that id).
// Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node z5-proto-keys.js
const L = require("./lib");
const { tick, set, click, openTank, closeOv, P, J } = L;
const path = require("path");
const KEYS = ["__proto__", "constructor", "toString", "hasOwnProperty", "valueOf", "Constructor"];
const out = [];
const say = (...a) => { const s = a.join(" "); out.push(s); console.log(s); };

async function addTank(h, name) {
  await closeOv(h);
  click(h, "addtankbtn"); await tick();
  set(h, "ed_name", name); click(h, "edsave"); await tick(300);
  if (h.$("ov") && h.$("edcancel")) { click(h, "edcancel"); await tick(); }
}
async function logAdded(h, tank, what, n) {
  await closeOv(h); openTank(h, tank); await tick();
  set(h, "ev", "added", "change"); await tick();
  if (h.$("f_what_sel")) { set(h, "f_what_sel", "__other__", "change"); await tick(); }
  set(h, "f_what", what); if (h.$("f_count")) set(h, "f_count", String(n));
  click(h, "logbtn"); await tick(300);
  for (const id of ["dym_no", "dym_new", "dymnew"]) if (h.$(id)) { click(h, id); await tick(300); }
}
async function sale(h, tank, what, buyer) {
  await closeOv(h); click(h, "saleopen"); await tick();
  const o = [...h.$("sfor").options].find((x) => x.textContent.includes(tank)); if (o) set(h, "sfor", o.value, "change"); await tick();
  if (h.$("swhat_sel")) { set(h, "swhat_sel", "__other__", "change"); await tick(); }
  if (h.$("swhat")) set(h, "swhat", what);
  set(h, "sqty", "1"); set(h, "sprice", "5"); set(h, "sbuyer", buyer); click(h, "ssave"); await tick(400);
  for (const id of ["dym_no", "dym_new"]) if (h.$(id)) { click(h, id); await tick(300); }
}
async function buy(h, tank, what) {
  await closeOv(h); click(h, "buyopen"); await tick();
  if (h.$("bfor")) { const o = [...h.$("bfor").options].find((x) => x.textContent.includes(tank)); if (o) set(h, "bfor", o.value, "change"); await tick(); }
  if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); }
  set(h, "bwhat", what); if (h.$("bqty")) set(h, "bqty", "1"); set(h, "bprice", "7"); click(h, "bsave"); await tick(400);
}
async function supply(h, name) {
  await closeOv(h); click(h, "supadd"); await tick(); set(h, "sp_name", name); set(h, "sp_qty", "2"); click(h, "spsave"); await tick(300);
}
async function screens(h, label) {
  const errs0 = h.errors.length, seen = [];
  const v = async (where, fn) => { try { await fn(); await tick(60); } catch (e) { seen.push(`${where}: ${e.message}`); } };
  await v("main", async () => {});
  const tiles = () => [...h.R().querySelectorAll("[data-open]")];
  for (let i = 0; i < tiles().length; i++) {
    await v(`tank ${i + 1}`, async () => { await closeOv(h); tiles()[i].click(); });
    await v(`tank ${i + 1} edit`, async () => { if (h.$("editbtn")) click(h, "editbtn"); await tick(); if (h.$("edcancel")) click(h, "edcancel"); });
  }
  await v("money", async () => { await closeOv(h); click(h, "moneyopen"); });
  const money = h.$("ov") ? h.$("ov").textContent : "";
  await v("export", async () => { await closeOv(h); click(h, "exportopen"); });
  await v("search", async () => { await closeOv(h); if (h.$("searchbtn")) { click(h, "searchbtn"); await tick(); set(h, "sq", "proto"); } });
  const search = h.$("ov") ? h.$("ov").textContent : "";
  await v("data page", async () => { await closeOv(h); click(h, "dataopen", h.w.document); await tick(150); click(h, "back", h.w.document); });
  return { screenErrors: seen, thrown: h.errors.slice(errs0), money, search };
}

(async () => {
  say("Commit:", require("child_process").execSync("git rev-parse --short HEAD", { cwd: L.ROOT }).toString().trim());
  // ---------- Part 1: typed into the app ----------
  say("\n=== Part 1: names typed into the app ===");
  const h = await L.boot({}, { pro: true });
  for (const k of KEYS) {
    const t0 = h.toasts.length; await addTank(h, `${k}`); say(`Add Tank "${k}": ${h.toasts.slice(t0).join(" | ") || "(no toast)"}`);
  }
  const tanks = P(h.files["fishroom/tanks.json"]).map((x) => ({ summary: x.summary, id: P(x.description).id }));
  say("tanks saved:", J(tanks));
  for (const k of KEYS) {
    const tank = tanks.find((t) => t.summary === k) ? k : null; if (!tank) continue;
    let t0 = h.toasts.length; await logAdded(h, tank, k === "Constructor" ? "Neon" : k, 4); say(`  Added "${k}" x4 on tank "${k}": ${h.toasts.slice(t0).join(" | ") || "(no toast)"}`);
    t0 = h.toasts.length; await sale(h, tank, "Shrimp", k); say(`  Sale on "${k}", buyer "${k}": ${h.toasts.slice(t0).join(" | ") || "(no toast)"}`);
    t0 = h.toasts.length; await buy(h, tank, k); say(`  Purchase "${k}" for "${k}": ${h.toasts.slice(t0).join(" | ") || "(no toast)"}`);
    t0 = h.toasts.length; await supply(h, k); say(`  Supply "${k}": ${h.toasts.slice(t0).join(" | ") || "(no toast)"}`);
  }
  const s1 = await screens(h, "typed");
  const pe = L.protoExtra(h.w);
  say("Object.prototype in the app window gained:", J(pe.objectProto), "| enumerable on {}:", J(pe.enumerableOnPlainObject));
  say("thrown errors:", J(s1.thrown), "| screen errors:", J(s1.screenErrors));
  const moneyLines = s1.money.replace(/\s+/g, " "); say("  Money popup text:", moneyLines.slice(0, 900));
  for (const k of KEYS) say(`  Money popup mentions "${k}":`, moneyLines.includes(k) ? "yes" : "NO");
  say("  Money popup has NaN/undefined/function text:", /NaN|undefined|function |\[native code\]|\[object/.test(moneyLines) ? `YES: ${(moneyLines.match(/.{0,60}(NaN|undefined|function |\[native code\]|\[object).{0,60}/) || [""])[0]}` : "no");
  // the tank tiles: does each row show its count?
  await closeOv(h);
  for (const k of KEYS) { try { await closeOv(h); openTank(h, k); await tick(); const txt = h.$("ov").textContent.replace(/\s+/g, " "); say(`  tank "${k}" popup: ${/NaN|undefined|\[object|native code/.test(txt) ? "ODD TEXT " + (txt.match(/.{0,50}(NaN|undefined|\[object|native code).{0,50}/) || [""])[0] : "ok"} | livestock line: ${(txt.match(/(Livestock|Neon|proto|constructor|toString|valueOf|hasOwnProperty)[^·]{0,60}/i) || [""])[0].slice(0, 90)}`); } catch (e) { say(`  tank "${k}" popup: ${e.message}`); } }
  // export / backup round-trip with these names
  await closeOv(h); click(h, "exportopen"); await tick(); if (h.$("ex_json")) { click(h, "ex_json"); await tick(300); }
  const bk = Object.entries(h.files).find(([k]) => /exports\/siphon-backup/.test(k));
  say("backup exported:", bk ? `${bk[0]} (${bk[1].length} chars)` : "none");

  // ---------- Part 2: fields a backup or Home Assistant carries ----------
  say("\n=== Part 2: the same names in backup / Home Assistant fields (category, gear, plants, water value, food) ===");
  const now = Date.now();
  const tank = { id: "t1", name: "Main 40", group: "Fish", wcDays: 7, volume: 40, volumeUnit: "gal",
    livestock: KEYS.map((k, i) => ({ name: `${k}`, count: 3 + i })),
    equipmentList: KEYS.map((k) => ({ name: k, kind: "canister", every: 30 })),
    plants2: KEYS.map((k, i) => ({ id: `p${i}`, name: k, cells: ["mc"], tags: [] })),
    waterParams: [{ k: "c___proto__", lo: 1, hi: 2, n: "__proto__", u: "ppm" }, { k: "c_constructor", lo: 1, hi: 2, n: "constructor", u: "ppm" }],
    doses: KEYS.map((k) => ({ what: k, amount: 1, unit: "ml" })), food: "__proto__", updated: now, v: 1 };
  const logs = [];
  KEYS.forEach((k, i) => {
    logs.push({ id: `l${i}a`, tankId: "t1", type: "expense", date: "2026-12-01", sortKey: 1796112000000 + i, what: k, price: 3, cat: k, updated: now, v: 1 });
    logs.push({ id: `l${i}b`, tankId: "t1", type: "sale", date: "2026-12-02", sortKey: 1796198400000 + i, what: k, count: 1, price: 5, buyer: k, cat: k, updated: now, v: 1 });
    logs.push({ id: `l${i}c`, tankId: "t1", type: "test", date: "2026-12-03", sortKey: 1796284800000 + i, [`p_c___proto__`]: 1.5, p_c_constructor: 3, updated: now, v: 1 });
    logs.push({ id: `l${i}d`, tankId: "t1", type: "trim", date: "2026-12-04", sortKey: 1796371200000 + i, what: k, plantIds: [`p${i}`], updated: now, v: 1 });
    logs.push({ id: `l${i}e`, tankId: "t1", type: "filter", date: "2026-12-05", sortKey: 1796457600000 + i, what: k, updated: now, v: 1 });
    logs.push({ id: `l${i}f`, tankId: "t1", type: "dose", date: "2026-12-06", sortKey: 1796544000000 + i, what: k, amount: 1, unit: "ml", updated: now, v: 1 });
  });
  const files = {
    "fishroom/tanks.json": J([{ uid: "u1", summary: "Main 40", status: "needs_action", description: J(tank) }]),
    "fishroom/log.json": J(logs.map((d, i) => ({ uid: `ul${i}`, summary: `${d.date} · Main 40 · ${d.type}`, status: "needs_action", description: J(d) }))),
    "fishroom/supplies.json": J(KEYS.map((k, i) => ({ uid: `us${i}`, summary: k, status: "needs_action", description: J({ id: `s${i}`, qty: 1, low: 2, unit: k, updated: now, v: 1 }) }))),
  };
  const h2 = await L.boot(files, { pro: true });
  const s2 = await screens(h2, "fields");
  await closeOv(h2); openTank(h2, "Main 40"); await tick(); const pop = h2.$("ov").textContent.replace(/\s+/g, " ");
  const pe2 = L.protoExtra(h2.w);
  say("Object.prototype gained:", J(pe2.objectProto), "| enumerable on {}:", J(pe2.enumerableOnPlainObject));
  say("thrown errors:", J(s2.thrown), "| screen errors:", J(s2.screenErrors));
  const m2 = s2.money.replace(/\s+/g, " ");
  const cats = (m2.split("Spending By Category")[1] || "").split("Every Purchase")[0];
  say("  Money 'Spending By Category' section:", cats.slice(0, 400));
  const buyers = (m2.split("Buyers")[1] || "").slice(0, 400);
  say("  Money 'Buyers' section:", buyers);
  for (const k of KEYS) say(`  category "${k}" listed:`, cats.includes(k) ? "yes" : "NO", `| buyer "${k}" listed:`, buyers.includes(k) ? "yes" : "NO");
  say("  tank popup odd text:", (pop.match(/.{0,60}(NaN|undefined|\[object|native code|function ).{0,60}/g) || []).slice(0, 6).join(" ‖ ") || "none");
  for (const k of KEYS) say(`  tank popup mentions livestock/gear/plant "${k}":`, (pop.split(k).length - 1) + " times");
  // the CSVs
  await closeOv(h2); click(h2, "exportopen"); await tick();
  for (const id of ["ex_log", "ex_money"]) if (h2.$(id)) { click(h2, id); await tick(300); }
  const csv = Object.entries(h2.files).filter(([k]) => /\.csv$/.test(k));
  for (const [k, t] of csv) say(`  ${k}: ${t.split("\n").length} lines; odd cells:`, (t.match(/.{0,30}(NaN|undefined|\[object|native code).{0,30}/g) || []).slice(0, 3).join(" ‖ ") || "none");

  // ---------- Part 3: a tank whose id is "constructor", through the real sync ----------
  say("\n=== Part 3: sync with a tank whose id is \"constructor\" ===");
  const FishStore = require(path.join(L.ROOT, "app/www/store.js")), FishSync = require(path.join(L.ROOT, "app/www/sync.js"));
  const ha = { tanks: [], log: [], supplies: [], deleted: [] };
  const conn = { async call(m) { if (m.type === "todo/item/list") { const l = Object.entries(FishSync.ENTITY).find(([, e]) => e === m.entity_id)[0]; return { items: ha[l].map((x) => ({ ...x })) }; } if (m.type === "call_service") { const l = Object.entries(FishSync.ENTITY).find(([, e]) => e === m.target.entity_id)[0]; const d = m.service_data; if (m.service === "add_item") ha[l].push({ uid: "h" + Math.random().toString(36).slice(2), summary: d.item, status: "needs_action", description: d.description }); else if (m.service === "update_item") { const i = ha[l].findIndex((x) => x.uid === d.item); if (i >= 0) ha[l][i] = { ...ha[l][i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; } else if (m.service === "remove_item") ha[l] = ha[l].filter((x) => ![].concat(d.item).includes(x.uid)); return {}; } return {}; } };
  const mem = {}; const store = new FishStore.Store(FishStore.memoryBackend(mem)); await store.load();
  const mk = (id, name, extra = {}) => ({ summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 5 }], updated: Date.now(), v: 1, ...extra }) });
  await store.applyOps([{ op: "add", list: "tanks", ...mk("constructor", "Constructor") }, { op: "add", list: "tanks", ...mk("plain", "Plain") }]);
  let r = await FishSync.runSync({ conn, store, review: false });
  say("sync 1:", r.status, "| HA tanks:", ha.tanks.map((x) => x.summary).join(", "), "| left:", J(r.left));
  const st = mem[FishSync.STATE_FILE] ? P(mem[FishSync.STATE_FILE]) : null;
  const baseIds = st && st.base && st.base.lists ? Object.keys(st.base.lists.tanks || {}) : null;
  say("ids kept in the sync memory (base):", J(baseIds), st ? "" : "(no state file)");
  // edit "Constructor" on the phone and, older, in HA: the phone's edit should win and HA should get it
  const editPhone = async (id, name, wc) => { const it = store.lists.tanks.find((x) => P(x.description).id === id); const d = P(it.description); d.wcDays = wc; d.updated = Date.now(); await store.applyOps([{ op: "update", list: "tanks", uid: it.uid, description: J(d) }]); };
  const hi = ha.tanks.find((x) => P(x.description).id === "constructor"); { const d = P(hi.description); d.notes = "edited in HA"; d.updated = Date.now() - 60000; hi.description = J(d); }
  await editPhone("constructor", "Constructor", 3);
  const hp = ha.tanks.find((x) => P(x.description).id === "plain"); { const d = P(hp.description); d.notes = "edited in HA"; d.updated = Date.now() - 60000; hp.description = J(d); }
  await editPhone("plain", "Plain", 3);
  r = await FishSync.runSync({ conn, store, review: false });
  const show = (id) => { const p = P(store.lists.tanks.find((x) => P(x.description).id === id).description), q = P(ha.tanks.find((x) => P(x.description).id === id).description); return `phone wcDays ${p.wcDays} notes ${J(p.notes)} | HA wcDays ${q.wcDays} notes ${J(q.notes)}`; };
  say("sync 2 (both sides edited, phone newer):", r.status, "| conflicts:", r.counts && r.counts.conflicts, "| left:", J(r.left));
  say("  Plain:      ", show("plain"));
  say("  Constructor:", show("constructor"));
  require("fs").mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
  require("fs").writeFileSync(path.join(__dirname, "..", "..", "out", "z5-proto-keys.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.log("FATAL", e && e.stack || e); process.exit(1); });
