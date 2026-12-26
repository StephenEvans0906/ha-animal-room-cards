// R5 (D1 #7): Leaflitter room.json and buyers.json keep fields a newer build adds, through this build's load and save.
//   REPO=<checkout> node r5-leaf-extras.js
const path = require("path"); const REPO = path.resolve(process.env.REPO || "/root/w/r5wA");
const B = require(path.join(REPO, "test/iso-boot.js")); const tick = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const room = { v: 1, readings: [{ at: Date.parse("2026-12-20T10:00:00"), t: 74, h: 70 }], zFuture: { r: 1 } };
  const buyers = { v: 1, zFuture: { b: 1 }, people: { "sam rivera": { name: "Sam Rivera", note: "pays fast", zp: 2 } } };
  const bin = { summary: "Rubber Ducky", status: "needs_action", description: JSON.stringify({ id: "b1", count: "20", added: "Dec 20, 2026" }) };
  const o = await B.boot({ files: { "fishroom/tanks.json": JSON.stringify([bin]), "fishroom/log.json": "[]", "fishroom/room.json": JSON.stringify(room), "fishroom/buyers.json": JSON.stringify(buyers) } }); await tick(300);
  const A = o.w.IsoApp; const ks = Object.keys(A).filter((k) => /room|buyer/i.test(k)); console.log("IsoApp room/buyer calls:", ks.join(", "));
  const r0 = A.roomLoad ? A.roomLoad() : null, b0 = A.buyersLoad ? A.buyersLoad() : null;
  console.log("loaded room:", JSON.stringify(r0 && r0.zFuture), "| buyers:", JSON.stringify(b0 && b0.zFuture));
  if (A.roomSave && r0) await A.roomSave({ ...r0, readings: [...(r0.readings || []), { at: Date.parse("2026-12-24T10:00:00"), t: 75, h: 68 }] });
  if (A.buyersSave && b0) await A.buyersSave(b0);
  await tick(100);
  const r1 = JSON.parse(o.files["fishroom/room.json"]), b1 = JSON.parse(o.files["fishroom/buyers.json"]);
  console.log("after this build saves: room", JSON.stringify(r1.zFuture), "| buyers", JSON.stringify(b1.zFuture), JSON.stringify(b1).slice(0, 300));
  console.log(r1.zFuture && b1.zFuture ? "ok: kept" : "FAIL: dropped");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
