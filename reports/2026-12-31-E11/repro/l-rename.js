// E11 Leaflitter: Edit Bin → rename a colony. The card moves its log one entry at a time (cards/isopod-room-card.js
// _renameLog: one todo.update_item per entry, each a whole save of the log on the phone), so the time grows with the bin's
// entries × the log's size. Then the same rename cut off part way (the app closed or killed after KILL seconds): the phone's
// files at that moment are booted again and checked: where are the colony's entries, what does the colony show?
//   REPO=<checkout> node l-rename.js [lines gens care] [KILL=20]
const L = require("./l-lib.js"); const LD = require("./l-data.js");
const { hr, settle, until, recorder, mb, sleep } = require("./s-lib.js");
const [LN, GN, CD] = [process.argv[2] || 3, process.argv[3] || 10, process.argv[4] || 14].map(Number);
const KILL = +(process.env.KILL || 20);
const R = recorder(`l-rename-${LN * GN}x${CD}`);
(async () => {
  const d = LD.data({ lines: LN, gens: GN, care: CD });
  const from = "Dairy Cow A-1", to = "Dairy Cow A-1 Founders";
  const mine = (logs, nm) => logs.filter((x) => x.d.species === nm).length;
  // 1. the whole rename, timed
  if (!process.env.ONLYKILL) {
    const a = await L.boot({ files: LD.files(d), now: "2026-12-30T19:00:00" }); const w = a.w;
    let wn = 0, wc = 0; const fsP = w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile; fsP.writeFile = async (o) => { wn++; wc += String(o.data || "").length; return ow.call(fsP, o); };
    const n = mine(a.logs(), from);
    await L.open(a, from); a.$("#editbtn").click(); await settle(w); a.put("#ed_name", to);
    const t = hr(); a.$("#edsave").click(); await until(() => /Renamed/.test(a.toast()), 1800000, 50);
    R.rec(`rename ${from} (${n} of ${d.log.length} entries, log ${mb(LD.files(d)["fishroom/log.json"].length)})`, hr() - t, { writes: wn, written: mb(wc), toast: a.toast().slice(0, 90) });
    try { w.close(); } catch (e) {}
  }
  // 2. the same rename, the app killed KILL seconds in
  {
    const files = LD.files(d);
    const a = await L.boot({ files, now: "2026-12-30T19:00:00" }); const w = a.w;
    // a phone's file writes go over the Capacitor bridge and come back later (a macrotask): so the screen and a kill can
    // happen between them. The in-memory fake answers at once, so without this the whole rename runs before any timer
    { const fsP = w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile; fsP.writeFile = async (o) => { await new Promise((r) => setTimeout(r, 2)); return ow.call(fsP, o); }; }
    const before = { bins: a.bins().length, logs: a.logs().length, mine: mine(a.logs(), from) };
    await L.open(a, from); a.$("#editbtn").click(); await settle(w); a.put("#ed_name", to);
    a.$("#edsave").click(); await sleep(KILL * 1000);
    const snap = JSON.parse(JSON.stringify(a.files)); // the phone's files the moment it was killed
    const movedAtKill = mine(a.logs(), to);
    const done = /Renamed/.test(a.toast());
    // the bin's own record at that moment (its new name already saved?)
    try { w.close(); } catch (e) {}
    const b = await L.boot({ files: snap, now: "2026-12-30T19:05:00" });
    const logs = b.logs(), bins = b.bins();
    const nb = bins.find((x) => x.name === to), ob = bins.find((x) => x.name === from), child = bins.find((x) => x.name === from.replace(/-1$/, "-2"));
    R.note(`killed ${KILL} s into the rename (finished: ${done}; ${movedAtKill} entries moved in memory); after a restart: bins ${before.bins} → ${bins.length}; entries ${before.logs} → ${logs.length}; under "${to}": ${mine(logs, to)}, still under "${from}" (no bin by that name: ${!ob}): ${mine(logs, from)} of ${before.mine}; ${from.replace(/-1$/, "-2")}'s parent: "${child && child.d.parent}"`);
    R.note(`on the restart: toast "${b.toast().slice(0, 80)}", errors ${b.errs.length}; the colony's own entries (IsoLogic.ents) ${b.w.IsoLogic ? b.w.IsoLogic.ents(b.lists().log, to).length : "?"}`);
    await L.closeAll(b); await b.tab("colonies");
    const tile = b.$$("[data-open]").find((x) => x.dataset.open === to);
    if (tile) { tile.click(); await settle(b.w); await sleep(200); R.note(`the renamed colony's page: ${L.vis(b).replace(/\s+/g, " ").slice(0, 260)}`); }
    // the old name's entries: do they show anywhere? (the Log tab's newest rows, a search for the old name)
    await L.closeAll(b); await b.tab("log"); const lt = L.vis(b); R.note(`Log tab mentions the old name: ${(lt.match(new RegExp(from.replace(/[-]/g, "\\-") + "(?! Founders)", "g")) || []).length} times; "Can't Show" rows: ${(lt.match(/Can't Show/g) || []).length}`);
    R.save({ before, killAt: KILL, after: { bins: bins.length, logs: logs.length, newName: mine(logs, to), oldName: mine(logs, from) } });
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
