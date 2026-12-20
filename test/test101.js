// Duet ZR2: Home Assistant's own scripts and the sync's per-setting join; the free limit on imports and restores.
//  1 (blocker) an unstamped value change counts on every tank (a never-stamped tank too), so a script's change isn't lost
//    when the other device later writes the tank; Add Tank stamps every initial setting.
//  2/4 the joined stamp of a setting is the time of the change kept (an unstamped change that won is timed by its
//    record's `updated`, not left at the other side's older stamp); a stamp that went missing is judged by the value.
//  3 a piece of gear changed and changed back keeps the later side's piece; an unstamped piece goes by its value.
//  5–7 a phone linked to Home Assistant doesn't archive on import / restore; "most used" is the last 90 days first; the
//    preview, Undo Last Import and Restore Automatic Backup name the tanks first.
//  8 the recount says "Renamed Platy To Guppy 2 …" when the old name is taken too. 9 "Check The Date" only for a date.
//  11 a build.json of [] or {} is not a test build.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const S = require("../app/www/sync.js");
const FS = require("../app/www/store.js");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
let n = 0;
const item = (summary, d, status) => ({ uid: `u${++n}`, summary, status: status || "needs_action", description: J(d) });
const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
const desc = (it) => P(it.description);

// a plan between the phone's and Home Assistant's copy of one tank against the last sync's; both sides must end equal
function join(baseRec, ph, hs) {
  const was = item("T", baseRec), base = S.baseOf({ ...empty(), tanks: [was] });
  const p = S.planSync({ phone: { ...empty(), tanks: [{ ...was, description: J(ph) }] }, ha: { ...empty(), tanks: [{ ...was, uid: "h", description: J(hs) }] }, base });
  const h = p.haOps.find((o) => o.list === "tanks"), q = p.phoneOps.find((o) => o.list === "tanks");
  const hv = h ? desc(h) : hs, pv = q ? desc(q) : ph;
  assert.deepStrictEqual(hv, pv, "both sides end the same");
  return hv;
}
// Home Assistant's script edit: dict(old, **changes); stamped (as the script does now, like fishlogic's fieldStamp) or not
const gearMap = (a) => new Map((a || []).map((x) => [x.name, x]));
function script(old, changes, at, stamp) {
  const nt = { ...old, ...changes, updated: at };
  if (!stamp) return nt;
  const fat = { ...(old.fat || {}) };
  for (const k of Object.keys(changes)) if (J(old[k]) !== J(nt[k])) {
    fat[k] = at;
    if (k === "equipmentList") { const a = gearMap(old[k]), b = gearMap(nt[k]); for (const x of new Set([...a.keys(), ...b.keys()])) if (J(a.get(x)) !== J(b.get(x))) fat[`equipmentList:${x}`] = at; }
  }
  return { ...nt, fat };
}

