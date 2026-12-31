// E13: two windows of the same app on one phone storage (two jsdom windows sharing one set of files / one localStorage).
// Window A logs an entry, then window B (opened before A's save, never reloaded) logs another. Which survive a cold start?
// (On the phones this can't happen: Android's MainActivity is singleTask, and the iPhone / iPad apps set
// UIApplicationSupportsMultipleScenes false. It can in a browser preview, which keeps its data in localStorage.)
//   REPO=<checkout> node two-windows.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot"), C = require("./cork-lib"), L = require("./leaf-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  // Siphon
  { S.setNow("2027-01-04T08:00:00"); const p = {}; const h = await S.boot(p); await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } }); await S.tick(100); await h.close();
    const files = p.files; const A = await S.boot({ files, ls: { ...p.ls } }), B = await S.boot({ files, ls: { ...p.ls } }); await S.tick(200);
    const ra = await A.send("fish_log", { tank: "Alpha", type: "wc", pct: 30, date: "2027-01-04" }); await S.tick(100);
    const rb = await B.send("fish_log", { tank: "Alpha", type: "feed", date: "2027-01-04" }); await S.tick(100);
    const c = await S.boot({ files, ls: { ...p.ls } }); await S.tick(200);
    const log = JSON.parse(files["fishroom/log.json"]).map((x) => x.summary);
    say(`Siphon: A ${ra.ok ? "saved" : ra.error} the water change, B ${rb.ok ? "saved" : rb.error} the feeding → after a cold start: ${log.join(" / ")} · says "${c.toast()}"`); }
  // Corkbark (its browser preview keeps the data in localStorage: one shared store)
  { const o = { now: Date.parse("2027-01-04T09:00:00") }; const T = await C.boot(o); await T.addAnimal("Noodle"); const id = T.recs()[0].id; const store = T.dump();
    const A = await C.boot({ store, now: o.now }); const sharedLS = A.w.localStorage;
    const B = await C.boot({ store, now: o.now, setup: (w) => { Object.defineProperty(w, "localStorage", { value: sharedLS, configurable: true }); } });
    await A.openAnimal(id); await C.act(A, "quickfeed", { id }, 200); await B.openAnimal(id); await C.act(B, "quickrefuse", { id }, 200);
    const log = JSON.parse(sharedLS.getItem("reptileroom/log.json")).map((x) => x.summary);
    say(`Corkbark (browser preview): A logged Fed, B logged Refused → saved log: ${log.join(" / ")}`); }
  // Leaflitter
  { const p = {}; const a = await L.boot(p); await L.addColony(a, { name: "Dairy Cow", count: 20 }); await L.closeAll(a); await a.close();
    const files = p.files; const A = await L.boot({ files, ls: { ...p.ls } }), B = await L.boot({ files, ls: { ...p.ls } });
    const ta = await L.logEv(A, "Dairy Cow", "Count Update", { qty: 30 }); const tb = await L.logEv(B, "Dairy Cow", "Count Update", { qty: 40 });
    const c = await L.boot({ files, ls: { ...p.ls } });
    say(`Leaflitter: A "${ta}", B "${tb}" → after a cold start: ${c.lists().log.map((x) => x.summary).join(" / ")} · count ${c.bins()[0].d.count}`); }
  fs.writeFileSync(path.join(OUT, "two-windows.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
