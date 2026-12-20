// Z5: untrusted input, timed. Every case is timed; anything over 5 s is a hang (the campaign rule).
// A. Backup files through the real app (Backup & Phone Data → Paste → Import / Replace Everything), then the main page and
//    the first tank: malformed, huge, deep nesting, prototype keys, wrong types, odd photos.
// B. Home Assistant list contents written by someone else, through the real sync (FishSync.runSync) into a real FishStore,
//    then the app opened on that phone data.
// C. Text the user pastes or types: the old Plants note reader, Search, "Did You Mean" name matching.
// Run: REPO=<checkout> NODE_PATH=<checkout>/node_modules node z5-untrusted.js   (ONLY=A|B|C to run one part)
const L = require("./lib");
const path = require("path"), fs = require("fs");
const { tick, set, click, closeOv, P, J } = L;
const FishStore = require(path.join(L.ROOT, "app/www/store.js")), FishSync = require(path.join(L.ROOT, "app/www/sync.js"));
const ONLY = process.env.ONLY || "";
const lines = [];
const say = (...a) => { const s = a.join(" "); lines.push(s); console.log(s); };
const HANG_MS = 5000;
const ms = (t0) => Date.now() - t0;
const now = Date.now();
const tankRec = (id, name, extra = {}) => ({ uid: `u-${id}`, summary: name, status: "needs_action", description: J({ id, name, group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 5 }], updated: now, v: 1, ...extra }) });
const logRec = (id, tankId, extra = {}) => ({ uid: `ul-${id}`, summary: `2026-12-01 · ${tankId} · Note`, status: "needs_action", description: J({ id, tankId, type: "note", date: "2026-12-01", sortKey: 1796112000000, note: "x", updated: now, v: 1, ...extra }) });
const doc = (lists, extra = {}) => ({ format: "fish-room-backup", version: 1, exported: "2026-12-19T00:00:00Z", lists: { tanks: [], log: [], supplies: [], deleted: [], ...lists }, ...extra });
const deep = (n, open = "[", close = "]") => open.repeat(n) + close.repeat(n);
const deepObj = (n) => '{"a":'.repeat(n) + "1" + "}".repeat(n);
const MARK = (k) => `<img src=x data-z5="${k}" onerror="window.__z5hit='${k}'"><script>window.__z5hit='${k}s'</script>`;

