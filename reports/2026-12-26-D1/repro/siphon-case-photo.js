// DATA repro: a Health case's photo (tank page -> open case -> 📷, stored under entry:<case id>) is in the Full Backup file
// but Restore drops it: store.js parseBackup only passes tank: / row: / plant: photo keys. Same for Cloud Backup / the
// automatic backup, which go through parseBackup too.
//   REPO=<checkout> node siphon-case-photo.js
const S = require("./sip.js");
const { tick, J, P } = S;
(async () => {
  S.setClock("2026-12-20T10:00:00");
  const A = await S.boot({ read: S.newReader(), label: "A" });
  await S.call(A, "fish_tank_update", { add: true, tank: "Reef 40", changes: { wcDays: 7, livestock: [] } });
  await S.call(A, "fish_log", { tank: "Reef 40", type: "health", what: "Clownfish", date: "2026-12-19", extra: { symptoms: ["White Spots"] } });
  const cs = P(A.files["fishroom/log.json"]).map((x) => P(x.description)).find((d) => d.type === "health");
  const key = A.card()._hlKey(cs.id);
  // the photo through the card's own 📷 on the case (the same add path; jsdom can't decode images, zlib swaps resize only)
  A.nextPhoto = S.fileOf(A, "spots.jpg");
  const ok = await A.w.ARC.photos.add(key, `data:image/jpeg;base64,${Buffer.from("JPEG:spots").toString("base64")}`).then(() => true, (e) => e.message);
  await tick(80);
  const mine = (await A.w.ARC.photos.all()).filter((x) => x.key === key);
  console.log(`photo on the case (${key}):`, ok === true ? `${mine.length} saved` : ok);
  const f = A.card()._exportData("json"), g = await A.card()._backupWithPhotos(f), doc = P(g.text);
  console.log("in the Full Backup file:", (doc.photos || []).filter((x) => x.key === key).length, "photo(s) under", key);
  const parsed = A.w.FishStore.parseBackup(g.text);
  console.log("parseBackup passes on:", parsed.photos.filter((x) => x.key === key).length, "of them");
  const B = await S.boot({ read: S.newReader(), label: "B" });
  S.pickBackupFile(B, "b.json", g.text); await tick(300); B.$a("pgo").click(); await tick(900);
  const got = (await B.w.ARC.photos.all()).filter((x) => x.key === key);
  console.log("restore:", B.$a("msg").textContent);
  console.log("photos on the case after Restore:", got.length);
  const pass = got.length === mine.length && mine.length > 0;
  console.log(pass ? "ok: the case's photo came back" : "FAIL: the Health case's photo is in the backup file but Restore drops it (store.js parseBackup key filter)");
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(2); });