async function bootApp(files, build) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json" && build !== undefined) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, files, $: (id) => w.document.getElementById(id) };
}
const FREE = { number: 5, commit: "abcdef1", date: "2026-12-19", store: "play", proForAll: false };
const ago = (days) => { const d = new Date(Date.now() - days * 864e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const entry = (id, tankId, date) => rec(`Fed ${tankId}`, { id, tankId, type: "feed", date });
// 7 tanks. "Busy Old": 40 entries, all 400 days ago. "Today 1"–"Today 4": 1–4 entries in the last week. "Quiet": one entry
// 200 days ago. "Never": none. The 5 most used: the four used lately, then (none left with recent use) the newest entry:
// Quiet (200 days) beats Busy Old (400 days) though Busy Old has more entries ever.
const lists7 = () => {
  const log = [];
  for (let i = 0; i < 40; i++) log.push(entry(`b${i}`, "busy", ago(400)));
  for (let t = 1; t <= 4; t++) for (let i = 0; i < t; i++) log.push(entry(`d${t}-${i}`, `t${t}`, ago(i + 1)));
  log.push(entry("q0", "quiet", ago(200)));
  const tanks = [rec("Busy Old", { id: "busy", name: "Busy Old", group: "Fish" }), rec("Never", { id: "never", name: "Never", group: "Fish" }), rec("Quiet", { id: "quiet", name: "Quiet", group: "Fish" }),
    ...[1, 2, 3, 4].map((t) => rec(`Today ${t}`, { id: `t${t}`, name: `Today ${t}`, group: "Fish" }))];
  return { tanks, log, supplies: [], deleted: [] };
};
const backupOf = (lists) => J({ format: "fish-room-backup", version: 1, exported: new Date(Date.now() - 864e5).toISOString(), lists });
const activeNames = (files) => P(files["fishroom/tanks.json"]).filter((t) => !P(t.description).archived).map((t) => t.summary).sort();

(async () => {
  // ---- 1: Add Tank stamps every initial setting (and each piece of gear) ----
  {
    const r = FL.fishTankUpdate(empty(), { tank: "Rack", add: true, changes: { wcDays: 7, food: "flakes", equipmentList: [{ name: "Sponge", kind: "filter", every: 14 }] } }, { now: 1000 });
    const d = desc(r.ops[0]);
    for (const k of ["group", "wcDays", "order", "food", "equipmentList", "equipmentList:Sponge", "name"]) assert.strictEqual(d.fat[k], 1000, `fat.${k}`);
    for (const k of ["id", "updated", "v", "fat"]) assert.ok(!(k in d.fat), `no stamp for ${k}`);
  }
  // ---- 1 (blocker): a never-stamped tank: the script's change and the other side's later log are both kept ----
  {
    const g0 = [{ name: "Sponge", kind: "filter", every: 14, last: "2026-11-10" }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }];
    const t0 = { id: "t", name: "T", wcDays: 7, food: "flakes", equipmentList: g0, livestock: [], updated: 50, v: 1 };
    const phLog = { ...t0, livestock: [{ name: "Neon", count: 3 }], updated: 400 }; // the phone's later Added (no setting changed)
    for (const stamp of [false, true]) {
      let m = join(t0, phLog, script(t0, { wcDays: 5 }, 300, stamp));
      assert.strictEqual(m.wcDays, 5, `the script's water change kept (stamped ${stamp})`); assert.strictEqual(m.livestock[0].count, 3);
      m = join(t0, phLog, script(t0, { archived: true }, 300, stamp)); assert.strictEqual(m.archived, true);
      m = join(t0, phLog, script(t0, { equipmentList: [{ ...g0[0], last: "2026-12-10" }, g0[1]] }, 300, stamp));
      assert.deepStrictEqual(m.equipmentList.map((x) => x.last), ["2026-12-10", "2026-11-01"], "the script's filter clean kept");
      if (!stamp) assert.ok(!m.fat, "a tank no one stamped stays unstamped");
      // each side's own setting
      m = join(t0, { ...t0, food: "pellets", fat: { food: 400 }, updated: 400 }, script(t0, { wcDays: 5 }, 300, stamp));
      assert.deepStrictEqual([m.wcDays, m.food], [5, "pellets"]);
    }
  }
  // ---- 2 / 4: the stamp kept is the time of the change kept ----
  {
    const t0 = { id: "t", name: "T", wcDays: 7, notes: "x", livestock: [], fat: { notes: 10 }, updated: 10, v: 1 };
    // the phone set 3 at 100 (stamped); the old script set 5 at 300 (no stamp): 5 wins, stamped 300, not the phone's 100
    let m = join(t0, { ...t0, wcDays: 3, fat: { ...t0.fat, wcDays: 100 }, updated: 100 }, script(t0, { wcDays: 5 }, 300, false));
    assert.strictEqual(m.wcDays, 5); assert.strictEqual(m.fat.wcDays, 300, "the kept change's time");
    // so a third device's change from 200 (stamped; its last sync was before all this) loses to it next time
    const m2 = join(t0, { ...t0, wcDays: 9, fat: { ...t0.fat, wcDays: 200 }, updated: 200 }, m);
    assert.strictEqual(m2.wcDays, 5, "a change made at 200 doesn't beat the one kept from 300");
    // a script stamping as now: a change back to the last sync's value still counts (ZR2 finding 2), and is timed right (4)
    m = join(t0, { ...t0, wcDays: 3, fat: { ...t0.fat, wcDays: 100 }, updated: 100 }, script(script(t0, { wcDays: 5 }, 200, true), { wcDays: 7 }, 300, true));
    assert.strictEqual(m.wcDays, 7, "changed back through the script: the latest change");
    m = join(t0, { ...t0, wcDays: 3, fat: { ...t0.fat, wcDays: 250 }, updated: 250 }, { ...script(t0, { wcDays: 5 }, 200, true), livestock: [{ name: "Neon", count: 1 }], updated: 400 });
    assert.strictEqual(m.wcDays, 3, "the phone's later change wins over an earlier stamped script change, whatever the record's updated");
    // a record whose `fat` went missing (rebuilt without it): judged by its values, not as "everything changed"
    const t1 = { ...t0, food: "flakes", fat: { notes: 10, food: 10 } };
    m = join(t1, { ...t1, food: "pellets", fat: { ...t1.fat, food: 100 }, updated: 100 }, (({ fat, ...r }) => ({ ...r, wcDays: 5, updated: 300 }))(t1));
    assert.deepStrictEqual([m.wcDays, m.food], [5, "pellets"]);
  }
  // ---- 3: gear ----
  {
    const g = (every, last = "2026-11-10") => [{ name: "Sponge", kind: "filter", every, last }, { name: "Canister", kind: "filter", every: 30, last: "2026-11-01" }];
    const t0 = { id: "t", name: "T", equipmentList: g(14), livestock: [], fat: { notes: 1, equipmentList: 1, "equipmentList:Sponge": 1 }, updated: 1, v: 1 };
    const st = (rec, at, ch) => ({ ...rec, ...ch, fat: { ...rec.fat, equipmentList: at, "equipmentList:Sponge": at }, updated: at });
    // phone: Sponge every 7 at 100; HA: 10 at 200 and back to 14 at 300: the later side's piece (14), whole
    let m = join(t0, st(t0, 100, { equipmentList: g(7) }), st(t0, 300, { equipmentList: g(14) }));
    assert.deepStrictEqual(m.equipmentList.map((x) => x.every), [14, 30], "a piece changed back keeps the later side's");
    m = join(t0, st(t0, 300, { equipmentList: g(14) }), st(t0, 100, { equipmentList: g(7) }));
    assert.deepStrictEqual(m.equipmentList.map((x) => x.every), [14, 30]);
    // both changed different things of one piece: still joined (an interval change and a later clean)
    m = join(t0, st(t0, 300, { equipmentList: g(14, "2026-12-09") }), st(t0, 100, { equipmentList: g(7) }));
    assert.deepStrictEqual(m.equipmentList.map((x) => `${x.every}:${x.last}`), ["7:2026-12-09", "30:2026-11-01"]);
    // an unstamped piece (Sponge cleaned by the old script) against a stamped clean of the other piece: both kept
    const u0 = { id: "t", name: "T", equipmentList: g(14), livestock: [], fat: { notes: 1 }, updated: 1, v: 1 };
    const phone = { ...u0, equipmentList: [g(14)[0], { ...g(14)[1], last: "2026-12-10" }], fat: { notes: 1, equipmentList: 400, "equipmentList:Canister": 400 }, updated: 400 };
    m = join(u0, phone, script(u0, { equipmentList: g(14, "2026-12-10") }, 300, false));
    assert.deepStrictEqual(m.equipmentList.map((x) => x.last), ["2026-12-10", "2026-12-10"], "both cleans kept");
  }

  // ---- a sync cut off while writing Home Assistant remembers the writes that landed (an unstamped change back after it
  //      isn't mistaken for "only the phone changed it") ----
  {
    const ha = { lists: {}, failAt: null, calls: 0 };
    for (const eid of Object.values(S.ENTITY)) ha.lists[eid] = [];
    ha.conn = { async call(m) {
      if (m.type === "todo/item/list") return { items: P(J(ha.lists[m.entity_id])) };
      if (ha.failAt != null && ++ha.calls >= ha.failAt) throw new Error("Connection lost");
      const L = ha.lists[m.target.entity_id], d = m.service_data, at = (u) => L.findIndex((x) => x.uid === u);
      if (m.service === "add_item") L.push({ uid: `h${++n}`, summary: d.item, status: "needs_action", description: d.description });
      else if (m.service === "update_item") { const i = at(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}) }; }
      else for (const u of d.item) L.splice(at(u), 1);
      return null;
    } };
    const st = await new FS.Store(FS.memoryBackend({})).load();
    const t0 = { id: "t", name: "T", by: "ha", wcDays: 7, livestock: [], updated: 100, v: 1 };
    await st.applyOps([{ op: "add", list: "tanks", summary: "T", description: J(t0) }, { op: "add", list: "log", summary: "x", description: J({ id: "e1", type: "note", note: "a", date: "2026-12-01", updated: 100, v: 1 }) }]);
    await S.runSync({ conn: ha.conn, store: st, review: false, now: 101 });
    // the phone (unstamped writer) changes `by`; a sync writes the tank to Home Assistant, then is cut off on the next write
    const tp = st.lists.tanks[0];
    await st.applyOps([{ op: "update", list: "tanks", uid: tp.uid, description: J({ ...t0, by: "phone", updated: 200 }) },
      { op: "update", list: "log", uid: st.lists.log[0].uid, description: J({ id: "e1", type: "note", note: "b", date: "2026-12-01", updated: 200, v: 1 }) }]);
    ha.failAt = 2; ha.calls = 0;
    await assert.rejects(S.runSync({ conn: ha.conn, store: st, review: false, now: 300 }), /Connection lost/);
    ha.failAt = null;
    assert.strictEqual(desc(ha.lists[S.ENTITY.tanks][0]).by, "phone", "the tank write landed");
    // Home Assistant (unstamped) then sets it back to "ha" and archives: both are its changes, made after the phone's
    const L = ha.lists[S.ENTITY.tanks]; L[0] = { ...L[0], description: J({ ...t0, by: "ha", archived: true, updated: 400 }) };
    await S.runSync({ conn: ha.conn, store: st, review: false, now: 500 });
    const m = desc(st.lists.tanks[0]);
    assert.deepStrictEqual([m.by, m.archived], ["ha", true], "Home Assistant's later change back is kept");
  }

  // ---- 8: the recount's wording when the old name is taken too ----
  {
    const b = (rid, names = []) => ({ rid, n: 3, ids: [], names });
    const t = { id: "t", name: "T", group: "Fish", livestock: [{ name: "Neon", count: 3, base: b("r1") }, { name: "Guppy", count: 3, base: b("r2") }, { name: "Platy", count: 3, base: b("r3") }] };
    const l = { tanks: [rec("T", t)], log: [], supplies: [], deleted: [] };
    const rows = [{ tank: "t", row: { name: "Guppy", count: 3, base: b("r1", ["Neon"]) } }, { tank: "t", row: { name: "Platy", count: 3, base: b("r2", ["Guppy"]) } }];
    const r = FL.fishRecount(l, { rows }, { now: 5000 });
    assert.ok(r.result.notes.includes("Renamed Platy To Guppy 2 In T: Platy And Guppy Are Taken"), J(r.result.notes));
    assert.ok(!r.result.notes.some((x) => /Kept The Name Guppy 2/.test(x)), J(r.result.notes));
  }

  // ---- 9: Edit Entry refused for too few animals says "Check The Date" only when the date was edited ----
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) dom.window.eval(read(f));
    const c = dom.window.document.createElement("fish-room-card");
    const pretty = dom.window.ARC.pretty("2026-05-01");
    assert.strictEqual(c._failTxt("Only 12 Neon On 2026-05-01", { dated: false }), `⚠️ Only 12 Neon On ${pretty}`);
    assert.strictEqual(c._failTxt("Only 12 Neon On 2026-05-01", { dated: true }), `⚠️ Only 12 Neon On ${pretty}: Check The Date`);
    assert.strictEqual(c._failTxt("Only 12 Neon On 2026-05-01"), `⚠️ Only 12 Neon On ${pretty}: Check The Date`, "a new entry: its date is the likely cause");
  }

  // ---- 11: [] or {} in build.json is not a test build (not Pro); a real test build still is ----
  for (const [build, pro] of [[[], false], [{}, false], [{ number: 0 }, false], [{ number: "7" }, false], [{ number: 7, commit: "abc", date: "2026-12-20" }, true]]) {
    const { w } = await bootApp({}, build);
    assert.strictEqual(w.SiphonPro.active, pro, `Pro for ${J(build)}`);
  }

  // ---- 6: most used = most entries in the last 90 days, then the newest entry, then all-time; the preview names them ----
  {
    const files = {};
    const { $ } = await bootApp(files, FREE);
    $("pasteopen").click(); $("pastetext").value = backupOf(lists7()); $("pastego").click(); await tick();
    const d = $("p_detail").textContent;
    assert.ok(/2 Tanks Past The Free Limit Of 5 Will Be Archived \(The 5 Most Used Stay Active; Nothing Deleted\): Busy Old, Never/.test(d), d);
    $("pgo").click(); await tick(200);
    assert.deepStrictEqual(activeNames(files), ["Quiet", "Today 1", "Today 2", "Today 3", "Today 4"]);
    assert.ok(/2 tanks Past The Free Limit Of 5 Were Archived/i.test($("msg").textContent), $("msg").textContent);
  }
  // …more than 5 to archive: five names, then "+N More"
  {
    const tanks = Array.from({ length: 12 }, (_, i) => rec(`Tank ${i + 1}`, { id: `x${i + 1}`, name: `Tank ${i + 1}`, group: "Fish" }));
    const { $ } = await bootApp({}, FREE);
    $("pasteopen").click(); $("pastetext").value = backupOf({ tanks, log: [], supplies: [], deleted: [] }); $("pastego").click(); await tick();
    assert.ok(/7 Tanks Past The Free Limit Of 5 Will Be Archived .*: Tank 6, Tank 7, Tank 8, Tank 9, Tank 10 \+2 More/.test($("p_detail").textContent), $("p_detail").textContent);
  }

  // ---- 7: Undo Last Import and Restore Automatic Backup say which tanks will be archived before the second tap ----
  {
    const files = { "fishroom/before-import.json": J({ at: Date.now() - 60000, phone: lists7(), why: "import" }) };
    const { $ } = await bootApp(files, FREE);
    await tick(100);
    assert.ok(!$("restore").classList.contains("hidden"), "Undo Last Import is shown");
    $("restore").click(); await tick(100);
    assert.strictEqual($("restore").textContent, "Tap Again To Restore");
    assert.ok(/2 Tanks Past The Free Limit Of 5 Will Be Archived \(The 5 Most Used Stay Active; Nothing Deleted\): Busy Old, Never\. Tap again to restore\./.test($("msg").textContent), $("msg").textContent);
    await tick(600); $("restore").click(); await tick(300);
    assert.deepStrictEqual(activeNames(files), ["Quiet", "Today 1", "Today 2", "Today 3", "Today 4"]);
    assert.ok(/Were Archived/.test($("msg").textContent), $("msg").textContent);
  }
  {
    const files = { "fishroom/tanks.json": J([rec("Mine", { id: "mine", name: "Mine", group: "Fish" })]), "fishroom/auto-backup.json": backupOf(lists7()) };
    const { $ } = await bootApp(files, FREE);
    await tick(100);
    $("autorestore").click(); await tick(100);
    assert.ok(/Anything logged since is lost .* 2 Tanks Past The Free Limit Of 5 Will Be Archived .*: Busy Old, Never\. Tap again to restore\./.test($("msg").textContent), $("msg").textContent);
    await tick(600); $("autorestore").click(); await tick(400);
    assert.deepStrictEqual(activeNames(files), ["Quiet", "Today 1", "Today 2", "Today 3", "Today 4"]);
  }
  // Pro: no warning, nothing archived
  {
    const files = { "fishroom/tanks.json": J([rec("Mine", { id: "mine", name: "Mine", group: "Fish" })]), "fishroom/auto-backup.json": backupOf(lists7()) };
    const { $ } = await bootApp(files, { ...FREE, proForAll: true });
    await tick(100);
    $("autorestore").click(); await tick(100);
    assert.ok(!/Free Limit/.test($("msg").textContent), $("msg").textContent);
  }

  // ---- 5: a phone linked to Home Assistant: imports and restores don't apply the free limit ----
  {
    const files = { "fishroom/ha-auth.json": J({ base: "http://homeassistant.local:8123", refresh: "r", access: "a", expires: Date.now() + 3600000 }) };
    const { $ } = await bootApp(files, FREE);
    await tick(200);
    $("pasteopen").click(); $("pastetext").value = backupOf(lists7()); $("pastego").click(); await tick();
    assert.ok(!/Free Limit/.test($("p_detail").textContent), $("p_detail").textContent);
    $("pgo").click(); await tick(300);
    assert.strictEqual(activeNames(files).length, 7, "nothing archived on a linked phone");
    assert.ok(!/Free Limit/.test($("msg").textContent), $("msg").textContent);
  }

  console.log("test101 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
