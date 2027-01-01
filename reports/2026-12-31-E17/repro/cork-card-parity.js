// E17 part A: Corkbark (apps/reptile/www, rmodel.js) vs the Reptiles dashboard card (cards/reptile-room-card.js, its own
// _model0, on a pretend Home Assistant with the JS copies of reptile_log / reptile_update) on the SAME todo items, in the
// shapes Corkbark writes since Dec 28 (gravid / ovulation / pre-lay shed, brumation, hatchlings, regurgitation, a clutch,
// feeding Not Tracked, Add A Job jobs). Corkbark's Feeding Day is set to Saturday (the card's own rule), so a DIFF is not
// the known Saturday rule. Also the Feeding list / due count and the Money totals. Prints SAME / DIFF rows.
// Run: REPO=<checkout> node repro/cork-card-parity.js   (TZ America/Phoenix is set here)
process.env.TZ = "America/Phoenix";
const fs = require("fs"), path = require("path");
const C = require("./cork-lib.js");
const rig = require("./card-rig.js");
const J = JSON.stringify;
const NOW = Date.parse("2026-12-31T19:00:00Z"); // Thu Dec 31 2026, 12:00 Phoenix
let uid = 1;
const item = (summary, d) => ({ uid: "x" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(d + "T00:00:00-07:00") + h * 3600000;
const L = (id, type, date, more = {}) => item(`${id} ${type}`, { id: `l${uid}`, animalId: id, type, date, sortKey: sk(date), ts: sk(date), ...more });
const A = (name, d) => item(name, { added: "2026-10-01", acquired: "2026-10-01", species: "Ball Python", feedMode: "schedule", feedDays: 7, ...d });
const animals = [
  A("Basic", { id: "basic" }),
  A("Gravid", { id: "gravid", sex: "female" }),
  A("Ovulated", { id: "ovul", sex: "female" }),
  A("Prelay", { id: "prelay", sex: "female" }),
  A("Brumating", { id: "brum", species: "Corn Snake" }),
  A("Hatchling", { id: "hatch", hatched: "2026-12-20", added: "2026-12-20", acquired: "2026-12-20" }),
  A("Regurg", { id: "regurg" }),
  A("Laid", { id: "laid", sex: "female", species: "Leopard Gecko" }),
  A("Untracked", { id: "none", feedMode: "none" }), // as an older writer / the import saved it: no noFeedTracking flag
  A("Untracked2", { id: "none2", feedMode: "none", noFeedTracking: true }), // as Corkbark's Edit Animal saves it
  A("Jobs", { id: "jobs", jobs: [{ id: "j1", name: "Soak", every: 3, start: "2026-12-20" }, { id: "j2", name: "Vet Check", once: true, start: "2026-12-30" }] }),
];
const log = [
  L("basic", "feed", "2026-12-19"),
  L("gravid", "feed", "2026-12-05"), L("gravid", "gravid", "2026-12-20"),
  L("ovul", "feed", "2026-12-05"), L("ovul", "ovul", "2026-12-22"),
  L("prelay", "feed", "2026-12-05"), L("prelay", "blue", "2026-12-12"), L("prelay", "preshed", "2026-12-24"),
  L("brum", "feed", "2026-11-20"), L("brum", "brum", "2026-12-01", { phase: "start" }),
  L("regurg", "refuse", "2026-12-26", { regurg: true, note: "Regurgitated" }),
  L("laid", "feed", "2026-11-20"), L("laid", "gravid", "2026-12-01"), L("laid", "clutch", "2026-12-24", { count: 2 }),
  L("none", "feed", "2026-11-01"),
  L("jobs", "feed", "2026-12-26"),
  L("none2", "feed", "2026-11-01"),
];
(async () => {
  const out = [];
  const p = (s) => { out.push(s); console.log(s); };
  const store = C.seedStore({ animals, log, settings: { feedDay: 6 } });
  const h = await C.boot({ store, now: Date.parse("2026-12-31T12:00:00") });
  await C.sleep(50);
  const m = h.R.model;
  const app = {};
  for (const a of m.animals) app[a.id] = { status: a.status, text: a.statusText, due: a.due || null, jobs: (a.jobList || []).map((j) => `${j.name}${j.isDue ? " DUE" : ""} ${j.next || j.due || ""}`).join("; ") };
  const appRows = (m.todayRows || []).filter((r) => r.kind === "feed" || r.kind === "job").map((r) => `${r.kind}:${(r.a && r.a.id) || "?"}`).sort();
  // the dashboard card on the same items (no feeding-schedule sensor)
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: NOW });
  await r.ready(); await r.tick(50);
  const cm = r.card._model();
  const card = {};
  for (const a of cm.animals) card[a.id] = { status: a.status, text: a.statusText, due: a.due || null, jobs: "" };
  const page = r.text();
  p(`# E17 A1: Corkbark vs the Reptiles card, the same items, Thu Dec 31 2026 12:00 Phoenix, Corkbark Feeding Day Saturday (${C.REPO})`);
  p(`Corkbark errors: ${h.errors.length ? h.errors.slice(0, 3).join(" | ") : "none"}`);
  let diffs = 0;
  for (const id of Object.keys(app)) {
    for (const k of ["status", "text", "due", "jobs"]) {
      const a = J(app[id][k]), b = J((card[id] || {})[k]);
      const same = a === b; if (!same) diffs++;
      p(`${same ? "SAME" : "DIFF"} ${id}.${k}: app ${a} | card ${b}`);
    }
  }
  // what the card's page says for each paused animal (its words on the dashboard)
  const lineOf = (name) => { const i = page.indexOf(name); return i < 0 ? "(not on the page)" : page.slice(i, i + 90); };
  for (const n of ["Gravid", "Ovulated", "Prelay", "Brumating", "Hatchling", "Laid", "Untracked", "Jobs"]) p(`card page near "${n}": ${J(lineOf(n))}`);
  p(`app Today feed/job rows: ${appRows.join(", ")}`);
  const cardDue = cm.animals.filter((a) => a.status === "due" || a.status === "late").map((a) => a.id).sort();
  p(`card animals due or late: ${cardDue.join(", ")}`);
  p(`app animals due or late: ${m.animals.filter((a) => a.status === "due" || a.status === "late").map((a) => a.id).sort().join(", ")}`);
  p(`${diffs} DIFF rows`);
  fs.mkdirSync(path.join(__dirname, "../out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "../out/cork-card-parity.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