// ---------------- A. backup files ----------------
function backupCases() {
  const c = [];
  const T = (name, text) => c.push({ name, text });
  T("empty text", "");
  T("whitespace and BOM", "\uFEFF   \n ");
  T("not JSON", "hello <b>there</b>");
  T("truncated Siphon backup", J(doc({ tanks: [tankRec("a", "A")] })).slice(0, 80));
  T("JSON null", "null"); T("JSON number", "42"); T("JSON string", '"fish-room-backup"'); T("JSON array", "[1,2,3]");
  T("format wrong type", J({ format: 1, version: 1, lists: {} }));
  T("version a string", J({ ...doc({ tanks: [tankRec("a", "A")] }), version: "1" }));
  T("version 1e308", J({ ...doc({ tanks: [tankRec("a", "A")] }), version: 1e308 }));
  T("lists is a string", J({ ...doc({}), lists: "tanks" }));
  T("tanks is an object", J({ ...doc({}), lists: { tanks: { a: 1 } } }));
  T("items of every wrong kind", J(doc({ tanks: [null, 1, "x", [], {}, { summary: 5, description: "{}" }, { summary: "S", description: 7 }, { summary: "S2", description: "[1]" }, { summary: "S3", description: "null" }, tankRec("ok", "Good Tank")], log: [null, "x", logRec("l1", "ok", { date: "2026-02-30" }), logRec("l2", "ok", { date: 20261201 }), logRec("l3", "ok")] })));
  T("wrong-typed fields", J(doc({ tanks: [tankRec("w", "Wrong Types", { livestock: "lots", equipmentList: { a: 1 }, waterParams: [1, null, { k: 5 }], doses: "x", wcDays: "often", feedDays: -5, volume: { a: 1 }, plants2: "x", fastDays: 7, name: 12345, archived: "yes", group: ["a"] })], log: [logRec("w1", "w", { type: "sale", count: "1e400", price: "free", buyer: 7, what: { a: 1 }, note: ["n"], sortKey: "abc", pct: 1e9 })], supplies: [{ uid: "s", summary: "Sup", description: J({ id: "s1", qty: "lots", low: { a: 1 }, expires: 20261201 }) }] })));
  T("prototype keys everywhere", `{"format":"fish-room-backup","version":1,"__proto__":{"polluted":"doc"},"constructor":{"prototype":{"polluted":"ctor"}},"lists":{"__proto__":{"polluted":"lists"},"tanks":[{"summary":"Proto Tank","status":"needs_action","__proto__":{"polluted":"item"},"description":${J(J({ id: "pt", name: "Proto Tank", group: "Fish", livestock: [{ name: "Neon", count: 2 }], updated: now, v: 1 }).replace('{"id"', '{"__proto__":{"polluted":"desc","n":5,"last":"2026-12-01","base":{"n":99}},"constructor":{"prototype":{"polluted":"desc-ctor"}},"id"'))}}],"log":[],"supplies":[],"deleted":[]}}`);
  T("HTML and script in every text", J(doc({ tanks: [tankRec("x", `Tank ${MARK("tankname")}`, { notes: MARK("notes"), food: MARK("food"), group: MARK("group"), line: MARK("line"), livestock: [{ name: MARK("row"), count: 2 }], equipmentList: [{ name: MARK("gear"), kind: "canister", every: 30 }], doses: [{ what: MARK("dose"), amount: 1, unit: MARK("unit") }], plants2: [{ id: "p1", name: MARK("plant"), cells: ["mc"], tags: [MARK("tag")], note: MARK("pnote") }], plants: MARK("oldnote") })], log: [logRec("x1", "x", { type: "sale", what: MARK("what"), buyer: MARK("buyer"), cat: MARK("cat"), price: 3, count: 1, note: MARK("lognote") })], supplies: [{ uid: "s", summary: MARK("supply"), description: J({ id: "s1", qty: 1, unit: MARK("supunit"), note: MARK("supnote") }) }] })));
  T("odd unicode (lone surrogates, RTL override, NUL, zero-width)", J(doc({ tanks: [tankRec("u", "\uD800 Tank \u202Egninrac\u202C \u0000 \u200B\u200B")], log: [logRec("u1", "u", { note: "\uDFFF\u0000\u2028\u2029" })] })));
  T("blank-looking names (zero-width only)", J(doc({ tanks: [tankRec("z", "\u200B\u200C\u200D\uFEFF")] })));
  T("deep nesting in a field (100,000 levels)", J(doc({ tanks: [tankRec("d", "Deep Field")] })).replace('"lists"', `"extra":${deep(100000)},"lists"`));
  T("deep nesting inside a record (10,000 levels)", J(doc({ tanks: [{ uid: "u", summary: "Deep Rec", status: "needs_action", description: `{"id":"d1","name":"Deep Rec","group":"Fish","junk":${deep(10000)}}` }] })));
  T("deep nesting inside a record (100,000 levels)", J(doc({ tanks: [{ uid: "u", summary: "Deep Rec", status: "needs_action", description: `{"id":"d1","name":"Deep Rec","group":"Fish","junk":${deepObj(100000)}}` }] })));
  T("whole file is 1,000,000 nested arrays", deep(1000000));
  T("one 10 MB tank name", J(doc({ tanks: [tankRec("big", "N".repeat(10e6))] })));
  T("one 30 MB notes field", J(doc({ tanks: [tankRec("big2", "Big Notes", { notes: "lorem ipsum ".repeat(2.5e6) })] })));
  T("10,000 livestock rows in one tank", J(doc({ tanks: [tankRec("rows", "Many Rows", { livestock: Array.from({ length: 10000 }, (_, i) => ({ name: `Fish ${i}`, count: i % 50 })) })] })));
  T("20,000 tanks", J(doc({ tanks: Array.from({ length: 20000 }, (_, i) => tankRec(`t${i}`, `Tank ${i}`)) })));
  T("100,000 log entries on one tank", J(doc({ tanks: [tankRec("one", "One Tank")], log: Array.from({ length: 100000 }, (_, i) => logRec(`l${i}`, "one", { sortKey: 1796112000000 + i })) })));
  T("100,000 duplicate ids", J(doc({ tanks: [tankRec("dup", "Dup Tank")], log: Array.from({ length: 100000 }, () => logRec("same", "dup")) })));
  const png = "data:image/png;base64," + Buffer.from("not really a png").toString("base64");
  T("odd photos", J(doc({ tanks: [tankRec("ph", "Photo Tank")] }, { photos: [
    { key: "tank:ph", at: now, data: 'data:image/png;base64,AAAA"><img src=x onerror=alert(1)>' }, { key: "tank:ph", at: now, data: "data:image/svg+xml;base64," + Buffer.from('<svg onload="alert(1)"/>').toString("base64") },
    { key: "tank:ph", at: now, data: "javascript:alert(1)" }, { key: '"><b data-z5="phkey">', at: now, data: png }, { key: "tank:../../x", at: now, data: png }, { key: "tank:ph", at: "soon", data: png },
    { key: "tank:ph", at: now, data: png }, ...Array.from({ length: 300 }, (_, i) => ({ key: `tank:ph`, at: now + i, data: png })), { key: "tank:ph", at: now, data: "data:image/png;base64," + "A".repeat(30e6) } ] })));
  return c;
}

