// R11 part U (new, two readers): the In Blue safety net added after R10 (a0bb7a32: 14 days In Blue with no shed logged
// brings the snake back to the feeding list with "In Blue N Days: Log The Shed", Corkbark rmodel.js:366-401 and the card
// cards/reptile-room-card.js:229-251). The SAME Home Assistant items opened by Corkbark and by the Reptiles card: is the
// snake paused or back on the list, and is the alert the same? (The due DATE differs on purpose: the card's Saturday
// feeding rule, nextSat; only paused / on the list / alert are compared.) Includes a blue entry dated "12/01/2026"
// (an older writer's date shape) and one after a shed.
//   REPO=<checkout> node cork-blue-readers.js   (output OUT/out/cork-blue-readers.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js"), rig = require("./card-rig.js");
const OUT = path.resolve(__dirname, ".."), REPO = C.REPO, J = JSON.stringify;
const NOW = Date.parse("2026-12-21T19:00:00Z"); // Mon Dec 21 2026, 12:00 Phoenix (the card rig's clock)
let uid = 1;
const item = (summary, d) => ({ uid: "x" + uid++, summary, status: "needs_action", description: J(d) });
const sk = (d, h = 9) => Date.parse(String(d).replace(/^(\d\d)\/(\d\d)\/(\d{4})$/, "$3-$1-$2") + "T00:00:00-07:00") + h * 3600000;
const animals = [], log = [];
const add = (id, name, blueDate, extra = {}, more = []) => {
  animals.push(item(name, { id, species: "Ball Python", feedDays: 7, prey: "Small Rat", ...extra }));
  log.push(item(`${name} fed`, { id: `${id}-f`, animalId: id, type: "feed", date: "2026-11-20", sortKey: sk("2026-11-20"), ts: sk("2026-11-20") }));
  if (blueDate) log.push(item(`${name} blue`, { id: `${id}-b`, animalId: id, type: "blue", date: blueDate, sortKey: sk(blueDate, 10), ts: sk(blueDate, 10) }));
  for (const m of more) log.push(item(`${name} ${m.type}`, { id: `${id}-${m.type}`, animalId: id, ...m, sortKey: sk(m.date, 11), ts: sk(m.date, 11) }));
};
add("b13", "Blue13", "2026-12-08");
add("b14", "Blue14", "2026-12-07");
add("b20", "Blue20", "2026-12-01");
add("bmd", "BlueText", "12/01/2026");
add("bsh", "BlueShed", "2026-12-01", {}, [{ type: "shed", date: "2026-12-19", quality: "Complete" }]);
add("bnt", "BlueNotTracked", "2026-12-01", { noFeedTracking: true });
const out = []; const say = (s) => { out.push(s); console.log(s); };
(async () => {
  const store = { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
  const h = await C.boot(REPO, store, Date.parse("2026-12-21T12:00:00"));
  const r = rig.make({ "todo.reptiles": animals.map((x) => ({ ...x })), "todo.reptile_log": log.map((x) => ({ ...x })) }, { now: NOW });
  await r.ready();
  const cm = r.card._model();
  const kind = (st) => (st === "blue" ? "paused (In Blue)" : st === "due" || st === "late" ? "on the list" : st === "ok" ? "not due yet" : `none (${st})`);
  const blueAlert = (arr) => (arr || []).map((x) => (typeof x === "string" ? x : x.text)).filter((t) => /In Blue/.test(t)).join(" | ") || "-";
  say(`# In Blue safety net, Corkbark vs the Reptiles card, the same items (${REPO})`);
  say(`Corkbark errors: ${h.errors.length ? h.errors.join(" | ") : "none"}`);
  let diffs = 0;
  for (const a of h.R.model.animals) {
    const c = cm.animals.find((x) => x.id === a.id) || {};
    const A = `${kind(a.status)} · alert ${blueAlert(a.alerts)}`, B = `${kind(c.status)} · alert ${blueAlert(c.alerts)}`;
    const same = A === B; if (!same) diffs++;
    say(`${same ? "SAME" : "DIFF"} ${a.name}: app "${a.statusText}" ${A} | card "${c.statusText}" ${B}`);
  }
  say(`${diffs} DIFF rows`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "cork-blue-readers.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
