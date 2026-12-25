// First five minutes, follow-ups (test1387): Corkbark's Add And Start Another saves the animal (toast with Undo) and opens
// a fresh sheet with the same species and its care info from the guide (a rack of dart frogs in a few taps), and stops
// at the free limit; spreadsheets leave sample animals out like the backup file; Leaflitter's Add Several Bins says up
// front how many colonies the free version has room for (samples don't count).
const { boot } = require("./reptile-app-rig.js");
const iso = require("./iso-boot.js");
const fs = require("fs"), path = require("path");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const guideSrc = ["rguide.js", "rguide-data.js"].map((f) => fs.readFileSync(path.join(__dirname, "../apps/reptile/www", f), "utf8"));
const withGuide = (w) => { const ap = w.document.head.appendChild.bind(w.document.head); w.document.head.appendChild = (el) => { if (el.tagName === "SCRIPT" && /rguide/.test(el.src)) { const i = /data/.test(el.src) ? 1 : 0; setTimeout(() => { w.eval(guideSrc[i]); el.onload && el.onload(); }, 0); return el; } return ap(el); }; };
(async () => {
  const t = await boot({}, undefined, withGuide);
  await t.click('[data-act="addanimal"]'); await t.sleep(80);
  check(t.$('[data-act="saveadd"]') && /Add And Start Another/.test(t.$('[data-act="saveadd"]').textContent), "a new animal's sheet has Add And Start Another");
  await t.click('#a_sugg [data-act="guse"][data-id="blue-poison-dart-frog"]'); await t.sleep(40);
  t.fill("a_name", "Viv 1"); await t.click('[data-act="saveadd"]'); await t.sleep(120);
  check(t.R.db.lists.animals.length === 1 && /Added Viv 1/.test(t.toast()) && !t.w.document.getElementById("toastact").classList.contains("hidden"), "saved with the Added toast and Undo (not covered by the guide's toast)");
  check(t.$("#a_name") && t.$("#a_name").value === "" && t.$("#a_species").value === "Blue Poison Dart Frog" && t.$("#a_guide").value === "blue-poison-dart-frog" && t.$('[data-act="pickt"][data-v="amphibian"]').getAttribute("aria-pressed") === "true", "a fresh sheet opens with the same species, type and care info");
  t.fill("a_name", "Viv 2"); await t.click('[data-act="saveadd"]'); await t.sleep(120);
  const P = (x) => JSON.parse(x.description);
  check(t.R.db.lists.animals.map((x) => x.summary).join("|") === "Viv 1|Viv 2" && P(t.R.db.lists.animals[1]).guide === "blue-poison-dart-frog", "the second one is linked to the guide too");
  // the free limit stops it (a test build with Pro off)
  t.R.db.settings.pro = false;
  for (const n of ["Viv 3", "Viv 4", "Viv 5"]) { t.fill("a_name", n); await t.click('[data-act="saveadd"]'); await t.sleep(120); }
  check(t.R.db.lists.animals.length === 5 && !t.$("#a_name"), "at the free limit it doesn't open another sheet");
  await t.click('[data-act="close"]').catch(() => {});
  await t.click('.nav [data-t="animals"]'); await t.click('[data-act="animal"]'); await t.click('.appbar [data-act="editanimal"]');
  check(!t.$('[data-act="saveadd"]'), "editing has no Add And Start Another");

  // spreadsheets leave samples out
  const s = await boot();
  await s.click('[data-act="samples"]'); await s.sleep(50);
  await s.addAnimal("Pip");
  const csv = s.R.csvOf("animals"), log = s.R.csvOf("log"), money = s.R.csvOf("money");
  check(/Pip/.test(csv) && !/Sample:/.test(csv) && !/Sample:/.test(log) && !/Sample:/.test(money), "animals, log and money spreadsheets leave the samples out");
  await s.click('[data-act="samplesclear"]'); await s.sleep(40);
  check(s.R.csvOf("animals") === csv, "(the same as with no samples at all)");

  // Leaflitter: Add Several Bins says the room left, up front
  const a = await iso.boot({ previewFree: true });
  await a.click('[data-app="samples"]', 400);
  await a.click('[data-isotool="tools"]', 80); await a.click('[data-isotool="bulk"]', 80);
  const note = a.$("#bk_free");
  check(note && /room for 3 more colonies/.test(note.textContent), `the bulk sheet says the free room first, samples not counted (${note && note.textContent})`);
  const p = await iso.boot();
  await p.click('[data-isotool="bulk"]', 80);
  check(p.$("#bk_go") && !p.$("#bk_free"), "a Pro (test) build shows no limit line");
  if (failed) { console.log(`test1387: ${failed} failed`); process.exit(1); }
  console.log("test1387: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
