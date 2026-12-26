// R5 (D1 #7): this build's Pet Sitter Sheet keeps keys it doesn't know (a later build's field) when it saves.
// Also the Leaflitter room.json / buyers.json normalisers.  REPO=<checkout> node r5-sitter-unknown.js
const path = require("path"); const REPO = path.resolve(process.env.REPO || "/root/w/r5wA");
const S = require(path.join(REPO, "app/www/sitter.js"));
const SS = S.SitterSheet || S;
const inp = { v: 1, owner: { name: "A", phone: "1" }, notes: "n", away: true, zFuture: { x: 1 }, from: "2026-12-26", to: "2026-12-30" };
const out = SS.norm(JSON.parse(JSON.stringify(inp)));
console.log("norm keeps away:", out.away === true, "| keeps zFuture:", JSON.stringify(out.zFuture));
console.log(out.away === true && out.zFuture && out.zFuture.x === 1 ? "ok: unknown keys kept" : "FAIL: unknown keys dropped");
