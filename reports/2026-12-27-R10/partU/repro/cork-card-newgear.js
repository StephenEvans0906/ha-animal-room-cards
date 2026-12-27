// R9 part U (3): the same new gear piece (Every 30, Last left blank) added on the Reptiles card and in Corkbark.
//   REPO=<main> node cork-card-newgear.js     (output OUT/out/cork-card-newgear.txt)
const path = require("path"), fs = require("fs");
const C = require("./cork-lib.js"), rig = require("./card-rig.js");
const { J, P } = C, OUT = path.resolve(__dirname, ".."), sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
const out = []; const say = (s) => { out.push(s); console.log(s); };
const A = { id: "rex", name: "Rex", species: "Ball Python", feedDays: 7 };
(async () => {
  const r = rig.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: A }] }); await r.ready();
  await r.click("[data-open='a1']"); await r.click("#editbtn"); r.set("ed_gname_0", "Water Filter"); r.set("ed_gkind_0", "other"); r.set("ed_gevery_0", "30");
  await r.click("#edsave", 120);
  const a = r.card._model().animals.find((x) => x.name === "Rex"), d = r.w.document.createElement("div"); d.innerHTML = r.card._careHtml(a);
  say(`card: add "Water Filter" Every 30, Last blank: ${J(r.last())} · stored ${J(r.animal("Rex").gear)} · row ${J([...d.querySelectorAll(".kv.care")].map((k) => sq(k.textContent)))}`);
  const st = { "reptileroom/animals.json": J([{ uid: "a1", summary: "Rex", status: "needs_action", description: J(A) }]), "reptileroom/log.json": "[]", "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]" };
  const h = await C.boot(C.REPO, st, Date.parse("2026-12-21T12:00:00")); await h.openAnimal("Rex"); await h.click('[data-act="editanimal"]', 80);
  h.fill("a_gear0", "Water Filter"); h.fill("a_gevery0", "30"); await h.click('#sheethost [data-act="save"]', 150); await h.openAnimal("Rex");
  say(`Corkbark: add "Water Filter" Every 30: ${J(h.toast())} · stored ${J(P(P(C.keepStore(h)["reptileroom/animals.json"])[0].description).gear)} · row ${J(h.$$(".trow").filter((x) => /Water Filter/.test(x.textContent)).map((x) => sq(x.textContent)))}`);
  fs.mkdirSync(path.join(OUT, "out"), { recursive: true }); fs.writeFileSync(path.join(OUT, "out", "cork-card-newgear.txt"), out.join("\n") + "\n"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
