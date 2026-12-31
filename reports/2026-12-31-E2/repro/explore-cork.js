const L = require("./lib.js"), J = L.J;
const tz = process.env.TZ || "America/Phoenix"; L.setTZ(tz);
(async () => {
  const c = await L.corkbark({ now: "2026-12-31T20:00:00" });
  await c.addAnimal("Leapy", { a_feed: "7", a_acq: "2024-03-15", a_hatch: "2024-02-29", a_species: "Ball Python" });
  await c.addAnimal("Kyle", { a_feed: "2", a_acq: "2026-01-01", a_hatch: "2025-12-31", a_species: "Veiled Chameleon" });
  const R = c.R, A = R.db.lists.animals;
  const set = (name, f) => { const it = A.find((x) => x.summary === name), d = JSON.parse(it.description); f(d); it.description = J(d); };
  set("Kyle", (d) => { d.bulbs = [{ id: "b1", kind: "uvb", type: "t5", months: 12, installed: "2026-01-31" }]; d.gear = [{ name: "Water Bowl", every: 30, last: "2026-12-01" }]; d.care = { ...(d.care || {}), mist: 2 }; d.careSet = { ...(d.careSet || {}), mist: "2026-12-30" }; d.checkup = 12; d.jobs = [{ id: "j-fri", name: "Fri Clean", weekdays: [5], every: 7, unit: "d", start: "2026-12-01" }]; });
  set("Leapy", (d) => { d.checkup = 12; });
  const feeds = [["Leapy", "2026-12-25"], ["Kyle", "2026-12-30"]];
  for (const [n, date] of feeds) { const a = A.find((x) => x.summary === n), id = JSON.parse(a.description).id; R.db.lists.log.push({ uid: `l-${n}`, summary: "feed", status: "needs_action", description: J({ id: `l-${n}`, animalId: id, type: "feed", date, prey: "Mouse" }) }); }
  const lid = JSON.parse(A.find((x) => x.summary === "Leapy").description).id;
  [["2026-11-01", 1500], ["2026-12-01", 1550], ["2027-01-01".replace("2027-01-01", "2026-12-28"), 1560]].forEach(([d, g], i) => R.db.lists.log.push({ uid: `w${i}`, summary: "weight", status: "needs_action", description: J({ id: `w${i}`, animalId: lid, type: "weight", date: d, grams: g }) }));
  R.db.lists.log.push({ uid: "v1", summary: "vet", status: "needs_action", description: J({ id: "v1", animalId: lid, type: "vet", date: "2026-02-28" }) });
  R.db.settings.remind = { on: true, hour: 8 }; await R.db.save(); R.refresh();
  for (const t of ["2026-12-31T23:59:00", "2027-01-01T00:01:00"]) {
    c.setNow(t); await c.tick(50);
    console.log("=====", t, tz, R.model.today);
    console.log("TODAY:", (await c.tab("today")).slice(0, 1200));
    console.log("ANIMALS:", (await c.tab("animals")).slice(0, 800));
    for (const a of R.model.active) { await c.click(`[data-act="animal"][data-id="${a.id}"]`).catch(() => {}); console.log(`PAGE ${a.name}:`, c.text().slice(0, 1500)); }
    console.log("PLAN:", J(R.reminderPlan().map((p) => [p.extra.wall, new Date(p.schedule.at).toString().slice(0, 24), p.title, p.body])));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
