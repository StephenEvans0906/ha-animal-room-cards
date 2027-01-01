// Reptiles card feeding pauses (test6970, Duet E17 #1): the dashboard card knows Corkbark's feeding pauses and waits, so a
// gravid, ovulated, pre-lay, brumating or just-hatched animal is never Feed Overdue there while Corkbark says Feeding Paused.
// The card's rules are a copy of rmodel.js build (rmodel.js isn't in the dashboard bundle); this runs both on the same lists
// (Corkbark's Feeding Day Saturday, the card's own rule), so change them together.
process.env.TZ = "America/Phoenix";
const assert = require("assert");
const rig = require("./reptile-rig.js");
const RM = require("../apps/reptile/www/rmodel.js");
const J = JSON.stringify;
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
  A("Woke Up", { id: "woke", species: "Corn Snake" }),
  A("Hatchling", { id: "hatch", hatched: "2026-12-20", added: "2026-12-20", acquired: "2026-12-20" }),
  A("Hatch Shed", { id: "hshed", hatched: "12/15/2026", added: "2026-12-15", acquired: "2026-12-15" }),
  A("Regurg", { id: "regurg" }),
  A("Laid", { id: "laid", sex: "female", species: "Leopard Gecko" }),
  A("Old Sign", { id: "oldsign", sex: "female" }),
  A("Untracked", { id: "none", feedMode: "none" }), // as Corkbark's Import A Spreadsheet stores Not Tracked: no noFeedTracking
  A("Refused", { id: "refused" }),
];
const log = [
  L("basic", "feed", "2026-12-19"),
  L("gravid", "feed", "2026-12-05"), L("gravid", "gravid", "2026-12-20"),
  L("ovul", "feed", "2026-12-05"), L("ovul", "ovul", "2026-12-22"),
  L("prelay", "feed", "2026-12-05"), L("prelay", "blue", "2026-12-12"), L("prelay", "preshed", "2026-12-24"),
  L("brum", "feed", "2026-11-20"), L("brum", "brum", "2026-12-01", { phase: "start" }),
  L("woke", "feed", "2026-11-01"), L("woke", "brum", "2026-11-05", { phase: "start" }), L("woke", "brum", "2026-12-28", { phase: "end" }),
  L("hshed", "shed", "2026-12-27"),
  L("regurg", "refuse", "2026-12-26", { regurg: true, note: "Regurgitated" }),
  L("laid", "feed", "2026-11-20"), L("laid", "gravid", "2026-12-01"), L("laid", "clutch", "2026-12-24", { count: 2 }),
  L("oldsign", "feed", "2026-08-01"), L("oldsign", "gravid", "2026-08-20"), // (over 90 days: back on the list)
  L("none", "feed", "2026-11-01"),
  L("refused", "feed", "2026-12-12"), L("refused", "refuse", "2026-12-19"), L("refused", "refuse", "2026-12-26"), L("refused", "refuse", "2026-12-29"),
];
(async () => {
  const app = RM.build({ animals, log, freezer: [] }, { today: "2026-12-31", settings: { feedDay: 6 } });
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: Date.parse("2026-12-31T19:00:00Z") });
  await r.ready(); await r.tick(30);
  const m = r.card._model(), card = Object.fromEntries(m.animals.map((a) => [a.id, a]));
  const PAUSE = ["brum", "gravid", "firstshed", "blue"];
  for (const a of app.animals) {
    const c = card[a.id];
    assert.ok(c, `${a.id} on the card`);
    // paused in Corkbark ⇔ paused on the card (no due date, off the feeding list)
    assert.strictEqual(!c.due && (PAUSE.includes(c.status) || c.noFeedTracking), PAUSE.includes(a.status) || a.feedMode === "none", `${a.id}: paused as in Corkbark (app ${a.status} "${a.statusText}", card ${c.status} "${c.statusText}")`);
    if (a.due) assert.strictEqual(c.due, a.due, `${a.id}: the same next feed (app "${a.statusText}", card "${c.statusText}")`);
    if (["ok", "due", "late"].includes(a.status)) assert.strictEqual(c.status, a.status, `${a.id}: ${a.status}`);
  }
  assert.strictEqual(card.gravid.statusText, "Gravid 11 Days Ago, Feeding Paused");
  assert.strictEqual(card.ovul.statusText, "Ovulated 9 Days Ago, Feeding Paused");
  assert.strictEqual(card.prelay.statusText, "Pre-lay Shed 7 Days Ago, Feeding Paused", "a pre-lay shed ends In Blue, as a shed");
  assert.strictEqual(card.brum.statusText, "Brumating Since Dec 1, Feeding Paused");
  assert.strictEqual(card.hatch.statusText, "Hatched 11 Days Ago · First Feed After Its First Shed");
  assert.strictEqual(card.hshed.due, "2027-01-02", "a hatchling's first feed: the Saturday after its first shed");
  assert.strictEqual(card.woke.due, "2027-01-09", "out of brumation: a week after it ended (Dec 28), then the Saturday");
  assert.strictEqual(card.laid.statusText, "Next Feed Sat, Jan 2", "after the clutch: a week later");
  assert.strictEqual(card.regurg.statusText, "Next Feed Sat, Jan 9", "after a regurgitation: two weeks");
  assert.ok(card.regurg.alerts.some((x) => /^Regurgitated .*Let It Rest, Next Meal Smaller$/.test(x)), "the regurgitation alert, as Corkbark");
  assert.strictEqual(card.oldsign.status, "late", "a gravid sign over 90 days old no longer pauses feeding");
  assert.strictEqual(card.none.statusText, "Feeding Not Tracked", "Feeding Mode none is Not Tracked, in Corkbark's words");
  assert.ok(card.none.noFeedTracking && !card.none.due);
  // (Corkbark's wording wins on the card: Stephen, Jan 1 2027)
  const appBy = Object.fromEntries(app.animals.map((a) => [a.id, a]));
  ["gravid", "ovul", "prelay", "brum", "hatch", "none"].forEach((k) => assert.strictEqual(card[k].statusText, appBy[k].statusText, `${k}: Corkbark's words`));
  assert.ok(card.refused.alerts.includes("3 Refusals In A Row"));
  // the Feeding list and the due list hold only what Corkbark has due
  const due = m.animals.filter((a) => a.status === "due" || a.status === "late").map((a) => a.id).sort();
  assert.strictEqual(J(due), J(app.animals.filter((a) => a.status === "due" || a.status === "late").map((a) => a.id).sort()), "the same animals due or late");
  const feeds = r.card.dueSchedule(1)[0].items.filter((x) => x.kind === "feed").map((x) => x.animal).sort();
  assert.strictEqual(J(feeds), J(["Basic", "Old Sign"]), "today's feeds");
  const page = r.text();
  assert.ok(!/Gravid[^·]*Overdue/.test(page.slice(page.indexOf("Gravid"), page.indexOf("Gravid") + 60)), "Gravid isn't Overdue on the page");
  // Home Assistant's feeding schedule never puts a paused animal back on the list
  const r2 = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: Date.parse("2026-12-31T19:00:00Z") });
  r2.hass.states["sensor.reptile_feeding_schedule"] = { state: "ok", attributes: { today: "2026-12-31", animals: [{ id: "gravid", due: "2026-12-12", last: "2026-12-05 feed" }, { id: "basic", due: "2026-12-24", last: "2026-12-19 feed" }] } };
  r2.card.hass = { ...r2.hass }; await r2.tick(30);
  const m2 = r2.card._model(), g2 = m2.animals.find((a) => a.id === "gravid");
  assert.strictEqual(m2.animals.find((a) => a.id === "basic").due, "2026-12-24", "(the schedule is read)");
  assert.ok(!g2.due && g2.status === "blue", "gravid stays paused with Home Assistant's schedule too");
  // Edit Animal: No Feed Tracking turned off on a Feeding Mode "none" record puts it back on a schedule (Corkbark reads
  // feedMode first), and turned on writes "none" too
  const un = r.data["todo.reptiles"].find((i) => i.summary === "Untracked").uid;
  await r.click(`[data-open="${un}"]`, 30); await r.click("#editbtn", 30);
  assert.strictEqual(r.$("ed_nofeed").checked, true, "shown as not tracked");
  r.set("ed_nofeed", false); await r.click("#edsave", 80);
  assert.ok(/^✅ Saved/.test(r.last()), r.last());
  let rec = r.animal("Untracked");
  assert.ok(rec.feedMode === "schedule" && rec.noFeedTracking === false, "back on a schedule: " + J(rec));
  assert.strictEqual(RM.build({ animals: r.data["todo.reptiles"], log: r.data["todo.reptile_log"] }, { today: "2026-12-31" }).animals.find((a) => a.id === "none").feedMode, "schedule", "Corkbark agrees");
  await r.click("#editbtn", 30); r.set("ed_nofeed", true); await r.click("#edsave", 80);
  rec = r.animal("Untracked");
  assert.ok(rec.feedMode === "none" && rec.noFeedTracking === true, "not tracked, both fields: " + J(rec));
  console.log("test6970 ok");
})().catch((e) => { console.error(e); process.exit(1); });
