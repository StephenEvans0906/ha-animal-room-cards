// R5 finding 7 (test3052): Siphon's Undo Last Import puts the phone's own Maintenance Days (maintdays.json) and Pet
// Sitter Sheet settings (sitter.json) back along with the lists: Replace Everything's safety copy keeps both files (or
// that they were never saved), and Put Back Before Undo brings the backup's back again. A copy from an older build (no
// files kept) leaves the settings as they are.
const A = require("./ds-app.js");
const G = require("./ds-gen.js");
const J = JSON.stringify;
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log("FAIL - " + msg); } else console.log("ok - " + msg); };
const undo = async (h) => { h.$("restore").click(); await A.tick(700); h.$("restore").click(); await A.tick(500); };
const X = ["app/www/sitter.js", "app/www/sitter-siphon.js"]; // (the Pet Sitter Sheet)
const MF = "fishroom/maintdays.json", SF = "fishroom/sitter.json";
(async () => {
  const mine = G.dataSet(31, 1), theirs = G.dataSet(33, 1);
  const doc = JSON.parse(G.exportDoc(theirs));
  doc.maint = { days: [1, 5], mode: "closest" };
  doc.sitter = { v: 1, owner: { name: "Backup Person", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "from the backup", itemNotes: {}, from: "", to: "", skip: [] };
  const backup = J(doc);
  const ownSitter = J({ v: 1, owner: { name: "Me", phone: "555" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "the phone's own", itemNotes: {}, from: "", to: "", skip: [] });
  // 1. a phone with its own setting (Sat, Later) and sitter details
  const h = await A.boot({ extra: X, lists: mine, files: { [MF]: J({ days: [6], mode: "later" }), [SF]: ownSitter } });
  await A.tick(200);
  await h.restore(backup);
  check(J(JSON.parse(h.files[MF])) === J(doc.maint) && h.w.ARC.maintDays && h.w.ARC.maintDays.days.join() === "1,5", `the restore brings the backup's Maintenance Days (${h.files[MF]})`);
  check(/from the backup/.test(h.files[SF]), "and its sitter details");
  const copy = JSON.parse(h.files["fishroom/before-import.json"]);
  check(copy.files && copy.files["maintdays.json"] === J({ days: [6], mode: "later" }) && copy.files["sitter.json"] === ownSitter, "the safety copy keeps the phone's own two files");
  await undo(h);
  check(J(JSON.parse(h.files[MF])) === J({ days: [6], mode: "later" }), `Undo Last Import: Sat, Later again (${h.files[MF]})`);
  check(h.w.ARC.maintDays && h.w.ARC.maintDays.days.join() === "6" && h.w.ARC.maintDays.mode === "later", "and the app uses it at once");
  check(h.files[SF] === ownSitter, "and the phone's own sitter details are back");
  check(/Put Back Before Undo/.test(h.$("restore").textContent), h.$("restore").textContent);
  await undo(h);
  check(J(JSON.parse(h.files[MF])) === J(doc.maint) && /from the backup/.test(h.files[SF]), "Put Back Before Undo brings the backup's settings back");
  // 2. a phone that never saved either: after the undo it is Off again and has no sitter details
  const k = await A.boot({ extra: X, lists: mine });
  await A.tick(200);
  await k.restore(backup);
  check(k.w.ARC.maintDays && k.w.ARC.maintDays.days.join() === "1,5", "restored onto a phone that was Off");
  await undo(k);
  check(!k.files[MF] && !k.w.ARC.maintDays, `Undo Last Import: Off again (${J(k.files[MF])})`);
  check(!k.files[SF], `and no sitter details (${J(k.files[SF])})`);
  // 3. a copy from an older build (lists only): the settings stay as they are
  const o = await A.boot({ extra: X, lists: mine, files: { [MF]: J({ days: [3], mode: "earlier" }) } });
  await A.tick(200);
  await o.restore(backup);
  const c2 = JSON.parse(o.files["fishroom/before-import.json"]); delete c2.files; o.files["fishroom/before-import.json"] = J(c2);
  await undo(o);
  check(J(JSON.parse(o.files[MF])) === J(doc.maint), "an older copy without files: the setting is left as it is");
  console.log(bad ? `test3052: ${bad} failed` : "test3052: all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
