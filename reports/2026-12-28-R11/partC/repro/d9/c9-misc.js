// D9 part C: odds and ends on the old shapes (oldseed.js): the Vet Sheet, the daily reminder plan, the enclosure label,
// and the dashboard card drawing a feed whose date is in another shape (Corkbark doesn't start with one: c2-startcrash.js).
// Run: REPO=<checkout> node c9-misc.js   (output out/c9-misc.txt)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const R = require("./card-rig.js");
const S = require("./oldseed.js");
const { seedStore, act, sleep, REPO } = L;
const WWW = path.join(REPO, "apps/reptile/www");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
(async () => {
  const st = S.SETTINGS(); st.remind = { on: true, hour: 9 };
  const T = await L.boot({ store: seedStore({ animals: S.ANIMALS(), log: S.LOG(), freezer: S.FREEZER(), settings: st }), setup: (w) => { w.__vetLoader = async () => { w.eval(fs.readFileSync(path.join(WWW, "journal.js"), "utf8")); w.eval(fs.readFileSync(path.join(WWW, "rvet.js"), "utf8")); }; } });
  T.R.scheduleReminders(); await sleep(50);
  say(`reminder plan: ${JSON.stringify((T.w.__reminders || []).map((r) => [r.extra && r.extra.wall, r.title, r.body]))}`);
  for (const id of ["loki", "uid:o-betty", "kyle"]) {
    await act(T, "tab", { t: "animals" }); await act(T, "animal", { id }); await act(T, "atab", { t: "details" });
    const b = T.$(`[data-act="vetopen"][data-id="${id}"]`); if (b) { b.click(); await sleep(400); }
    const prev = T.$(".vetprev"); const pt = prev ? prev.textContent.replace(/\s+/g, " ") : "(no preview)";
    say(`\nVet Sheet ${id}: ${pt.slice(0, 1500)}`);
    if (/NaN|undefined|Invalid/.test(pt)) say(`   !! shows ${pt.match(/NaN|undefined|Invalid Date/g)}`);
    await act(T, "close");
  }
  const LB = T.w.ReptileLabel || T.w.CorkbarkLabel;
  if (LB && LB.lines) for (const a of T.R.model.animals.slice(0, 3)) say(`label ${a.name}: ${JSON.stringify(LB.lines(a, { today: T.R.model.today }))}`);
  else say(`label module: ${Object.keys(T.w).filter((k) => /label/i.test(k)).join(",")}`);
  // the card with a feed dated in another shape
  for (const date of ["2026-12-18T10:00:00", "12/18/2026", ""]) {
    const errs = [];
    const h = R.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { id: "rex", species: "Ball Python", feedDays: 7 } }], "todo.reptile_log": [{ uid: "l1", summary: `${date} · Rex · Fed`, description: { id: "e1", animalId: "rex", type: "feed", date, ts: 5 } }] });
    h.w.addEventListener("error", (e) => errs.push(String(e.message)));
    await h.ready(); await h.tick(40);
    let pop = ""; try { await h.click("[data-open='a1']"); pop = h.modal().slice(0, 200); } catch (e) { pop = "can't open: " + e.message; }
    say(`\ncard with a feed dated ${JSON.stringify(date)}: main "${h.text().slice(0, 160)}" · popup "${pop}" · errors ${JSON.stringify(errs)}`);
  }
  fs.writeFileSync(path.join(__dirname, "..", "..", "out", "d9", "c9-misc.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