async function importViaApp(text) {
  const h = await L.boot({}, { pro: true });
  const res = { };
  const t0 = Date.now();
  try {
    click(h, "dataopen", h.w.document); await tick(50); click(h, "pasteopen", h.w.document);
    h.$a("pastetext").value = text; click(h, "pastego", h.w.document); await tick(50);
    res.checkMs = ms(t0);
    res.preview = h.$a("preview").classList.contains("hidden") ? null : h.$a("p_detail").textContent.slice(0, 220);
    res.msg = h.$a("msg").classList.contains("hidden") ? "" : h.$a("msg").textContent.slice(0, 220);
    if (res.preview != null) {
      const t1 = Date.now(); click(h, "pgo", h.w.document);
      for (let i = 0; i < 600 && h.$a("pgo").disabled; i++) await tick(50);
      await tick(100);
      res.importMs = ms(t1);
      res.after = h.$a("msg").textContent.slice(0, 220);
      const t2 = Date.now(); click(h, "back", h.w.document); await tick(50);
      const tile = h.R().querySelector("[data-open]"); if (tile) tile.click(); await tick(50);
      res.renderMs = ms(t2);
      res.tiles = h.R().querySelectorAll("[data-open]").length;
      res.popup = h.$("ov") ? h.$("ov").textContent.replace(/\s+/g, " ").slice(0, 120) : "(no tank popup)";
    }
  } catch (e) { res.threw = e.message.slice(0, 200); }
  res.totalMs = ms(t0);
  res.errors = h.errors.slice(0, 3).map((x) => x.slice(0, 160));
  res.live = L.liveMarkup(h);
  res.hit = h.w.__z5hit || null;
  res.proto = L.protoExtra(h.w).objectProto;
  res.out = L.outsideRefs(h);
  res.toasts = h.toasts.slice(-2).map((x) => x.slice(0, 160));
  return res;
}

async function partA() {
  say("\n=== A. Backup files (Paste → Import, then main page + first tank) ===");
  for (const c of backupCases()) {
    const t0 = Date.now(); let parsed, perr = null;
    try { parsed = FishStore.parseBackup(c.text); } catch (e) { perr = e.message; }
    const parseMs = ms(t0);
    const r = await importViaApp(c.text);
    const worst = Math.max(r.checkMs || 0, r.importMs || 0, r.renderMs || 0);
    const flag = worst > HANG_MS ? "HANG" : r.errors.length || r.threw ? "ERROR" : r.live.length || r.hit ? "INJECTED" : r.proto.length ? "PROTO" : r.out.length ? "OUTSIDE" : "ok";
    say(`• [${flag}] ${c.name} (${(c.text.length / 1e6).toFixed(c.text.length > 1e5 ? 1 : 3)} MB)`);
    say(`    parseBackup ${parseMs} ms${perr ? ` THREW: ${perr.slice(0, 120)}` : parsed ? ` → ${parsed.ok ? `ok, ${J(parsed.counts)}${parsed.skipped.length ? `, ${parsed.skipped.length} skipped` : ""}${parsed.photos && parsed.photos.length ? `, ${parsed.photos.length} photos` : ""}` : `refused: ${parsed.error}`}` : ""}`);
    say(`    app: check ${r.checkMs} ms${r.importMs != null ? ` · import ${r.importMs} ms · main page + tank ${r.renderMs} ms (${r.tiles} tiles)` : ""} · total ${r.totalMs} ms`);
    if (r.msg) say(`    message: ${r.msg}`);
    if (r.preview) say(`    preview: ${r.preview}`);
    if (r.after) say(`    after import: ${r.after}`);
    if (r.popup && r.importMs != null) say(`    tank popup: ${r.popup}`);
    if (r.threw) say(`    harness step failed: ${r.threw}`);
    if (r.errors.length) say(`    page errors: ${r.errors.join(" | ")}`);
    if (r.live.length || r.hit) say(`    LIVE MARKUP: ${r.live.join(", ")} hit=${r.hit}`);
    if (r.proto.length) say(`    Object.prototype gained: ${J(r.proto)}`);
    if (r.out.length) say(`    outside references: ${r.out.join(", ")}`);
    if (r.toasts.length) say(`    last toasts: ${r.toasts.join(" | ")}`);
    if (global.gc) global.gc();
  }
  say(`  Node's own Object.prototype after all parses: ${J(L.protoExtra({ Object, eval: (x) => eval(x) }).objectProto)}`);
}

