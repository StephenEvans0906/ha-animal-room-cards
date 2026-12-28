// R11 part C (new since R10): the In Blue safety net (a0bb7a32), Corkbark (rmodel.js) and the Reptiles card side by side.
// A snake logged In Blue N days ago with no shed since: status, due date, alert, and whether Today lists it.
// Run: REPO=<checkout> node r11-blue.js   (output OUT/out/r11-blue.txt)
const fs = require("fs"), path = require("path");
const L = require("../lib.js"), CR = require("../card-rig.js");
const { item, seedStore, sleep } = L;
const out = []; const say = (s) => { out.push(s); console.log(s); };
const addDays = (d, n) => { const t = new Date(d + "T12:00:00Z"); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const TODAY = "2026-12-21";
(async () => {
  const cases = [
    ["blue 13 days ago", 13, {}, []],
    ["blue 14 days ago", 14, {}, []],
    ["blue 20 days ago", 20, {}, []],
    ["blue 20 days ago, shed 2 days ago", 20, {}, [["shed", 2]]],
    ["blue 20 days ago, refused 18 days ago (before blue? no: after)", 20, {}, [["refuse", 18]]],
    ["blue 20 days ago, feeding Logged No Schedule", 20, { feedMode: "log" }, []],
    ["blue 20 days ago, No Feed Tracking", 20, { feedMode: "none", noFeedTracking: true }, []],
    ["blue 20 days ago, brumating since 30 days", 20, { brum: [{ start: addDays(TODAY, -30) }] }, []],
  ];
  for (const [label, n, extra, more] of cases) {
    const rex = { id: "rex", name: "Rex", species: "Ball Python", group: "snake", feedDays: 7, feedMode: "schedule", acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, ...extra };
    const ent = [["feed", 30], ["blue", n], ...more].map(([t, d], i) => ({ id: "e" + i, animalId: "rex", type: t, date: addDays(TODAY, -d), sortKey: Date.parse(addDays(TODAY, -d) + "T15:00:00Z") + i, updated: 1, v: 1, ...(t === "feed" ? { prey: "Small Rat" } : {}) }));
    const T = await L.boot({ store: seedStore({ animals: [item("Rex", rex, "u-rex")], log: ent.map((e) => item(`${e.date} · Rex · ${e.type}`, e, "u-" + e.id)), settings: { pro: true } }), now: Date.parse(TODAY + "T15:00:00") });
    const a = T.R.model.byId.rex, tr = T.R.model.todayRows.filter((r) => r.a && r.a.id === "rex").map((r) => `${r.kind}: ${r.text}`);
    const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: rex }], "todo.reptile_log": ent.map((e) => ({ uid: "l" + e.id, summary: `${e.date} · Rex · ${e.type}`, description: e })) });
    await h.ready();
    const cm = (h.card._model0().animals || []).find((x) => x.id === "rex") || {};
    say(`${label}:\n   Corkbark: status ${a.status} · "${a.statusText}" · due ${a.due || "-"} · alerts ${JSON.stringify(a.alerts.map((x) => x.text))} · Today ${JSON.stringify(tr)}\n   card:     status ${cm.status} · "${cm.statusText}" · due ${cm.due || "-"} · alerts ${JSON.stringify(cm.alerts)}`);
  }
  const OUT = path.join(__dirname, "..", "..", "out"); fs.writeFileSync(path.join(OUT, "r11-blue.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
