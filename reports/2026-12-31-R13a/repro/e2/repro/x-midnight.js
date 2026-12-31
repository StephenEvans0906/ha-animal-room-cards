// E2: the app left open (or in the background) over midnight Dec 31 → Jan 1: does it draw the new day by itself when the
// phone comes back to it (Siphon: visibilitychange / resume → newDay; Leaflitter: resume)? The clock is moved without
// asking the app to redraw, then the app's own wake-up path is fired. Run: REPO=<checkout> TZ=<zone> node x-midnight.js
const L = require("./lib.js");
const TZ = process.env.TZ || "America/Phoenix"; L.setTZ(TZ);
const T = L.results();
(async () => {
  const h = await L.siphon({ now: "2026-12-31T23:59:00" });
  await L.siphonSeed(h, [["Reef", { group: "Fish", wcDays: 7, livestock: [] }]]);
  await L.siphonLogs(h, [["Reef", { type: "wc", pct: 30, date: "2026-12-25" }]]);
  await h.tab("today");
  h.C.set("2027-01-01T06:30:00"); // the phone sat over midnight; nothing told the app yet
  Object.defineProperty(h.w.document, "hidden", { value: false, configurable: true });
  h.w.document.dispatchEvent(new h.w.Event("visibilitychange")); await h.tick(400);
  const td = L.srText(h.card().shadowRoot);
  T.ok(`${TZ} Siphon: back on screen at 6:30 AM Jan 1, Today is Friday, January 1 with the water change due`, /Friday, January 1/.test(td) && /Water Change/.test(td), td.slice(0, 200));
  const i = await L.leaflitter({ files: { "fishroom/tanks.json": JSON.stringify([{ uid: "u", summary: "Zebra", status: "needs_action", description: JSON.stringify({ id: "b", added: "2026-01-01", last_care: "2026-12-30", count: 5, v: 1, every: { mist: 2 } }) }]), "fishroom/log.json": "[]" }, now: "2026-12-31T23:59:00" });
  await i.tab("today");
  i.C.set("2027-01-01T06:30:00");
  (i.listeners.resume || []).forEach((f) => f()); await i.tick(400);
  const lt = i.text();
  T.ok(`${TZ} Leaflitter: resumed at 6:30 AM Jan 1, Today shows Zebra's misting Due Today`, /Misted \+ FedDue Today/.test(lt), lt.slice(0, 200));
  const c = await L.corkbark({ now: "2026-12-31T23:59:00" });
  await c.addAnimal("Leapy", { a_feed: "7", a_acq: "2026-01-01" });
  const aid = JSON.parse(c.R.db.lists.animals[0].description).id;
  c.R.db.lists.log.push({ uid: "f0", summary: "feed", status: "needs_action", description: JSON.stringify({ id: "f0", animalId: aid, type: "feed", date: "2026-12-25" }) }); await c.R.db.save(); c.R.refresh(); c.R.render();
  await c.click('[data-act="tab"][data-t="today"]');
  c.C.set("2027-01-01T06:30:00");
  T.ok(`${TZ} Corkbark: the app listens for resume`, (c.listeners.resume || []).length > 0, Object.keys(c.listeners));
  (c.listeners.resume || []).forEach((f) => f()); await c.tick(300);
  const ct = c.text();
  T.ok(`${TZ} Corkbark: resumed at 6:30 AM Jan 1, Today shows Leapy's feed Due Today`, /Feed Due Today/.test(ct), ct.slice(0, 200));
  process.exit(T.print(`x-midnight ${TZ}`) ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(2); });
