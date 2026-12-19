// The phone app's Replace Everything with a backup that has photos, on a phone that already has photos.
// (a) photos.restore keeps the 12 newest per key, so the phone's own older photos of the same tank are deleted without
//     a word (the preview says "N photos (kept on this phone)", the result says "12 photos restored").
// (b) Undo Last Import puts the lists back but not the photos: the deleted photos are gone for good, and the imported
//     ones stay (orphaned if the undone lists don't have that tank).
// Also checked: importing the same backup twice adds nothing; an old backup with no photos leaves photos alone.
const { J, tick, rec, IMG, bootApp } = require("./h.js");
(async () => {
  const mine = [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })];
  const files = { "fishroom/tanks.json": J(mine) };
  const { w, $ } = await bootApp(files);
  const PH = w.ARC.photos;
  // 6 photos taken on this phone (older times than the backup's)
  await PH.restore(Array.from({ length: 6 }, (_, i) => ({ key: "tank:ta", at: 100 + i, data: IMG("phone" + i) })));
  console.log("phone photos before import:", (await PH.list("tank:ta")).length);
  const bk = J({ format: "fish-room-backup", version: 1, exported: "2026-12-18T10:00:00Z",
    lists: { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] }), rec("Other", { id: "tb", name: "Other", group: "Fish" })], log: [], supplies: [], deleted: [] },
    photos: Array.from({ length: 12 }, (_, i) => ({ key: "tank:ta", at: 1000 + i, data: IMG("backup" + i) })).concat([{ key: "tank:tb", at: 5, data: IMG("tb") }]) });
  const imp = async (text) => { $("pasteopen").click(); $("pastetext").value = text; $("pastego").click(); await tick(); const p = $("p_detail").textContent; $("pgo").click(); await tick(300); return p; };
  const preview = await imp(bk);
  console.log("preview said:", preview);
  console.log("result said:", $("msg").textContent);
  let l = await PH.list("tank:ta");
  console.log("tank:ta photos after import:", l.length, "phone's own photos left:", l.filter((x) => x.data.includes(Buffer.from("photophone").toString("base64").slice(0, 8))).length,
    "| phone photo 0 present:", l.some((x) => x.data === IMG("phone0")));
  // Undo Last Import
  $("restore").click(); await tick(600); $("restore").click(); await tick(300);
  console.log("undo said:", $("msg").textContent);
  l = await PH.list("tank:ta");
  console.log("after Undo Last Import: tank:ta photos", l.length, "| phone photo 0 back:", l.some((x) => x.data === IMG("phone0")), "| tank:tb photo still stored:", (await PH.list("tank:tb")).length, "| tank tb in lists:", /"tb"/.test(files["fishroom/tanks.json"]));
  // import the same file twice more
  await imp(bk); const total1 = await PH.count();
  await imp(bk);
  console.log("import twice: total photos", total1, "->", await PH.count(), "| msg:", $("msg").textContent);
  // an old backup with no photos section
  const old = J({ format: "fish-room-backup", version: 1, lists: { tanks: mine, log: [], supplies: [], deleted: [] } });
  const before = await PH.count();
  await imp(old);
  console.log("old backup (no photos):", $("msg").textContent, "| photos", before, "->", await PH.count());
  // automatic backup: has no photos section
  const autoKey = Object.keys(files).find((k) => /auto-backup\.json$/.test(k));
  console.log("automatic backup file:", autoKey, "| has photos:", autoKey ? "photos" in JSON.parse(files[autoKey]) : "n/a");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