// ---------------- B. Home Assistant lists written by someone else ----------------
function fakeHA(ha) {
  return { async call(m) {
    if (m.type === "todo/item/list") { const l = Object.entries(FishSync.ENTITY).find(([, e]) => e === m.entity_id)[0]; return { items: ha[l] }; }
    if (m.type === "call_service") { const l = Object.entries(FishSync.ENTITY).find(([, e]) => e === m.target.entity_id)[0]; const d = m.service_data;
      if (m.service === "add_item") ha[l].push({ uid: "h" + Math.random().toString(36).slice(2), summary: d.item, status: "needs_action", description: d.description });
      else if (m.service === "update_item") { const i = ha[l].findIndex((x) => x.uid === d.item); if (i >= 0) ha[l][i] = { ...ha[l][i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
      else if (m.service === "remove_item") ha[l] = ha[l].filter((x) => ![].concat(d.item).includes(x.uid));
      return {}; }
    return {}; } };
}
async function partB() {
  say("\n=== B. Home Assistant list contents (real sync into the phone, then the app opened on it) ===");
  const good = () => ({ tanks: [{ uid: "hg", summary: "Good Tank", status: "needs_action", description: J({ id: "good", name: "Good Tank", group: "Fish", wcDays: 7, livestock: [{ name: "Neon", count: 5 }], updated: now, v: 1 }) }], log: [], supplies: [], deleted: [] });
  const cases = [
    ["prototype keys in a tank's description", (ha) => ha.tanks.push({ uid: "hp", summary: "Proto", status: "needs_action", description: '{"__proto__":{"polluted":1,"n":7,"base":{"n":9}},"constructor":{"prototype":{"polluted":2}},"id":"proto","name":"Proto","group":"Fish","livestock":[{"name":"Neon","count":3,"__proto__":{"count":99}}],"updated":1,"v":1}' })],
    ["a tank whose id is \"constructor\", a log entry whose id is \"__proto__\"", (ha) => { ha.tanks.push({ uid: "hc", summary: "Constructor", status: "needs_action", description: J({ id: "constructor", name: "Constructor", group: "Fish", livestock: [{ name: "Neon", count: 2 }], updated: now, v: 1 }) }); ha.log.push({ uid: "hl", summary: "x", status: "needs_action", description: '{"id":"__proto__","tankId":"good","type":"note","date":"2026-12-01","note":"proto id","updated":1,"v":1}' }); }],
    ["a deletion record for \"constructor\" / \"toString\"", (ha) => { ha.deleted.push({ uid: "hd1", summary: "constructor", status: "needs_action", description: J({ id: "constructor", list: "tanks", deleted: now, v: 1 }) }, { uid: "hd2", summary: "toString", status: "needs_action", description: J({ id: "toString", list: "log", deleted: now, v: 1 }) }); }],
    ["HTML and script in every text", (ha) => { ha.tanks.push({ uid: "hx", summary: `X ${MARK("hatank")}`, status: "needs_action", description: J({ id: "x", name: `X ${MARK("hatank")}`, group: MARK("hagroup"), notes: MARK("hanotes"), livestock: [{ name: MARK("harow"), count: 2 }], plants: MARK("haplantnote"), updated: now, v: 1 }) }); ha.log.push({ uid: "hxl", summary: MARK("hasum"), status: "needs_action", description: J({ id: "hxl", tankId: "x", type: "sale", what: MARK("hawhat"), buyer: MARK("habuyer"), price: 2, count: 1, date: "2026-12-01", source: "ha", updated: now, v: 1 }) }); }],
    ["deep nesting in a tank (10,000 levels)", (ha) => ha.tanks.push({ uid: "hdeep", summary: "Deep", status: "needs_action", description: `{"id":"deep","name":"Deep","group":"Fish","junk":${deep(10000)},"updated":1,"v":1}` })],
    ["deep nesting in a tank (100,000 levels)", (ha) => ha.tanks.push({ uid: "hdeep", summary: "Deep", status: "needs_action", description: `{"id":"deep","name":"Deep","group":"Fish","junk":${deepObj(100000)},"updated":1,"v":1}` })],
    ["a 5 MB description", (ha) => ha.tanks.push({ uid: "hbig", summary: "Big", status: "needs_action", description: J({ id: "big", name: "Big", group: "Fish", notes: "z".repeat(5e6), updated: now, v: 1 }) })],
    ["5,000 voice entries (source ha) with long and odd names", (ha) => { for (let i = 0; i < 5000; i++) ha.log.push({ uid: `hv${i}`, summary: `voice ${i}`, status: "needs_action", description: J({ id: `ha-${i}`, tankId: "good", type: ["added", "loss", "sale", "count"][i % 4], what: i % 7 ? "neon" : `${"(".repeat(50)}.*+?${"[".repeat(50)} ${"x".repeat(2000)}`, count: (i % 5) + 1, date: `2026-${String((i % 11) + 1).padStart(2, "0")}-15`, sortKey: 1790000000000 + i, source: "ha", updated: now, v: 1 }) }); }],
    ["20,000 junk items in the log", (ha) => { for (let i = 0; i < 20000; i++) ha.log.push({ uid: `hj${i}`, summary: `j${i}`, status: i % 3 ? "needs_action" : "completed", description: i % 2 ? "not json" : J({ id: `j${i}`, tankId: "good", type: "note", date: "2026-12-01", note: "j", updated: now, v: 1 }) }); }],
  ];
  for (const [name, add] of cases) {
    const ha = good(); add(ha);
    const mem = {}; const store = new FishStore.Store(FishStore.memoryBackend(mem)); await store.load();
    const t0 = Date.now(); let r = null, err = null;
    try { r = await FishSync.runSync({ conn: fakeHA(ha), store, review: false }); } catch (e) { err = e; }
    const syncMs = ms(t0);
    let r2 = null, err2 = null; const t2 = Date.now();
    try { r2 = await FishSync.runSync({ conn: fakeHA(ha), store, review: false }); } catch (e) { err2 = e; }
    const sync2Ms = ms(t2);
    const pf = {}; for (const k of ["tanks", "log", "supplies", "deleted"]) pf[`fishroom/${k}.json`] = J(store.lists[k]);
    const tb = Date.now(); const h = await L.boot(pf, { pro: true }); const bootMs = ms(tb);
    const tt = Date.now(); let popup = "";
    try { for (const tile of [...h.R().querySelectorAll("[data-open]")]) { await closeOv(h); tile.click(); await tick(30); popup += (h.$("ov") ? h.$("ov").textContent.replace(/\s+/g, " ").slice(0, 60) : "") + " ‖ "; } await closeOv(h); click(h, "moneyopen"); await tick(30); } catch (e) { popup += "step failed: " + e.message; }
    const openMs = ms(tt);
    // a normal save still works
    let save = "";
    try { await closeOv(h); L.openTank(h, "Good Tank"); await tick(); const n0 = h.toasts.length; L.clickSel(h, '[data-wc="30"]'); await tick(300); save = h.toasts.slice(n0).join(" | "); } catch (e) { save = "FAILED " + e.message; }
    const worst = Math.max(syncMs, sync2Ms, bootMs, openMs);
    const flag = worst > HANG_MS ? "HANG" : err || err2 ? "SYNC FAILS" : h.errors.length ? "ERROR" : L.liveMarkup(h).length || h.w.__z5hit ? "INJECTED" : L.protoExtra(h.w).objectProto.length ? "PROTO" : "ok";
    say(`• [${flag}] ${name}`);
    say(`    sync 1: ${syncMs} ms ${err ? `THREW "${err.message.slice(0, 120)}" (code ${err.code || "-"})` : `${r.status}${r.plan && r.plan.notes.length ? ` · left alone: ${r.plan.notes.join("; ").slice(0, 160)}` : ""}${r.plan && r.plan.cleaned && r.plan.cleaned.length ? ` · cleaned: ${r.plan.cleaned.join("; ").slice(0, 160)}` : ""}`}`);
    say(`    sync 2: ${sync2Ms} ms ${err2 ? `THREW "${err2.message.slice(0, 120)}"` : `${r2.status}, left ${J(r2.left)}`}`);
    say(`    phone: ${store.lists.tanks.length} tanks, ${store.lists.log.length} log · app boot ${bootMs} ms · every tank + Money ${openMs} ms · WC on Good Tank: ${save.slice(0, 100)}`);
    if (h.errors.length) say(`    page errors: ${h.errors.slice(0, 3).join(" | ").slice(0, 300)}`);
    const lm = L.liveMarkup(h); if (lm.length || h.w.__z5hit) say(`    LIVE MARKUP: ${lm.join(", ")} ${h.w.__z5hit || ""}`);
    const pe = L.protoExtra(h.w).objectProto; if (pe.length) say(`    Object.prototype gained: ${J(pe)}`);
    if (/Can't Show|NaN|undefined|\[object/.test(popup)) say(`    odd: ${(popup.match(/.{0,50}(Can't Show|NaN|undefined|\[object).{0,40}/) || [""])[0]}`);
  }
}

// ---------------- C. pasted / typed text ----------------
async function partC() {
  say("\n=== C. Text pasted or typed (Plants note reader, Search, Did You Mean) ===");
  const h = await L.boot({}, { pro: true });
  const src = L.read("cards/animal-room-cards.js"); const i = src.lastIndexOf("})();");
  h.w.eval(src.slice(0, i).replace(/window\.customCards\.push\(/, "(").replace(/customElements\.define\(/g, "(()=>0)(") + "window.__z5pn = parsePlantNote;\n})();");
  const pn = h.w.__z5pn, nm = h.w.ARC.nameMatch;
  const timeIt = (label, fn) => { const t0 = Date.now(); let r; try { r = fn(); } catch (e) { r = "THREW " + e.message; } const t = ms(t0); say(`  [${t > HANG_MS ? "HANG" : "ok"}] ${label}: ${t} ms${r != null ? ` → ${String(r).slice(0, 60)}` : ""}`); return t; };
  const N = 400000;
  for (const [label, s] of [["dots after capitals 'A.A.A.'", "A.".repeat(N / 2)], ["'Rotala sp.' repeated", "Rotala sp.".repeat(N / 10)], ["open parens", "(".repeat(N)], ["'(a ' on one line", "(a ".repeat(N / 3)], ["slashes 'a/a/'", "a/".repeat(N / 2)], ["'x and x and'", "x and ".repeat(N / 6)], ["unclosed ( then remarks", "(needs trim every week, ".repeat(N / 24)], ["numbered list 1. 2. 3.", Array.from({ length: N / 6 }, (_, k) => `${(k % 99) + 1}. a `).join("")], ["one long word", "x".repeat(N)], ["emoji and marks", "🐟\uFE0F\u200D".repeat(N / 4)]])
    timeIt(`Plants note reader, ${label} (${(s.length / 1000).toFixed(0)}k chars)`, () => pn(s).length + " plants");
  // nameMatch: a typed name against a tank's rows (Added / Sale / Purchase "Did You Mean")
  const rows200 = Array.from({ length: 50 }, (_, k) => `Row ${k} ${"q".repeat(190)}`);
  timeIt("Did You Mean: a 100,000-character typed name vs 50 rows of 200 characters", () => J(nm("w".repeat(100000), rows200)));
  timeIt("Did You Mean: a 5,000-character typed name vs a 5,000-character row (rows from Edit Tank have no length limit)", () => J(nm("a".repeat(5000), ["b".repeat(5000)])));
  timeIt("Did You Mean: 20,000 vs 20,000 characters", () => J(nm("a".repeat(20000), ["b".repeat(20000)])));
  // Edit Tank: does a typed row / tank name have a length limit?
  click(h, "addtankbtn"); await tick(); set(h, "ed_name", "Long Rows"); click(h, "edsave"); await tick(300); await closeOv(h);
  L.openTank(h, "Long Rows"); await tick(); click(h, "editbtn"); await tick();
  const add = h.R().querySelector('[data-addrow="ls"]') || h.R().querySelector('[data-addrow="livestock"]'); if (add) { add.click(); await tick(); }
  const row = [...h.R().querySelectorAll('[data-row="ls"], [data-row="livestock"]')].pop();
  let typed = "";
  if (row) { row.querySelector(".r-name").value = "L".repeat(50000); const c = row.querySelector(".r-count") || row.querySelector(".r-n"); if (c) c.value = "3"; const t0 = Date.now(); click(h, "edsave"); await tick(400); typed = `saved in ${ms(t0)} ms: ${h.toasts.slice(-1)[0].slice(0, 80)}`; }
  const saved = P(h.files["fishroom/tanks.json"]).map((x) => P(x.description)).find((t) => t.name === "Long Rows");
  say(`  Edit Tank, a 50,000-character livestock name: ${typed || "(no row editor found)"} · stored name length: ${saved && saved.livestock && saved.livestock[0] ? saved.livestock[0].name.length : "none"}`);
  await closeOv(h);
  if (saved && saved.livestock && saved.livestock[0]) {
    L.openTank(h, "Long Rows"); await tick(); set(h, "ev", "added", "change"); await tick();
    if (h.$("f_what_sel")) { set(h, "f_what_sel", "__other__", "change"); await tick(); }
    set(h, "f_what", "M".repeat(50000)); if (h.$("f_count")) set(h, "f_count", "1");
    const t0 = Date.now(); click(h, "logbtn"); await tick(300); const t = ms(t0);
    say(`  [${t > HANG_MS ? "HANG" : "ok"}] Log Added with a 50,000-character What on that tank (Did You Mean runs): ${t} ms · ${h.toasts.slice(-1)[0].slice(0, 100)}`);
  }
  // Search with a long query, and on a tank whose old Plants note is 400k characters (Search reads every tank's note)
  await closeOv(h);
  const big = { "fishroom/tanks.json": J([tankRec("n", "Noted", { plants: "Rotala sp., Ludwigia (needs trim, ".repeat(12000) })]) };
  const h2 = await L.boot(big, { pro: true });
  let t0 = Date.now(); click(h2, "searchbtn"); await tick(20); set(h2, "sq", "rot"); await tick(50); let t = ms(t0);
  say(`  [${t > HANG_MS ? "HANG" : "ok"}] Search "rot" with one tank's 400k-character Plants note: ${t} ms`);
  t0 = Date.now(); set(h2, "sq", "q".repeat(100000)); await tick(50); t = ms(t0);
  say(`  [${t > HANG_MS ? "HANG" : "ok"}] Search with a 100,000-character query: ${t} ms`);
  await closeOv(h2); t0 = Date.now(); L.openTank(h2, "Noted"); await tick(50); click(h2, "editbtn"); await tick(50); t = ms(t0);
  say(`  [${t > HANG_MS ? "HANG" : "ok"}] Open the tank and Edit Tank (the note's plant review): ${t} ms · ${(h2.R().textContent.match(/Found \d+ Plants? In Your Notes[^.]*/) || ["(no review line)"])[0]}`);
  say(`  page errors: ${J(h.errors.concat(h2.errors).slice(0, 3))}`);
}

(async () => {
  say("Commit:", require("child_process").execSync("git rev-parse --short HEAD", { cwd: L.ROOT }).toString().trim(), "· hang limit", HANG_MS, "ms (jsdom on this machine; a mid phone is slower, see the report)");
  if (!ONLY || ONLY === "A") await partA();
  if (!ONLY || ONLY === "B") await partB();
  if (!ONLY || ONLY === "C") await partC();
  fs.mkdirSync(path.join(__dirname, "..", "..", "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", `z5-untrusted${ONLY ? "-" + ONLY : ""}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.log("FATAL", e && e.stack || e); process.exit(1); });
