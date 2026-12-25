// Breeding (test1425): the new kinds through a Home Assistant sync, and the dashboard. A sync sends the phone's Spawn,
// Fry Seen, named Berried and fry-marked Move entries to Home Assistant as they are, and brings entries of those kinds
// logged elsewhere back to the phone the same; a second sync finds nothing to do. Home Assistant needs no change: they
// are ordinary todo.fish_log items. The dashboard card shows them by name in Recent (Spawn, Fry Seen) while its Log
// Something, its Berried form (one box) and Edit Entry's kinds stay as they were (test510 holds the screens); it never
// shows a Breeding section. The dashboard of before this change (main's card, when git has it) draws them too, by kind.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { execFileSync } = require("child_process");
const { JSDOM } = require("jsdom");
const S = require("../app/www/sync.js");
const FL = require("../app/www/fishlogic.js");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const J = JSON.stringify, P = JSON.parse;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
let n = 0;
const item = (summary, d) => ({ uid: `u${++n}`, summary, status: "needs_action", description: J(d) });

(async () => {
  // ---- the phone logs, through its own rules ----
  const L = empty(); let now = Date.parse("2026-12-01T10:00:00");
  const apply = (lists, ops) => { for (const o of ops) { if (o.op === "add") lists[o.list].push({ uid: `p${++n}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const it = lists[o.list].find((x) => x.uid === o.uid); it.description = o.description; if (o.rename) it.summary = o.rename; } else if (o.op === "remove") lists[o.list] = lists[o.list].filter((x) => x.uid !== o.uid); } };
  const run = (svc, a) => { const { result, ops } = FL.SCRIPTS[svc](L, a, { now: (now += 1000) }); assert.ok(result.ok, J(result)); apply(L, ops); return result; };
  run("fish_tank_update", { add: true, tank: "Rack 1", changes: { group: "Shrimp", livestock: [] } });
  run("fish_tank_update", { add: true, tank: "Grow Out", changes: { group: "Shrimp", livestock: [] } });
  run("fish_log", { tank: "Rack 1", type: "added", what: "Cherry Shrimp", count: 20, date: "2026-11-01" });
  const base = S.baseOf(JSON.parse(J(L))); // the last sync: both sides had this much
  const ha = JSON.parse(J(L)); ha.tanks.forEach((x) => (x.uid = `h-${x.uid}`)); ha.log.forEach((x) => (x.uid = `h-${x.uid}`));
  run("fish_log", { tank: "Rack 1", type: "berried", what: "cherry shrimp", count: 2, date: "2026-12-10" });
  run("fish_log", { tank: "Rack 1", type: "spawn", what: "Cherry Shrimp", count: 25, date: "2026-12-11" });
  run("fish_log", { tank: "Rack 1", type: "fry", what: "Cherry Shrimp", count: 9, date: "2026-12-12" });
  run("fish_move", { from: "Rack 1", to: "Grow Out", what: "Cherry Shrimp", count: 5, date: "2026-12-13", fry: true });
  // and on the dashboard meanwhile (another phone, synced there): a Fry Seen with no count
  ha.log.push(item("2026-12-14 · Grow Out · Fry Seen · Cherry Shrimp", { id: "app-9", tankId: "grow-out", type: "fry", what: "Cherry Shrimp", date: "2026-12-14", sortKey: 9, ts: 9, updated: 9, v: 1 }));
  const p = S.planSync({ phone: L, ha, base });
  const toHA = p.haOps.filter((o) => o.list === "log" && o.op === "add");
  const types = toHA.map((o) => P(o.description)).map((d) => `${d.type}${d.move ? `:${d.move}` : ""}${d.fry ? ":fry" : ""}`).sort();
  assert.deepStrictEqual(types, ["added:in:fry", "berried", "fry", "loss:out:fry", "spawn"], "the phone's new entries go to Home Assistant");
  for (const o of toHA) { const mine = L.log.find((x) => P(x.description).id === P(o.description).id); assert.deepStrictEqual(P(o.description), P(mine.description), "sent as they are"); assert.strictEqual(o.summary, mine.summary); }
  assert.ok(toHA.some((o) => o.summary === "2026-12-11 · Rack 1 · Spawn · Cherry Shrimp · 25"), "the summary Home Assistant lists");
  const toPhone = p.phoneOps.filter((o) => o.list === "log" && o.op === "add");
  assert.deepStrictEqual(toPhone.map((o) => P(o.description).id), ["app-9"], "the dashboard's Fry Seen comes to the phone");
  assert.deepStrictEqual(P(toPhone[0].description), P(ha.log[ha.log.length - 1].description));
  // both sides after it, and a second sync: nothing to do
  apply(L, p.phoneOps);
  for (const o of p.haOps) { if (o.op === "add") ha[o.list].push({ uid: `h${++n}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const it = ha[o.list].find((x) => x.uid === o.uid); if (it) { it.description = o.description; if (o.rename) it.summary = o.rename; } } }
  const p2 = S.planSync({ phone: L, ha, base: S.baseOf(JSON.parse(J(L))) });
  assert.deepStrictEqual([p2.haOps.length, p2.phoneOps.length], [0, 0], "the second sync has nothing to do");
  // the recount the sync runs after it keeps the numbers (sightings change none)
  const rc = FL.fishRecount(L, {}, { now: now + 1000 });
  assert.ok(rc.result.ok);
  const tk = (lists, nm) => lists.tanks.map((x) => P(x.description)).find((t) => t.name === nm);
  apply(L, rc.ops);
  assert.strictEqual(tk(L, "Rack 1").livestock[0].count, 15); assert.strictEqual(tk(L, "Grow Out").livestock[0].count, 5);

  // ---- the dashboard (no layout flag) with that data ----
  const dash = async (cardsDir) => {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.ARC_DEVICE_DATES = true;
    const errs = []; w.addEventListener("error", (e) => errs.push(e.message));
    for (const f of ["shared.js", "calculators.js", "animal-room-cards.js"]) { const pth = path.join(cardsDir, f); if (fs.existsSync(pth)) w.eval(fs.readFileSync(pth, "utf8")); }
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    const st = await new Store(memoryBackend({})).load();
    const local = LocalHass.createLocalHass(st, FL);
    for (const k of ["tanks", "log", "supplies", "deleted"]) st.lists[k] = ha[k].map((x) => ({ ...x }));
    const card = w.document.createElement("fish-room-card");
    card.setConfig({ type: "custom:fish-room-card", ask: false });
    w.document.body.appendChild(card); card.hass = local.hass;
    await tick(120);
    return { w, card, errs };
  };
  const D = await dash(path.join(__dirname, "../cards"));
  const c = D.card, s = c._state, R = c.shadowRoot;
  assert.ok(!c._app(), "the dashboard");
  s.open = c._model().tanks.find((x) => x.name === "Rack 1").uid; c._render(); await tick();
  const recent = R.innerHTML;
  assert.ok(/Spawn/.test(recent) && /Fry Seen/.test(recent) && /Berried/.test(recent), "Recent names them");
  assert.ok(!R.querySelector(".brlist, [data-brlog], [data-brmove], [data-brrowcard]"), "no Breeding section on the dashboard");
  const evs = [...R.getElementById("ev").options].map((o) => o.value);
  assert.ok(!evs.includes("spawn") && !evs.includes("fry"), "Log Something as it was: " + evs);
  assert.ok(evs.includes("berried") && evs.includes("birth"));
  s.ev = "berried"; c._render(); await tick();
  assert.ok(!R.getElementById("f_what_sel") && !R.getElementById("f_what") && R.getElementById("f_count"), "Berried: its one box, as before");
  // Edit Entry: the kinds as they were, except the entry's own
  const fryD = c._model().logs.find((l) => l._d.type === "fry")._d, wcD = { type: "wc" };
  assert.ok(!c._editOptions("type", wcD).some(([k]) => k === "spawn" || k === "fry"), "a Water Change's kinds: no app-only kinds");
  assert.deepStrictEqual(P(J(c._editOptions("type", fryD).filter(([k]) => k === "fry"))), [["fry", "Fry Seen"]], "a Fry Seen entry keeps its kind, by name");
  assert.ok(!c._editOptions("type", fryD).some(([k]) => k === "spawn"));
  assert.strictEqual(D.errs.length, 0, D.errs.join("; "));
  // the shrimp health line counts Fry Seen as young seen
  const gh = c._model().tanks.find((x) => x.name === "Grow Out"); assert.ok(/Breeding \(Berried\/Young/.test(gh.health.text), "Fry Seen: breeding: " + J(gh.health));

  // ---- the dashboard before this change (main's card files, when this checkout has them) ----
  let oldDir = null;
  try {
    const ref = ["origin/main", "main"].find((r) => { try { execFileSync("git", ["rev-parse", "--verify", "-q", `${r}:cards/animal-room-cards.js`], { cwd: path.join(__dirname, ".."), stdio: "ignore" }); return true; } catch (e) { return false; } });
    if (ref) {
      const src = execFileSync("git", ["show", `${ref}:cards/animal-room-cards.js`], { cwd: path.join(__dirname, ".."), maxBuffer: 64 << 20 }).toString();
      if (!/spawn: "Spawn"/.test(src)) {
        oldDir = fs.mkdtempSync(path.join(os.tmpdir(), "breed-old-"));
        for (const f of ["shared.js", "calculators.js", "animal-room-cards.js"]) fs.writeFileSync(path.join(oldDir, f), execFileSync("git", ["show", `${ref}:cards/${f}`], { cwd: path.join(__dirname, ".."), maxBuffer: 64 << 20 }));
      }
    }
  } catch (e) { oldDir = null; }
  if (oldDir) {
    const O = await dash(oldDir), oc = O.card;
    oc._state.open = oc._model().tanks.find((x) => x.name === "Rack 1").uid; oc._render(); await tick();
    assert.ok(/spawn|Spawn/.test(oc.shadowRoot.innerHTML) && /fry|Fry Seen/.test(oc.shadowRoot.innerHTML), "the old dashboard lists them (by kind)");
    assert.strictEqual(oc._model().tanks.find((x) => x.name === "Rack 1").livestock[0].count, 15, "and counts the same");
    assert.strictEqual(O.errs.length, 0, O.errs.join("; "));
    fs.rmSync(oldDir, { recursive: true, force: true });
    console.log("test1425: the old dashboard checked too");
  } else console.log("test1425: no copy of the old dashboard in this checkout (skipped that part)");
  console.log("test1425 ok: the new kinds sync both ways unchanged; the dashboard shows them and is otherwise as it was");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
