// D5: Enclosure QR Labels with unusual names: the link each label holds opens that animal (ids made from emoji,
// accents, other scripts, and two names that make the same id); a Restore keeps the ids, so old labels still work.
// Run: REPO=<checkout> node d5-qrids.js   (writes ../out/d5-qrids.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-qrids");
(async () => {
  const T = await boot({}); const { R } = T; R.db.settings.pro = true;
  const names = ["🐍🐍", "Ñandú", "李小龙", "Mr Noodle 2", "Mr. Noodle #2", "a/b?c#d"];
  for (const n of names) await T.addAnimal(n);
  const Lb = T.w.CorkbarkLabel;
  for (const a of R.model.active) {
    const link = Lb.link(a.id);
    R.ui.animal = null; R.render(); R.openLink(link); await sleep(30);
    check(`"${a.name}" (id "${a.id}") → ${link} opens it`, R.ui.animal === a.id, `opened ${R.ui.animal}`);
    const q = Lb.qr(link); check(`  its QR fits (version ≤ 10)`, !!q, "");
  }
  const ids = R.model.active.map((a) => a.id); check("every animal has its own id", new Set(ids).size === ids.length, ids.join(" , "));
  // restore onto another phone: ids are kept, so printed labels still open the right animals
  R.db.settings.pro = true;
  const text = await R.db.exportBackup(new Date());
  const B = await boot({}); B.R.db.settings.pro = true; B.R.importText(text); await sleep(30); await B.click('#sheethost [data-act="save"]', 100);
  let all = true; for (const id of ids) { B.R.ui.animal = null; B.R.render(); B.R.openLink(Lb.link(id)); await sleep(20); if (B.R.ui.animal !== id) all = false; }
  check("after Restore on another phone, every printed label still opens its animal", all);
  // Hand Over Records: the buyer's animal gets an id of its own; the seller's label then says it isn't on this phone
  const it = R.db.lists.animals[4];
  const ho = T.w.CorkbarkImport.makeHandover(it, R.db.lists.log, { names: {}, appName: "Corkbark", made: "2026-12-20T10:00:00.000Z" });
  const C = await boot({}); C.R.importText(ho); await sleep(30); await C.click('#sheethost [data-act="save"]', 100);
  const nid = C.R.model.active[0] && C.R.model.active[0].id;
  C.R.openLink(Lb.link(JSON.parse(it.description).id)); await sleep(20);
  note(`hand-over: seller id ${JSON.parse(it.description).id}, buyer id ${nid}; the seller's label on the buyer's phone: ${C.R.ui.animal === nid ? "opens it" : "toast \"" + C.toast() + "\""}`);
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
