// R11 blocker 3 (Leaflitter part L 1): a purchase already counted into its bin (fx.count) can't be moved out of Isopods or
// renamed to another line in Edit Entry, in one save or two, and an older entry stored that way (a restore, an older build)
// gets the line check on any change, a How Many included, so another line is never counted in. lineIssues (the Restore
// sheet and the sync check) names it. The app is booted with the kit (test/iso-kit.js); the card is checked on its own too.
const { JSDOM } = require("jsdom");
const { app, tick, check, done } = require("./iso-kit.js");
const { read } = require("./iso-boot.js");
const P = (x) => { try { return JSON.parse(typeof x === "string" ? x : x.description || "{}"); } catch (e) { return {}; } };
const sk = Date.parse("2026-12-21T19:00:00Z");
const BB = () => [{ summary: "Dairy Cow", d: { id: "b1", added: "2026-12-01", count: 50 } }, { summary: "Cubaris Rubber Ducky", d: { id: "b2", added: "2026-12-01", count: 20 } }];
const counted = (what, cat) => ({ summary: `Dec 21 · Dairy Cow · Bought 10 · $30 · ${what}`, d: { type: "event", id: "c1", date: "2026-12-21", sortKey: sk, species: "Dairy Cow", event: "Bought", qty: 10, price: 30, what, cat, fx: { bin: "Dairy Cow", at: sk, count: 40, countNote: "" } } });
async function fresh(log) {
  const a = await app({ freeColonies: 99 });
  await a.seed({ tanks: BB(), log });
  a.cnt = () => P(a.lists().tanks.find((x) => x.summary === "Dairy Cow")).count;
  a.entry = () => P(a.lists().log.find((y) => P(y).id === "c1"));
  a.edit = async (set) => {
    await a.closeAll(); await a.tab("log");
    const it = a.lists().log.find((y) => P(y).id === "c1"), b = it && a.$$("[data-editlog]").find((el) => el.dataset.editlog === it.uid);
    if (!b) return "(no ✏️)";
    await a.click(b, 150);
    for (const [k, v] of Object.entries(set)) { const el = a.$(`#le_${k}`); if (!el) return `(no box ${k})`; a.type(el, v); await tick(30); }
    await a.click("#lesave", 300); const t = a.toast(); await tick(100); return t;
  };
  return a;
}
(async () => {
  for (const sets of [[{ cat: "Supplies", what: "Cubaris" }], [{ cat: "Other", what: "Orange Dairy Cow" }], [{ cat: "Supplies" }, { what: "Cubaris" }], [{ cat: "Food" }]]) {
    const a = await fresh([counted("Starter Culture", "Isopods")]);
    const ts = []; for (const s of sets) ts.push(await a.edit(s));
    const e = a.entry();
    check(/A Counted Purchase Stays In Isopods/.test(ts[0]) && e.cat === "Isopods" && e.what === "Starter Culture" && a.cnt() === 50, `${JSON.stringify(sets)} on a counted purchase refused: ${ts.join(" ‖ ")}`);
  }
  {
    const a = await fresh([counted("Starter Culture", "Isopods")]);
    const t = await a.edit({ qty: "30" });
    check(/^✅ Saved/.test(t) && a.cnt() === 70, `control: a How Many on a counted Isopods purchase still counts: ${t} · ${a.cnt()}`);
  }
  {
    const a = await fresh([counted("Starter Culture", "Isopods")]);
    const t = await a.edit({ note: "from the expo" });
    check(/^✅ Saved/.test(t) && a.entry().note === "from the expo", `control: a Note on it saves: ${t}`);
  }
  // an entry already stored as a counted Supplies "Cubaris" (an older build's edit, a restore): no How Many more, and it's named
  {
    const a = await fresh([counted("Cubaris", "Supplies")]);
    const t = await a.edit({ qty: "30" });
    check(/Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/.test(t) && a.cnt() === 50 && String(a.entry().qty) === "10", `How Many on a counted Supplies Cubaris refused: ${t} · count ${a.cnt()}`);
    const iss = a.A.lineIssues(a.lists().tanks, a.lists().log).filter((x) => x.kind === "buy").map((x) => x.what);
    check(iss.join() === "Cubaris", `lineIssues names it: ${JSON.stringify(iss)}`);
    const r = a.A.readBackup(JSON.stringify(a.A.backupDoc()));
    check(r.ok && /1 Purchase Put Another Species Or Line Into A Colony/.test((r.warn || []).join(" ")), `Restore warns: ${(r.warn || []).join(" | ")}`);
    const t2 = await a.edit({ cat: "Isopods" });
    check(/Lines Stay Separate/.test(t2), `moving it back to Isopods still runs the line check: ${t2}`);
  }
  {
    const a = await fresh([counted("Cork Bark", "Supplies")]);
    const iss = a.A.lineIssues(a.lists().tanks, a.lists().log).filter((x) => x.kind === "buy").map((x) => x.what);
    check(iss.join() === "Cork Bark", `a counted Supplies Cork Bark is named too (it was counted in): ${JSON.stringify(iss)}`);
    const u = { ...counted("Cork Bark", "Supplies") }; delete u.d.fx;
    const iss2 = a.A.lineIssues(a.lists().tanks, [{ description: JSON.stringify(u.d) }]).filter((x) => x.kind === "buy");
    check(!iss2.length, "control: an uncounted Supplies Cork Bark isn't");
  }
  // the dashboard card's own Edit Entry (Home Assistant lists)
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "https://ha.local/isopods" });
  const w = dom.window;
  for (const f of ["cards/shared.js", "app/www/isopodlogic.js", "cards/isopod-room-card.js", "app/www/store.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isoscripts.js"]) w.eval(read(f));
  const store = await new w.FishStore.Store(w.FishStore.memoryBackend({})).load();
  const item = (summary, d, i) => ({ uid: `u${i}`, summary, status: "needs_action", description: JSON.stringify(d) });
  await store.restoreLists({ tanks: BB().map((b, i) => item(b.summary, b.d, i)), log: [item(counted("Starter Culture", "Isopods").summary, counted("Starter Culture", "Isopods").d, 10), item("x", counted("Cubaris", "Supplies").d, 11)], supplies: [], deleted: [] });
  const local = w.IsoHass.createLocalHass(store, w.IsoScripts);
  const c = w.document.createElement("isopod-room-card"); c.setConfig({}); w.document.body.appendChild(c); c.hass = { ...local.hass, local: false };
  await tick(150);
  const it = store.lists.log[0], old = P(it.description);
  const r1 = await c._commitEdit("todo.isopod_log", it, old, { ...old, cat: "Supplies", what: "Cubaris" }, "x");
  check(r1 && /A Counted Purchase Stays In Isopods/.test(r1.error), `card: Supplies + Cubaris refused: ${r1 && r1.error}`);
  const it2 = store.lists.log[1], old2 = P(it2.description);
  const r2 = await c._commitEdit("todo.isopod_log", it2, old2, { ...old2, qty: 30 }, "x");
  check(r2 && /Lines Stay Separate: Cubaris Can't Go Into Dairy Cow/.test(r2.error), `card: How Many on a counted Supplies Cubaris refused: ${r2 && r2.error}`);
  done("test3620");
})();
