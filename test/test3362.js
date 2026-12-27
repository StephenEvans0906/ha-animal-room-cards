// test3362 (R7 18): a supply's count (the Reptiles card's qty) and level (Corkbark's Plenty / Low / Out) stay in step both
// ways. Corkbark's Restocked on a supply the card counted at 0 clears that count (the card then reads Plenty, not Out);
// Out sets the count to 0; Low keeps it. A supply with only the card's count reads its level from it in Corkbark too
// (0 = Out, at or under Low At = Low), as the card does.
const M = require("../apps/reptile/www/rmodel.js");
const R = require("./reptile-rig.js");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } };
const sup = (uid, name, d) => ({ uid, summary: name, status: "needs_action", description: J({ id: uid, name, ...d }) });
(async () => {
  // Corkbark reads a count-only supply like the card (R8 #17: a count of 0 is Out whatever the level, as the card reads it)
  const m = M.build({ supplies: [sup("s1", "Paper Towels", { qty: 0, low: 1 }), sup("s2", "Calcium", { qty: 1, low: 2 }), sup("s3", "Mulch", { qty: 5, low: 1 }), sup("s4", "Moss", { qty: 0, level: "ok" })] }, { today: "2026-12-24" });
  ok(J(Object.fromEntries(m.supplies.map((x) => [x.name, x.level]))) === J({ Calcium: "low", Moss: "out", Mulch: "ok", "Paper Towels": "out" }), `Corkbark levels from the count: ${J(m.supplies.map((x) => [x.name, x.level]))}`);
  // Corkbark's level taps keep the count in step
  const T = await boot({ "reptileroom/supplies.json": J([sup("s1", "Paper Towels", { qty: 0, low: 1, level: "out" }), sup("s2", "Calcium", { qty: 5, low: 1, level: "ok" }), sup("s3", "Mulch", { qty: 4, low: 1, level: "ok" })]), "reptileroom/settings.json": J({ pro: true }) });
  const tap = async (id, v) => { const b = T.w.document.createElement("button"); b.dataset.act = "suplevel"; b.dataset.id = id; b.dataset.v = v; T.w.document.body.appendChild(b); b.click(); await sleep(120); b.remove(); };
  const rec = (uid) => JSON.parse(T.R.db.lists.supplies.find((x) => x.uid === uid).description);
  await tap("s1", "ok"); ok(T.toast() === "✅ Paper Towels: Plenty" && rec("s1").level === "ok" && !("qty" in rec("s1")), `Restocked clears a count of 0: ${J(rec("s1"))} · ${T.toast()}`);
  await tap("s2", "out"); ok(rec("s2").level === "out" && rec("s2").qty === 0, `Out sets the count to 0: ${J(rec("s2"))}`);
  await tap("s3", "low"); ok(rec("s3").level === "low" && rec("s3").qty === 4, `Low keeps the count: ${J(rec("s3"))}`);
  // the card reads the same records the same way
  const h = R.make({ "todo.reptile_supplies": T.R.db.lists.supplies.map((x) => ({ uid: x.uid, summary: x.summary, description: JSON.parse(x.description) })) });
  await h.ready();
  const list = h.card._supplies(), by = (n) => list.find((x) => x.name === n);
  ok(!by("Paper Towels").isLow && !by("Paper Towels").out, `card: Paper Towels Plenty: ${J(by("Paper Towels"))}`);
  ok(by("Calcium").out && by("Mulch").isLow && !by("Mulch").out, `card: Calcium Out, Mulch Low: ${J(list.map((x) => [x.name, x.isLow, x.out]))}`);
  console.log(fails ? `test3362: ${fails} FAILED` : "test3362 ok: Corkbark's level and the card's count stay in step both ways");
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
