// Duet item I repros for commit 42263bf. Copy into test/ and run: node test/duet-I-repros.js
const FL = require("../app/www/fishlogic.js");
const P = (s) => JSON.parse(s);
const want = (k, got, w) => console.log(`${got === w ? "ok " : "BAD"} ${k}: got ${JSON.stringify(got)} | want ${JSON.stringify(w)}`);
function applyOps(L, ops, st) { for (const o of ops) { if (o.op === "add") L[o.list].push({ uid: st.p + st.n++, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "remove") L[o.list] = L[o.list].filter((x) => x.uid !== o.uid); else { const it = L[o.list].find((x) => x.uid === o.uid); it.description = o.description; } } }
const L = { tanks: [{ uid: "ta", summary: "A", status: "needs_action", description: JSON.stringify({ id: "a", name: "A", livestock: [] }) }], log: [], supplies: [], deleted: [] };
const st = { n: 1, p: "x" }; let now = 1797300000000;
const go = (f, a) => { const r = f(L, a, { now: (now += 1000), tz: -420 }); if (r.result.ok) applyOps(L, r.ops, st); return r; };
const rows = () => P(L.tanks[0].description).livestock.map((r) => `${r.name} ${r.count}`).join(", ");
const d = (k) => FL.localDate(now - k * 86400000, -420);
// Listing: "Undo or delete entries: the counts go back, and anything that can't (a newer count, say) tells you why"
const add = go(FL.fishLog, { tank: "a", type: "added", what: "Neon", count: 10, date: d(5) }).result;
go(FL.fishLog, { tank: "a", type: "count", what: "Neon", count: 12, date: d(2) });
want("after Added 10 then Count 12", rows(), "Neon 12");
const del = go(FL.fishLogRemove, { id: add.id });
want("delete the Added: count stays (a newer Count sets it)", rows(), "Neon 12");
const r = del.result;
// the card's toast adds "Neon Now N" only when the number changed (cards/animal-room-cards.js:1297), and fish_log_remove
// returns no kept/reason, so nothing says why the count didn't go back
want("delete result says why the count stayed", !!(r.kept || /count|why|later/i.test(JSON.stringify(r.notes || "") + (r.reason || ""))), true);
console.log("    result:", JSON.stringify(r));
