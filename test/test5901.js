// Leaflitter's Tend All (Log All Due since leaftend2: each bin's Looks Fine too, so 12 entries) is one save (as Siphon's Log All, test5900): every due bin's Misted & Fed goes in one isopod_batch,
// journalled, so the app stopped at any write keeps all of them or none; when none, the next start names what was undone
// and Redo saves them all (Leaflitter used to say nothing at all). Tend All reads Saving… while it runs.
// Also Bulk Add and Split: their bins (and a split's two entries per bin) in one save.
const { boot, tick, check, done } = require("./iso-boot");
const run = (a, svc, d) => a.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: svc, service_data: d });
(async () => {
  const a = await boot();
  const names = ["Dairy Cow", "Zebra", "Rubber Ducky", "Magic Potion", "Powder Blue", "Orange Cream"];
  for (const n of names) { const r = await run(a, "isopod_add", { species: n, count: "20" }); check(r.response && r.response.ok, `added ${n}`); }
  await tick(200);
  const f0 = JSON.stringify(a.files), copy = () => JSON.parse(f0);
  const tended = (x) => x.lists().log.filter((it) => /"event":"Misted & Fed"/.test(it.description)).length;
  // a week later, all due
  const b = await boot({ files: copy(), now: "2027-01-05T09:00:00" }); await tick(300);
  await b.tab("today");
  check(!!b.$("#tendall") && !b.$("#tendall").disabled, "Tend All is there");
  const FS = b.w.Capacitor.Plugins.Filesystem, w0 = FS.writeFile.bind(FS), snaps = [];
  let rec = true;
  FS.writeFile = async (o) => { await tick(15); const r = await w0(o); if (rec && o.directory !== "CACHE") snaps.push({ path: o.path, files: JSON.parse(JSON.stringify(b.files)) }); return r; };
  b.$("#tendall").click();
  await tick(25);
  check(b.$("#tendall") && b.$("#tendall").disabled && /Saving/.test(b.$("#tendall").textContent), `Saving… while it saves: ${b.$("#tendall") && b.$("#tendall").textContent}`);
  for (let i = 0; i < 100 && b.card._state.tendingAll; i++) await tick(30);
  await tick(200); rec = false;
  check(tended(b) === names.length, `every bin tended: ${tended(b)}`);
  check(/^✅ Tended 6 Bins/.test(b.toast()), b.toast());
  const logWrites = snaps.filter((s) => /log\.json$/.test(s.path)).length;
  check(logWrites === 1, `the log written once (${logWrites})`);
  // stopped after any write: all or none; none → the start says what, with Redo
  let none = 0, all = 0;
  for (const s of snaps) {
    const c = await boot({ files: JSON.parse(JSON.stringify(s.files)), now: "2027-01-05T09:05:00" }); await tick(500);
    const n = tended(c);
    check(n === 0 || n === names.length, `stopped mid-save: ${n} of ${names.length} kept`);
    if (n === names.length) { all++; continue; }
    if (!/undone/.test(c.toast())) continue; // (stopped before the journal was whole: nothing was changed, nothing to say)
    none++;
    check(/didn't finish saving last time was undone: 12 Log Entries \(/.test(c.toast()), c.toast());
    const act = c.w.document.getElementById("toastact");
    check(act && !act.classList.contains("hidden") && act.textContent === "Redo", "with Redo");
    act.click(); await tick(300);
    check(tended(c) === names.length, `Redo saves all of them: ${tended(c)}`);
    check(/Saved Again: 12 Log Entries/.test(c.toast()), c.toast());
  }
  check(none > 0 && all > 0, `both cases seen: ${none} none, ${all} all`);
  // Split: 3 new bins and both entries of each, in one save
  const d = await boot({ files: copy() }); await tick(300);
  const before = d.lists().tanks.length, lw = [];
  const FS2 = d.w.Capacitor.Plugins.Filesystem, w2 = FS2.writeFile.bind(FS2);
  FS2.writeFile = async (o) => { if (/log\.json$/.test(o.path)) lw.push(o.path); return w2(o); };
  const r = await run(d, "isopod_batch", { all: true, calls: [1, 2, 3].flatMap((i) => [
    { service: "isopod_add", data: { species: `Dairy Cow #${i + 1}` } },
    { service: "isopod_log", data: { species: "Dairy Cow", event: "Split", quantity: 5, pair: `p${i}`, note: `To Dairy Cow #${i + 1}` } },
    { service: "isopod_log", data: { species: `Dairy Cow #${i + 1}`, event: "Split In", quantity: 5, pair: `p${i}`, note: "From Dairy Cow" } }]) });
  check(r.response && r.response.ok && r.response.results.every((x) => x.ok), JSON.stringify(r.response).slice(0, 200));
  check(d.lists().tanks.length === before + 3 && lw.length === 1, `3 bins, one save (${lw.length} log writes)`);
  check(d.lists().log.filter((it) => /"event":"Split In"/.test(it.description)).length === 3, "each new bin has its Split In");
  const bad = await run(d, "isopod_batch", { all: true, calls: [{ service: "isopod_add", data: { species: "Brand New" } }, { service: "isopod_log", data: { species: "Nope", event: "Split", quantity: 5 } }] });
  check(!bad.response.ok && !d.lists().tanks.some((x) => x.summary === "Brand New"), "all: one that fails and nothing is saved");
  done("test5901", `Tend All in one save; stopped at ${snaps.length} writes: ${all} all, ${none} none (named, Redo), never part; Split in one save`);
})().catch((e) => { console.error(e); process.exit(1); });
