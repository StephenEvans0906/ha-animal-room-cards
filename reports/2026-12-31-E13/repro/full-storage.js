// E13: low storage on each app's main save paths. Two kinds of "full": the write is refused (nothing written), or Android
// empties the file and then the write fails ("truncate"). For each: what the app says, whether the screen still shows the
// change (it must not: it wasn't saved), and after space is freed: one more save, then a cold start: nothing lost, nothing half.
//   REPO=<checkout> node full-storage.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot"), C = require("./cork-lib"), L = require("./leaf-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const full = (phone, mode) => (p, d) => { if (!/^(fishroom|reptileroom)\//.test(p)) return; if (mode === "truncate" && typeof d === "string") phone.files[p] = ""; const e = new Error("No space left on device"); e.code = "ENOSPC"; throw e; };
(async () => {
  // ---------- Siphon ----------
  S.setNow("2027-01-04T08:00:00");
  const sp = {}; const s0 = await S.boot(sp);
  await s0.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } });
  await s0.send("fish_log", { tank: "Alpha", type: "wc", pct: 25, date: "2027-01-03" }); await S.tick(100); await s0.close();
  const nl = (files) => { try { return JSON.parse(files["fishroom/log.json"]).length; } catch (e) { return "unreadable"; } };
  for (const mode of ["refuse", "truncate"]) {
    const p = { files: JSON.parse(JSON.stringify(sp.files)), ls: { ...sp.ls } }; const h = await S.boot(p); await S.tick(200);
    p.onWrite = full(p, mode);
    const r = await h.send("fish_log", { tank: "Alpha", type: "wc", pct: 40, date: "2027-01-04" }).catch((e) => ({ threw: e.message }));
    await S.tick(200); const t1 = h.toast(); const shown = h.card()._items("todo.fish_log").length;
    p.onWrite = null;
    const r2 = await h.send("fish_log", { tank: "Alpha", type: "feed", date: "2027-01-04" }).catch((e) => ({ threw: e.message }));
    await S.tick(200); await h.close();
    const b = await S.boot(p); await S.tick(300);
    say(`Siphon · ${mode}: save → ${JSON.stringify(r).slice(0, 140)} · toast "${t1}" · log shown ${shown} (was 1)\n   space freed, next save ${r2 && r2.ok ? "ok" : JSON.stringify(r2).slice(0, 100)} · cold start: log ${nl(p.files)} (expect 2) · says "${b.toast()}"`);
    await b.close();
  }
  // ---------- Corkbark ----------
  const NOW = Date.parse("2027-01-04T09:00:00");
  const co = { native: true, files: {}, now: NOW }; const c0 = await C.boot(co);
  await c0.addAnimal("Noodle"); const cid = c0.recs()[0].id; await c0.openAnimal(cid); await C.act(c0, "quickfeed", { id: cid }, 200);
  const cseed = { ...co.files }, cls = c0.dump();
  for (const mode of ["refuse", "truncate"]) {
    const ph = { files: { ...cseed } }; const T = await C.boot({ native: true, files: ph.files, store: cls, now: NOW, onWrite: (...a) => { if (ph.onWrite) ph.onWrite(...a); } });
    const nlog = () => T.R.db.lists.log.length;
    ph.onWrite = full(ph, mode);
    await T.openAnimal(cid); const l0 = nlog(); await C.act(T, "quickfeed", { id: cid }, 300); const t1 = T.toast(), shown = nlog();
    ph.onWrite = null;
    T.setNow(NOW + 3600e3); await T.openAnimal(cid); await C.act(T, "quickrefuse", { id: cid }, 300); const t2 = T.toast();
    const b = await C.boot({ native: true, files: ph.files, store: T.dump(), now: NOW + 7200e3 }); await C.sleep(300);
    say(`Corkbark · ${mode}: Fed → toast "${t1}" · log shown ${shown} (was ${l0})\n   space freed, Refused → "${t2}" · cold start: log ${b.R.db.lists.log.length} (expect ${l0 + 1}) · animals ${b.R.db.lists.animals.length} · says "${b.toasts.join(" | ")}"`);
  }
  // ---------- Leaflitter ----------
  const lp = {}; const l0 = await L.boot(lp); await L.addColony(l0, { name: "Dairy Cow", count: 20 }); await L.closeAll(l0); await l0.close();
  for (const mode of ["refuse", "truncate"]) {
    const p = { files: JSON.parse(JSON.stringify(lp.files)), ls: { ...lp.ls } }; const a = await L.boot(p); await L.tick(200);
    const n0 = a.lists().log.length;
    p.onWrite = full(p, mode);
    const t1 = await L.logEv(a, "Dairy Cow", "Count Update", { qty: 30 }); const shown = a.lists().log.length;
    p.onWrite = null; await L.closeAll(a);
    const t2 = await L.logEv(a, "Dairy Cow", "Count Update", { qty: 31 }); await L.closeAll(a); await a.close();
    const b = await L.boot(p); await L.tick(300);
    say(`Leaflitter · ${mode}: Count Update → toast "${t1}" · log shown ${shown} (was ${n0})\n   space freed, next → "${t2}" · cold start: log ${b.lists().log.length} (expect ${n0 + 1}) · count ${JSON.stringify(b.bins()[0] && b.bins()[0].d.count)} · says "${b.toast()}"`);
    await b.close();
  }
  fs.writeFileSync(path.join(OUT, "full-storage.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
