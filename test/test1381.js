// Corkbark sample animals (test1380 range, test1381): Try With Sample Animals loads three clearly labeled made-up animals
// ("Sample: …", every record sample: true, a gecko, a snake and a frog with a few weeks of log) so Animals and Today look
// alive; a banner says what they are with Remove Samples and Keep Them; the toast has Undo. Samples never count toward the
// free limit (5 of your own still fit beside them; the 6th asks for Pro), are left out of the backup file, and make the
// owner's Home Assistant link refuse to sync. Remove Samples takes every sample record and entries on sample animals in
// one tap (yours stay), with Undo; Keep Them makes them ordinary (names without "Sample: "), refused past the free limit.
const { boot } = require("./reptile-app-rig.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const P = (it) => JSON.parse(it.description);
(async () => {
  const t = await boot();
  const db = () => t.R.db, names = () => db().lists.animals.map((x) => x.summary);
  await t.click('[data-act="samples"]'); await t.sleep(50);
  check(names().join("|") === "Sample: Mango|Sample: Noodle|Sample: Azul", `three sample animals (${names().join(", ")})`);
  check(["animals", "log"].every((l) => db().lists[l].length && db().lists[l].every((x) => P(x).sample === true)), `every sample record is marked (${db().lists.log.length} entries)`);
  check(/Added 3 Sample Animals/.test(t.toast()) && !t.w.document.getElementById("toastact").classList.contains("hidden"), "the toast confirms, with Undo");
  check(t.$(".samplebar") && /Sample Animals/.test(t.$(".samplebar").textContent) && t.$('[data-act="samplesclear"]') && t.$('[data-act="sampleskeep"]'), "the banner says what they are, with Remove Samples and Keep Them");
  check(t.$$(".acard").length === 3 && /Feeds? Due/.test(t.$(".summary").textContent), "Animals looks alive: three cards, something due");
  await t.click('.nav [data-t="today"]');
  check(t.$(".samplebar") && t.$$(".trow").length >= 2, `Today looks alive (${t.$$(".trow").length} rows) with the banner`);
  await t.click('.nav [data-t="animals"]');
  // Undo the load
  t.w.document.getElementById("toastact").click(); await t.sleep(60);
  check(db().lists.animals.length === 0 && db().lists.log.length === 0 && /Welcome To Corkbark/.test(t.$("main").textContent), "Undo takes the samples away again");
  await t.click('[data-act="samples"]'); await t.sleep(50);
  // samples only on an empty app
  t.R.addSamples(); await t.sleep(30);
  check(db().lists.animals.length === 3 && /Only For An Empty App/.test(t.toast()), "a second load is refused");

  // the free limit ignores samples (a store-like free build: Pro off)
  db().settings.pro = false;
  for (const n of ["One", "Two", "Three", "Four", "Five"]) await t.addAnimal(n);
  check(db().lists.animals.length === 8 && t.R.Gate.canAddActive(t.R.model) === false, "5 animals of your own fit beside the 3 samples");
  await t.click('.nav [data-t="animals"]'); await t.click('.appbar [data-act="addanimal"]');
  check(!t.$("#a_name") && /Pro/.test(t.$("#sheethost").textContent), "the 6th of your own asks for Pro");
  await t.click('[data-act="close"]');
  // Keep Them is refused past the limit
  await t.click('[data-act="sampleskeep"]');
  // (green: refused with the Pro sheet and the reason, like Add and Bring Back, not a dead-end toast)
  check(/Samples Not Kept/.test((t.$("#prowhy") || {}).textContent || "") && /3 samples would make 8 active animals/.test(t.$("#prowhy").textContent) && db().lists.animals.filter((x) => P(x).sample).length === 3, "Keep Them is refused when they wouldn't fit: the Pro sheet says why");
  await t.click('[data-act="close"]');

  // the backup leaves samples out
  t.w.__noDownload = true;
  const text = await db().exportBackup(new Date(), null);
  check(JSON.parse(text).lists.animals.length === 8, "(the store's export without a filter has everything)");
  let saved = null; const exp0 = db().exportBackup; db().exportBackup = async (d, keep) => { saved = await exp0(d, keep); return saved; };
  await t.click('.nav [data-t="more"]'); await t.click('[data-act="more:backup"]');
  const bk = t.$$("main button").find((b) => /Backup File/i.test(b.textContent) && b.dataset.act);
  if (bk) await t.click(bk);
  await t.sleep(80);
  const doc = saved && JSON.parse(saved);
  check(doc && doc.lists.animals.length === 5 && !doc.lists.animals.some((x) => P(x).sample) && !doc.lists.log.some((x) => P(x).sample), "the backup file leaves the samples and their entries out");
  check(/Sample Animals Left Out/.test(t.toast()), `the toast says so (${t.toast()})`);
  // the owner link (test builds) won't sync while samples are here
  check(t.R.hasSamples() === true, "hasSamples() is what the Home Assistant link checks before syncing");
  const rl = require("fs").readFileSync(require("path").join(__dirname, "../apps/reptile/link/rlink.js"), "utf8");
  check(/hasSamples: \(\) => !!\(R\.hasSamples && R\.hasSamples\(\)\)/.test(rl), "rlink.js passes it to RoomLink (which refuses to sync sample data)");

  // an entry of your own on a sample animal goes with it; your animals stay
  await t.click('.nav [data-t="animals"]');
  const before = JSON.stringify(db().lists);
  await t.click('[data-act="samplesclear"]'); await t.sleep(40);
  check(names().join("|") === "One|Two|Three|Four|Five" && db().lists.log.every((x) => !P(x).sample), "Remove Samples: only your animals stay");
  check(/Removed 3 Sample Animals/.test(t.toast()) && !t.$(".samplebar"), "confirmed; the banner is gone");
  t.w.document.getElementById("toastact").click(); await t.sleep(60);
  check(JSON.stringify(db().lists) === before, "Undo puts the samples back exactly");

  // Keep Them (with room)
  const k = await boot();
  await k.click('[data-act="samples"]'); await k.sleep(50);
  await k.click('[data-act="sampleskeep"]'); await k.sleep(40);
  const kn = k.R.db.lists.animals.map((x) => x.summary);
  check(kn.join("|") === "Mango|Noodle|Azul" && ["animals", "log"].every((l) => k.R.db.lists[l].every((x) => !P(x).sample)), `Keep Them: ordinary animals now (${kn.join(", ")})`);
  check(/Kept Mango, Noodle, Azul As Your Own/.test(k.toast()) && !k.$(".samplebar"), "confirmed; no banner");
  k.w.document.getElementById("toastact").click(); await k.sleep(60);
  check(k.R.db.lists.animals.every((x) => P(x).sample && /^Sample: /.test(x.summary)), "Undo makes them samples again");
  if (failed) { console.log(`test1381: ${failed} failed`); process.exit(1); }
  console.log("test1381: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
