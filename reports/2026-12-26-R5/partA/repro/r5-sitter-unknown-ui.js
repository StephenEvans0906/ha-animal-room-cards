// R5 (D1 #7 follow-up): does this build's Pet Sitter Sheet keep a key it doesn't know (a later build's field) when the
// person edits the notes and taps Save Details? norm() keeps extras, but the sheet's save builds its record from the form.
//   REPO=<checkout> node r5-sitter-unknown-ui.js    (Leaflitter, through test/iso-boot.js)
const path = require("path"); const REPO = path.resolve(process.env.REPO || "/root/w/r5wA");
const B = require(path.join(REPO, "test/iso-boot.js")); const tick = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const sit = { v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: [], from: "2026-12-26", to: "2026-12-30", away: true, zFuture: { kept: 1 } };
  const bin = { summary: "Rubber Ducky", status: "needs_action", description: JSON.stringify({ id: "b1", count: "20", added: "Dec 20, 2026" }) };
  const o = await B.boot({ files: { "fishroom/tanks.json": JSON.stringify([bin]), "fishroom/log.json": "[]", "fishroom/sitter.json": JSON.stringify(sit) } }); await tick(300);
  console.log("loaded:", JSON.stringify(o.w.IsoApp.sitterLoad().zFuture));
  await o.tab("more"); await o.click('[data-app="sitter"]', 200);
  const D = o.w.document; D.getElementById("st_notes").value = "food in the top drawer";
  D.getElementById("stsave").click(); await tick(200);
  const a = JSON.parse(o.files["fishroom/sitter.json"]); console.log("Save Details:", o.toast(), "| saved:", JSON.stringify({ notes: a.notes, away: a.away, zFuture: a.zFuture }));
  D.getElementById("st_notes").value = "food in the top drawer, door code 1234"; D.getElementById("stclose").click(); await tick(200);
  const b = JSON.parse(o.files["fishroom/sitter.json"]); console.log("edit + ✕ close:", JSON.stringify({ notes: b.notes, away: b.away, zFuture: b.zFuture }));
  console.log(a.zFuture && b.zFuture ? "ok: the unknown key is kept through the sheet's own saves" : "FAIL: the sheet's own save drops a key this build doesn't know (zFuture)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
