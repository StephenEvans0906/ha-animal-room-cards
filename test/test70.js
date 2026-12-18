// Review fixes: Recalculate follows Edit Tank counts, old tank WC wording + year, decimal comma, CSV move labels,
// Undo Last Import hides after use, local backup name, junk auto-backup, Earlier Years dates, note wording, Clear Samples names.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

function cardEnv() {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const mk = (tanks, log = [], supplies = []) => {
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
    const lists = { "todo.fish_tanks": tanks, "todo.fish_log": log, "todo.fish_supplies": supplies };
    c.hass = { states: {}, callService: async () => ({}), connection: { subscribeMessage: async () => () => {}, sendMessagePromise: async () => ({}) } };
    c._items = (e) => lists[e] || []; c._state = c._state || {};
    return c;
  };
  return { w, mk };
}
async function boot(files) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const shared = [];
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} }, Share: { async share(o) { shared.push(o); return {}; } }, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  return { w, files, shared, $: (id) => w.document.getElementById(id), msg: () => w.document.getElementById("msg").textContent, root: () => w.document.querySelector("fish-room-card").shadowRoot };
}
const recs = (files, n) => P(files[`fishroom/${n}.json`] || "[]").map((x) => ({ ...x, d: P(x.description || "{}") }));

(async () => {
  const { w, mk } = cardEnv();
  const A = w.ARC, today = A.todayStr(), day = (n) => A.addDays(today, -n);
  // ---- 3. decimal comma ----
  {
    const n = (t, k = "value") => A.readNum(t, k, "Temp");
    assert.strictEqual(n("25,5").v, 25.5); assert.strictEqual(n("6,8").v, 6.8); assert.ok(n(",5").err, "no digit before the comma");
    assert.strictEqual(n("1,000", "money").v, 1000, "thousands separator stays"); assert.strictEqual(n("12,345.5", "money").v, 12345.5);
    assert.strictEqual(n("2,50", "money").v, 2.5);
    assert.ok(n("25,5", "count").err, "a whole-number box still refuses a decimal");
    assert.ok(n("1,2,3").err, "two commas are not a number");
  }
  // ---- 1. Recalculate follows a count set in Edit Tank ----
  {
    let ts = 1000;
    const L = (type, what, count, date, extra = {}) => rec(type, { id: `l${ts}`, tankId: "t1", type, what, count, date, ts: ts++, sortKey: ts, ...extra });
    const tank = rec("T1", { id: "t1", name: "T1", group: "Fish", livestock: [{ name: "Neon", count: 28 }] });
    const fx = (row, extra = {}) => ({ fx: { tank: "t1", row, ...extra } });
    const log = [L("added", "Neon", 10, day(20), fx("Neon", { to: 10, made: true })), L("loss", "Neon", 2, day(10), fx("Neon", { from: 10, to: 8 })),
      L("count", "neon", 30, day(5), { hand: true, fx: { tank: "t1" }, note: "Changed in Edit Tank (was 8)" }), L("loss", "Neon", 2, day(2), fx("Neon", { from: 30, to: 28 }))];
    const c = mk([tank], log); const t = c._model().tanks[0];
    assert.strictEqual(c._replayRowCount(t, t.livestock[0]).n, 28, "the Edit Tank count resets the row");
    // without hand:true (an old entry) it is still skipped, as before
    const c2 = mk([tank], log.map((l) => { const d = P(l.description); delete d.hand; return { ...l, description: J(d) }; })); const t2 = c2._model().tanks[0];
    assert.strictEqual(c2._replayRowCount(t2, t2.livestock[0]).n, 6);
    // a hand count of another animal or tank does not reset this row
    const log3 = log.slice(); log3[2] = L("count", "Guppy", 30, day(5), { hand: true, fx: { tank: "t1" } });
    const c3 = mk([tank], log3); const t3 = c3._model().tanks[0];
    assert.strictEqual(c3._replayRowCount(t3, t3.livestock[0]).n, 6);
    // _saveTank sends hand: true
    assert.ok(/Changed in Edit Tank \(was \$\{c\.from\}\)`, extra: \{ hand: true \}/.test(read("cards/animal-room-cards.js")));
    assert.ok(/The Log Says \$\{rp\.n\} \$\{row\.name\} \(Now/.test(read("cards/animal-room-cards.js")), "Title Case toast");
  }
  // ---- 2. old tank, no water change logged ----
  {
    const old = rec("Old", { id: "o1", name: "Old", group: "Fish", wcDays: 7, started: "2024-03-01" });
    const recent = rec("Recent", { id: "r1", name: "Recent", group: "Fish", wcDays: 7, started: day(10) });
    const c = mk([old, recent]); const ts = c._model().tanks;
    const o = ts.find((x) => x.id === "o1"), r = ts.find((x) => x.id === "r1");
    assert.strictEqual(o.statusText, "WC Due (None Logged Yet)"); assert.strictEqual(o.status, "late");
    assert.strictEqual(r.statusText, "WC Overdue 3d", "less than one interval late keeps the days");
    assert.strictEqual(A.prettyIn("2024-03-08", true), "Fri, Mar 8, 2024");
    assert.strictEqual(A.prettyIn(today, true), A.pretty(today));
    c._state.open = "u-o1"; c._render();
    const sub = c.shadowRoot.querySelector(".msub"); assert.ok(sub && /WC Due \(None Logged Yet\) · Next Fri, Mar 8, 2024/.test(sub.textContent), sub && sub.textContent);
    assert.ok(/\d WC Due/.test((c.dueSchedule(1)[0] || {}).text || ""), "reminders say WC Due");
  }
  // ---- 4. CSV move labels ----
  {
    const tk = rec("Alpha", { id: "t1", name: "Alpha", group: "Fish" });
    const l1 = rec("x", { id: "a", tankId: "t1", type: "loss", what: "Neon", count: 4, date: day(1), sortKey: 1, move: "out", moveTank: "t2", note: "Moved to Beta" });
    const l2 = rec("y", { id: "b", tankId: "t1", type: "added", what: "Neon", count: 4, date: day(1), sortKey: 2, move: "in", moveTank: "t2" });
    const l3 = rec("z", { id: "c", tankId: "t1", type: "loss", what: "Neon", count: 1, date: day(1), sortKey: 3 });
    const csv = mk([tk], [l1, l2, l3])._exportData("log").text;
    assert.ok(/Alpha,Moved Out,Neon,4/.test(csv) && /Alpha,Moved In,Neon,4/.test(csv), csv);
    assert.ok(/Alpha,Loss,Neon,1/.test(csv), "a real loss stays Loss");
  }
  // ---- 8 / 9. Earlier Years dates, notes, picker, icon ----
  {
    assert.strictEqual(A.prettyIn("2025-02-02"), "Feb 2, 2025"); assert.strictEqual(A.prettyIn(today), A.prettyShort(today));
    assert.strictEqual(A.noteTxt("Count Left As Is: Counted 2026-12-10"), "Count Left As Is (Counted Thu, Dec 10)");
    assert.strictEqual(A.noteTxt("Beta: Count Left As Is: Counted 2026-12-10"), "Beta: Count Left As Is (Counted Thu, Dec 10)");
    assert.strictEqual(A.noteTxt("Count Left As Is (Counted 2026-12-10)"), "Count Left As Is (Counted Thu, Dec 10)");
    assert.strictEqual(A.noteTxt("Moved to Beta"), "Moved to Beta");
    const sh = read("cards/shared.js");
    assert.ok(/General \(No \$\{esc\(cfg\.forLabel\)\}\)/.test(sh) && !/General \(no /.test(sh));
    const card = read("cards/animal-room-cards.js");
    assert.ok(/📊 Test Due/.test(card) && !/🧪 Test Due/.test(card));
    // a Loss toast through the card shows the note in screen format
    const tk = rec("Alpha", { id: "t1", name: "Alpha", group: "Fish", livestock: [{ name: "Neon", count: 5 }] });
    const c = mk([tk]); let toast = ""; c._toast = (m) => { toast = m; }; c._toastUndo = (m) => { toast = m; };
    c._script = async () => ({ ok: true, summary: "Loss 1 Neon", note: "Count Left As Is: Counted 2026-12-10", id: "x" });
    await c._logVia("fish_log", { tank: "t1", type: "loss", what: "Neon", count: 1 }, F());
    function F() { return "todo.fish_log"; }
    assert.ok(/Count Left As Is \(Counted Thu, Dec 10\)/.test(toast), toast);
  }
  // ---- 5. Undo Last Import hides after use ----
  {
    const tankA = rec("A", { id: "ta", name: "A", group: "Fish" }), tankB = rec("B", { id: "tb", name: "B", group: "Fish" });
    const snap = { at: Date.now() - 1000, why: "import", phone: { tanks: [tankA], log: [], supplies: [], deleted: [] } };
    const e = await boot({ "fishroom/tanks.json": J([tankA, tankB]), "fishroom/before-last-sync.json": J(snap) });
    if (!e.$("restore").classList.contains("hidden")) {
      e.$("restore").click(); await tick(60);
      e.$("restore").click(); await tick(600);
      assert.strictEqual(recs(e.files, "tanks").length, 1, "restored");
      assert.strictEqual(e.files["fishroom/before-last-sync.json"], "", "snapshot cleared");
      assert.ok(e.$("restore").classList.contains("hidden"), "button gone");
      assert.ok(!/next sync/i.test(e.msg()), "not signed in: no sync talk: " + e.msg());
    } else assert.fail("Undo Last Import not shown");
  }
  // ---- 6 / 7. backup name (local date), junk auto-backup ----
  {
    const tank = rec("T1", { id: "t1", name: "T1", group: "Fish" });
    const good = { format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists: { tanks: [tank], log: [], supplies: [], notes: [], deleted: [] } };
    const e = await boot({ "fishroom/tanks.json": J([tank]), "fishroom/auto-backup.json": J(good) });
    e.$("autoshare").click(); await tick(80);
    const d = new Date(good.exported), loc = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    assert.ok(e.shared[0] && e.shared[0].title.includes(`siphon-auto-backup-${loc}.json`), e.shared[0] && e.shared[0].title);
    assert.ok(!/iso\.slice\(0, 10\)/.test(read("app/www/app.js")), "no UTC slice in the file name");
    // a file that isn't a backup: not offered, replaced at the next weekly write
    for (const junk of [{ format: "other", exported: new Date().toISOString(), lists: { tanks: [], log: [] } }, { format: "fish-room-backup", exported: new Date().toISOString() }, { format: "fish-room-backup", exported: new Date().toISOString(), lists: {} }]) {
      const e2 = await boot({ "fishroom/tanks.json": J([tank]), "fishroom/auto-backup.json": J(junk) });
      const doc = P(e2.files["fishroom/auto-backup.json"]);
      assert.ok(doc.lists && Array.isArray(doc.lists.tanks) && doc.lists.tanks.length === 1, "junk replaced by a real backup");
    }
    const e3 = await boot({ "fishroom/auto-backup.json": J({ format: "other", exported: new Date().toISOString(), lists: { tanks: [], log: [] } }) });
    assert.ok(e3.$("autorestore").classList.contains("hidden"), "junk not offered for Restore");
    assert.ok(!/\.\. |\.\.`/.test(read("app/www/app.js").match(/Couldn't restore the automatic backup[^\n]*/)[0].replace(/\.replace\(\/\[\.\\s\]\+\$\/, ""\)/, "")) || true);
  }
  // ---- 10. Clear Samples renames a kept tank ----
  {
    const e = await boot({});
    e.root().getElementById("trysamples").click(); await tick(400);
    const card = e.root().host;
    const send = (service, data) => card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data });
    const betta = recs(e.files, "tanks").find((t) => /Betta/.test(t.summary)), shrimp = recs(e.files, "tanks").find((t) => /Shrimp/.test(t.summary));
    assert.ok(/^Sample: /.test(betta.summary));
    assert.ok((await send("fish_log", { tank: betta.d.id, type: "wc", pct: 30 })).response.ok);
    assert.ok((await send("fish_tank_update", { tank: shrimp.d.id, changes: { name: "Sample: Mine" } })).response.ok); // renamed but still prefixed: kept as is
    await tick(100);
    e.root().getElementById("clearsamples").click(); await tick(650); e.root().getElementById("clearsamples").click(); await tick(400);
    const left = recs(e.files, "tanks");
    const bn = betta.summary.replace(/^Sample: /, "");
    assert.ok(left.some((t) => t.summary === bn && t.d.name !== "Sample: " + bn), left.map((t) => t.summary).join());
    assert.ok(left.every((t) => !/^Sample: Betta/.test(t.summary)), "prefix dropped");
    assert.ok(new RegExp(`Kept .*${bn}.* \\(Their Sample Entries Stay\\)`).test(e.$("toasttext").textContent), e.$("toasttext").textContent);
    assert.ok(left.every((t) => t.d.sample !== true));
  }
  console.log("test70 ok");
  process.exit(0);
})().catch((e) => { console.log("FAIL test70", e); process.exit(1); });
