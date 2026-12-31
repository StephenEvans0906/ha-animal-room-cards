// E10 (Corkbark Hand Over Records): a hand-over file with script, quotes and emoji in the animal's name, morph, notes and
// its log notes, opened on the buyer's phone: the Hand Over sheet and the animal's pages after adding it. Plus a hand-over
// file from a newer version, cut off, and one with no version. REPO=<checkout> node c-handover.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib.js");
const H = require("./hostile.js");
const out = []; const say = (s) => { out.push(s); console.log(s); };
const enc = new TextEncoder();
(async () => {
  const ho = (o = {}) => JSON.stringify({ format: "corkbark-handover", version: 1, app: H.XSS[0], made: "2026-12-30T10:00:00.000Z", id: "x", animal: { name: `${H.XSS[0]} Pip`, species: `Ball Python ${H.XSS[1]}`, morph: H.XSS[2], hets: H.XSS[7], notes: `${H.XSS[3]}\n${H.EMOJI}`, source: H.XSS[8], sex: "Female", feedDays: 7, ...o.animal }, log: [{ type: "feed", date: "2026-12-20", prey: `Mouse ${H.XSS[0]}`, note: H.XSS[1] }, { type: "shed", date: "2026-12-10", quality: "clean", note: H.AMP }], ...o.top });
  const T = await C.boot({ now: Date.parse("2026-12-31T10:00:00") }); T.R.db.settings.pro = true;
  await T.R.addFileBytes("pip-handover.json", enc.encode(ho())); await C.sleep(80);
  const sh = (T.$("#sheethost") || { textContent: "" }).textContent.replace(/\s+/g, " ");
  say(`Hand Over sheet: markup ${H.scan(T.w.document, "handover").length}; "${sh.slice(0, 220)}"`);
  const save = T.$('#sheethost [data-act="save"]'); if (save) { save.click(); await C.sleep(150); }
  say(`added: "${T.toast()}"`);
  const a = T.R.model.animals[0];
  let hits = 0;
  if (a) for (const at of ["overview", "growth", "details", "log"]) { await C.act(T, "tab", { t: "animals" }); await C.act(T, "animal", { id: a.id }); await C.act(T, "atab", { t: at }); const x = H.scan(T.w.document, at); x.forEach((y) => say(`  MARKUP ${at}: ${y.what}`)); hits += x.length; }
  say(`the animal's pages: markup ${hits}; name kept ${JSON.stringify(a && a.name)}`);
  for (const [label, txt] of [["newer version", ho({ top: { version: 2 } })], ["no version", ho().replace('"version":1,', "")], ["cut off", ho().slice(0, 200)], ["format after 300 characters (keys re-ordered)", JSON.stringify({ animal: { name: "Pip", notes: "x".repeat(400) }, format: "corkbark-handover", version: 1, log: [] })]]) {
    const T2 = await C.boot({ now: Date.parse("2026-12-31T10:00:00") });
    await T2.R.addFileBytes("h.json", enc.encode(txt)); await C.sleep(60);
    say(`${label}: toast "${T2.toast()}" · sheet "${(T2.$("#sheethost") || { textContent: "" }).textContent.replace(/\s+/g, " ").slice(0, 100)}"`);
  }
  fs.writeFileSync(path.join(__dirname, "../out/c-handover.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
