// Log All is one save (s-fishroom, Siphon 1.0.2: Today's grouped Log All saved the tanks one by one over 2-3 seconds; the
// app closed right after the tap kept 6 of 11 feeds, undid one and never logged the rest, saying only "a change ... was
// undone"). Now: every tank goes in one fish_batch save, so the app stopped at ANY write leaves all of them or none on
// the phone; when none, the next start names what was undone and Redo saves all of them. While it saves the row reads
// "Saving N Tanks…", its button is off and a tap neither arms nor logs again; the toast says the exact count
// ("✅ Logged Feeding For N Tanks") and its Undo takes every one back.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const FishStore = require("../app/www/store.js");
(async () => {
  const h = await boot({ pro: true }); await seed(h);
  // a fish room: eight more tanks fed daily
  for (let i = 1; i <= 8; i++) { const r = await h.send("fish_tank_update", { add: true, tank: `Rack ${i}`, changes: { group: "Fish", size: "10 gal", feedDays: 1, food: "Flakes", livestock: [] } }); assert.ok(r.ok, JSON.stringify(r)); }
  await h.tap(h.$("nav_today"));
  const A = h.w.ARC.APP, groups = A.todayGroups(h.card()._appToday().due), g = groups.find((x) => x.kind === "feed");
  assert.ok(g && g.rows.length >= 9 && g.log, "a big feeding group");
  const N = g.rows.length, gkey = g.gkey, fed = () => h.recs("log").filter((x) => x.d.type === "feed").length, before = fed();
  // every write slowed down (a phone), and the phone's files kept as they stand after each one (the app stopped there)
  const snaps = [], FS = h.w.Capacitor.Plugins.Filesystem, w0 = FS.writeFile.bind(FS);
  let rec = false;
  FS.writeFile = async (o) => { await h.tick(15); const r = await w0(o); if (rec) { snaps.push({ ...h.files }); if (process.env.DBG) console.log("W", o.path, String(o.data).length); } return r; };
  await h.tap(`[data-todaygcheck="${gkey}"]`, 400);
  assert.ok(/Tap Again To Log All/.test(h.R(`[data-tgopen="${gkey}"]`).textContent), "armed");
  rec = true; const base = { ...h.files };
  h.R(`[data-todaygcheck="${gkey}"]`).click();
  await h.tick(30);
  // mid-save: Saving…, off, never armed again
  const row = h.R(`[data-tgopen="${gkey}"]`), btn = h.R(`[data-todaygcheck="${gkey}"]`);
  assert.ok(new RegExp(`Saving ${N} Tanks…`).test(h.sq(row.textContent)), h.sq(row.textContent));
  assert.ok(btn.disabled && /Saving/.test(btn.getAttribute("aria-label")), "the button is off while it saves");
  assert.ok(!/Tap Again/.test(row.textContent), "not armed mid-save (it read Tap Again To Log All 6)");
  await h.card()._appCheckGroup(gkey); await h.card()._appCheckGroup(gkey); // taps that reach it anyway
  for (let i = 0; i < 100 && h.card()._state.busy === "today"; i++) await h.tick(30);
  await h.tick(200);
  rec = false;
  assert.strictEqual(fed(), before + N, "every tank logged, once");
  assert.strictEqual(h.toast().trim(), `✅ Logged Feeding For ${N} Tanks`, "the exact count");
  assert.ok(!h.$("toastact").classList.contains("hidden"), "with Undo");
  // one save: the log file written once (its spare copy and main copy), not once per tank
  const logWrites = snaps.filter((s, i) => s["fishroom/log.json"] !== (i ? snaps[i - 1] : base)["fishroom/log.json"]).length;
  assert.ok(logWrites <= 1, `log.json written ${logWrites} times`);
  // the app stopped after any write: all of them, or none (and then the start names them and Redo saves them all)
  let none = 0, all = 0;
  for (const snap of snaps) {
    const mem = {}; for (const [k, v] of Object.entries(snap)) if (k.startsWith("fishroom/")) mem[k.slice(9)] = v;
    const st = await new FishStore.Store(FishStore.memoryBackend(mem)).load();
    const n = st.records("log").filter((x) => x.data.type === "feed").length;
    assert.ok(n === before || n === before + N, `stopped mid-save: ${n - before} of ${N} kept`);
    if (n === before + N) { all++; continue; }
    none++;
    assert.ok(st.undone && st.undoneRedo, "undone, with what it was");
    assert.strictEqual(st.undoneRedo.what.length, N, "it names every entry");
    const words = FishStore.undoneWords(st.undoneRedo);
    assert.ok(new RegExp(`^${N} Log Entries \\(.+ \\+${N - 3} More\\)$`).test(words), words);
    await st.redoUndone();
    assert.strictEqual(st.records("log").filter((x) => x.data.type === "feed").length, before + N, "Redo saves all of them");
    await assert.rejects(st.redoUndone(), /nothing to redo/, "once");
  }
  assert.ok(none > 0 && all > 0, `both cases seen (${none} none, ${all} all)`);
  // Undo: all of them, in one save
  FS.writeFile = w0;
  await h.tap(h.$("toastact"), 600);
  assert.strictEqual(fed(), before, "Undo takes every one back");
  assert.ok(/Undone: \d+ entries/.test(h.toast()), h.toast());
  console.log(`test5900 ok: ${N} tanks in one save; stopped at ${snaps.length} writes: ${all} all, ${none} none (Redo), never part`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
