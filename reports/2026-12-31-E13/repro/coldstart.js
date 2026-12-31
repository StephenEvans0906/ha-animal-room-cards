// E13: taps from outside the app into a cold start: a reminder's buttons (Fed / Tend / a plain tap), delivered the way
// Capacitor delivers a tap that came while the app was closed (kept, then handed to the listener the moment it is added),
// Siphon's widget ticks (SiphonWidget.takeQueue at start), and a label's link (getLaunchUrl). For each: where the app opens,
// what it logs, and whether a second delivery of the same tap logs twice.
//   REPO=<checkout> node coldstart.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot"), C = require("./cork-lib"), L = require("./leaf-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const LNK = "LocalNotifications:localNotificationActionPerformed";
(async () => {
  // ---------- Corkbark: Noodle due a feed today ----------
  {
    const NOW = Date.parse("2027-01-11T09:00:00");
    const o = { native: true, files: {}, now: Date.parse("2027-01-04T09:00:00") }; const T = await C.boot(o); await T.addAnimal("Noodle"); const id = T.recs()[0].id;
    await T.openAnimal(id); await C.act(T, "quickfeed", { id }, 150); await T.tab("animals"); const ls = T.dump(), files = { ...o.files };
    const ev = (act) => ({ actionId: act, notification: { id: 4242, extra: { animal: id, day: "2027-01-11" } } });
    for (const act of ["tap", "fed"]) {
      const f = JSON.parse(JSON.stringify(files)); const o2 = { native: true, files: f, store: ls, now: NOW, retained: { [LNK]: ev(act) } };
      const A = await C.boot(o2); await C.sleep(500);
      const n1 = A.R.db.lists.log.length; A.fire(LNK, ev(act)); await C.sleep(400); const n2 = A.R.db.lists.log.length;
      say(`Corkbark · reminder "${act}" into a cold start: opens "${A.text("#app").slice(0, 60)}" · log ${files ? JSON.parse(files["reptileroom/log.json"]).length : "?"} → ${n1} · same tap again → ${n2} · toasts "${A.toasts.join(" | ")}"`);
    }
    // a label link
    { const A = await C.boot({ native: true, files: JSON.parse(JSON.stringify(files)), store: ls, now: NOW, launchUrl: `corkbark://a/${id}` }); await C.sleep(500); say(`Corkbark · corkbark://a/${id} at a cold start: opens "${A.text("#app").slice(0, 60)}"`); }
  }
  // ---------- Leaflitter: Dairy Cow with Misting due ----------
  {
    L.setNow("2027-01-04T08:00:00");
    const p = {}; const a = await L.boot(p); await L.addColony(a, { name: "Dairy Cow", count: 20 }); await L.closeAll(a);
    const b = a.bins()[0]; await a.close();
    L.setNow("2027-01-11T08:00:00");
    const ev = (act) => ({ actionId: act, notification: { id: 777, extra: { binId: b.d.id, bin: b.name, ev: "Misted & Fed", day: "2027-01-11" } } });
    for (const act of ["tap", "tend"]) {
      const ph = { files: JSON.parse(JSON.stringify(p.files)), ls: { ...p.ls }, retained: { [LNK]: ev(act) } };
      const A = await L.boot(ph); await L.tick(500);
      const n1 = A.lists().log.length; A.fire(LNK, ev(act)); await L.tick(400); const n2 = A.lists().log.length;
      const st = A.card()._state;
      say(`Leaflitter · reminder "${act}" into a cold start: open colony "${st.open || "(none)"}" tab "${st.tab || st.appTab || ""}" · log ${JSON.parse(p.files["fishroom/log.json"]).length} → ${n1} · same tap again → ${n2} · toast "${A.toast()}" · errors ${A.errors.length}`);
    }
    { const A = await L.boot({ files: JSON.parse(JSON.stringify(p.files)), ls: { ...p.ls }, launchUrl: `leaflitter://colony/${b.d.id}` }); await L.tick(500); say(`Leaflitter · leaflitter://colony/${b.d.id} at a cold start: open colony "${A.card()._state.open || "(none)"}"`); }
  }
  // ---------- Siphon: a reminder tap, and widget ticks waiting in the queue ----------
  {
    S.setNow("2027-01-04T08:00:00");
    const p = {}; const h = await S.boot(p); await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } }); await h.send("fish_log", { tank: "Alpha", type: "wc", pct: 25, date: "2026-12-20" }); await S.tick(150);
    const rows = h.card().widgetRows ? h.card().widgetRows() : []; await h.close();
    S.setNow("2027-01-04T09:00:00");
    // (Siphon's reminders are its own native plugin (SiphonReminders): a tap opens the app and a Log It press goes into the
    //  widget's queue, taken at start: the widget queue below is that path. LocalNotifications is only an older shell's.)
    const row = rows.find((r) => r.log) || rows[0];
    if (!row) say("Siphon · widget: no widget row to tick"); else {
      const ph = { files: JSON.parse(JSON.stringify(p.files)), ls: { ...p.ls }, forcePro: true, widgetQueue: [{ row, date: "2027-01-04", at: S.clockNow() - 60000 }] };
      const A = await S.boot(ph); await S.tick(1500);
      const wc = A.recs("log").filter((x) => x.d.type === "wc").length;
      say(`Siphon · a widget tick (${row.title || row.text}) waiting at a cold start: water changes in the log ${wc} (was 1) · toast "${A.toast()}" · queue left ${JSON.stringify(ph.widgetQueue)}`);
      await A.close();
      // the app killed while it saves the ticks it has just taken from the widget
      const ph2 = { files: JSON.parse(JSON.stringify(p.files)), ls: { ...p.ls }, forcePro: true, widgetQueue: [{ row, date: "2027-01-04", at: S.clockNow() - 60000 }] };
      let dead = false; ph2.onWrite = (path) => { if (dead) throw new Error("killed"); if (/fishroom\/log\.json/.test(path) && ph2.widgetQueue.length === 0) { dead = true; throw new Error("killed"); } };
      const B = await S.boot(ph2); await S.tick(1500); ph2.onWrite = null; await B.close();
      const B2 = await S.boot({ files: ph2.files, ls: ph2.ls, forcePro: true, widgetQueue: ph2.widgetQueue }); await S.tick(1200);
      say(`Siphon · killed while saving a widget tick it took at start: next start water changes ${B2.recs("log").filter((x) => x.d.type === "wc").length} (was 1) · widget queue ${JSON.stringify(ph2.widgetQueue)} · says "${B2.toast()}"`);
    }
  }
  fs.writeFileSync(path.join(OUT, "coldstart.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
