// test6850 (Duet campaign 4, E11 #1, release blocker): Leaflitter's Edit Bin rename moves the colony's log in ONE save. It
// was one whole save of the log per entry (976 file writes and minutes for a 242-entry colony), and an app closed part way
// left most of the history under a name no bin has. Now the bin, every entry of its log and the bins split from it go in
// one journalled save (todo.batch): the phone's files, read back after any one of that save's writes, hold the bin under its
// old name with all of its history, or under the new name with all of it, and the bin split from it follows.
const L = require("./e5leaf.js"), { tick } = L;
const { check, done } = require("./iso-boot.js");
(async () => {
  const a = await L.boot({ now: "2027-01-05T19:00:00" });
  await L.addColony(a, { name: "Rubber Ducky", count: 60 });
  for (let i = 0; i < 8; i++) await L.logEv(a, "Rubber Ducky", "Note", { note: `Check ${i + 1}` });
  const ts = await L.logEv(a, "Rubber Ducky", "Split", { qty: 5, newName: "Rubber Ducky #2" });
  check(/Split 5/.test(ts) && a.bins().some((b) => b.name === "Rubber Ducky #2"), `a bin split from it (${ts})`);
  await L.closeAll(a);
  // Edit Bin → a new name → Save (and Save again when it asks: a new name that reads as another species)
  const rename = async (nm, nw) => {
    await L.open(a, nm); a.$("#editbtn").click(); await tick(120); a.put("#ed_name", nw);
    await a.click("#edsave", 400); if (/Tap Save again/.test(a.toast())) await a.click("#edsave", 400);
    const t = a.toast(); await L.closeAll(a); return t;
  };
  const from = "Rubber Ducky", to = "Colony Alpha";
  const mine = (logs, nm) => logs.filter((x) => x.d.species === nm).length;
  const n0 = mine(a.logs(), from), all0 = a.logs().length;
  check(n0 >= 10, `the colony has its entries (${n0})`);
  // every write of the rename, and the phone's files just after it
  const fsP = a.w.Capacitor.Plugins.Filesystem, ow = fsP.writeFile, snaps = [JSON.parse(JSON.stringify(a.files))], paths = [];
  fsP.writeFile = async (o) => { const r = await ow.call(fsP, o); if (o.directory !== "CACHE") { paths.push(o.path); snaps.push(JSON.parse(JSON.stringify(a.files))); } return r; };
  const t = await rename(from, to);
  fsP.writeFile = ow;
  check(/Renamed From Rubber Ducky/.test(t) && new RegExp(`${n0} Log Entries Moved`).test(t) && !/Not Moved/.test(t), `one toast says it (${t})`);
  check(mine(a.logs(), to) === n0 && mine(a.logs(), from) === 0 && a.logs().length === all0, "all of its entries moved, none left behind or lost");
  const child = a.bins().find((b) => b.name === "Rubber Ducky #2");
  check(child && child.d.parent === to, `the bin split from it points at the new name (${child && child.d.parent})`);
  const logWrites = paths.filter((p) => /(^|\/)log\.json$/.test(p)).length;
  check(logWrites <= 2, `the log is written once, not once per entry (${logWrites} writes of log.json; ${paths.length} writes in all)`);
  // the app closed after any one write: all of it, or none of it
  for (let i = 0; i < snaps.length; i++) {
    const b = await L.boot({ files: snaps[i], now: "2027-01-05T19:10:00" });
    const logs = b.logs(), bins = b.bins(), nb = bins.find((x) => x.name === to), ob = bins.find((x) => x.name === from), ch = bins.find((x) => x.name === "Rubber Ducky #2");
    const before = !!ob && !nb && mine(logs, from) === n0 && mine(logs, to) === 0 && ch && ch.d.parent === from;
    const after = !!nb && !ob && mine(logs, to) === n0 && mine(logs, from) === 0 && ch && ch.d.parent === to;
    check(before || after, `closed after write ${i} of ${snaps.length - 1} (${i ? paths[i - 1] : "none yet"}): ${before ? "old name, all of it" : after ? "new name, all of it" : `HALF: under new ${mine(logs, to)}, under old ${mine(logs, from)}, bins ${bins.map((x) => x.name).join(", ")}`}`);
    check(logs.length === all0, `and no entry lost (${logs.length} of ${all0})`);
    b.w.close();
  }
  // the same rename refused part way (the phone won't save): nothing changes
  const t2s = a.files; const bad = fsP.writeFile; let failAt = 0;
  fsP.writeFile = async (o) => { if (o.directory !== "CACHE" && ++failAt === 2) throw new Error("No space left on device"); return bad.call(fsP, o); };
  const t2 = await rename(to, "Colony Beta");
  fsP.writeFile = bad; void t2s;
  const stayed = a.bins().some((b) => b.name === to) && !a.bins().some((b) => b.name === "Colony Beta") && mine(a.logs(), to) === n0 && mine(a.logs(), "Colony Beta") === 0;
  check(/⚠️ Not Saved/.test(t2) && stayed, `a save the phone refuses says so and moves nothing (${t2})`);
  await tick(50);
  done("test6850");
})().catch((e) => { console.error(e); process.exit(1); });
