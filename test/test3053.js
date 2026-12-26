// The shared Pet Sitter Sheet, R5 findings 8, 9 and 13 (test3053):
// - the sheet's own Save Details and ✕ keep a key this build doesn't know (a later build's field; sitter.js read());
// - Siphon moves every meal of the trip onto a maintenance day, as the app itself would move each feeding (each counted
//   from the meal before), as Corkbark and Leaflitter do; off, Keep Exact Date or daily feeding: as before;
// - a meal with no food or amount named reads "Feed On Friday", not "Feed: Feed On Friday".
const A = require("./ds-app.js");
const B = require("./iso-boot.js");
const J = JSON.stringify;
let bad = 0;
const check = (ok, msg) => { if (!ok) { bad++; console.log("FAIL - " + msg); } else console.log("ok - " + msg); };
const DAY = 86400000, add = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * DAY).toISOString().slice(0, 10);
const iso = (d) => new Date(Date.parse(d + "T00:00:00Z")).getUTCDay() || 7;
(async () => {
  // ---- 8: unknown keys (Leaflitter's app, through the sheet's own buttons) ----
  const sit = { v: 1, owner: { name: "Sam", phone: "" }, backup: { name: "", phone: "" }, vet: { name: "", phone: "" }, notes: "", itemNotes: {}, skip: [], from: "2026-12-26", to: "2026-12-30", away: true, zFuture: { kept: 1 } };
  const bin = { summary: "Rubber Ducky", status: "needs_action", description: J({ id: "b1", count: "20", added: "Dec 20, 2026" }) };
  const o = await B.boot({ files: { "fishroom/tanks.json": J([bin]), "fishroom/log.json": "[]", "fishroom/sitter.json": J(sit) } }); await B.tick(300);
  await o.tab("more"); await o.click('[data-app="sitter"]', 200);
  const D = o.w.document; D.getElementById("st_notes").value = "food in the top drawer";
  D.getElementById("stsave").click(); await B.tick(200);
  const s1 = JSON.parse(o.files["fishroom/sitter.json"]);
  check(s1.notes === "food in the top drawer" && J(s1.zFuture) === J({ kept: 1 }) && s1.away === true, `Save Details keeps the unknown key (${J(s1)})`);
  D.getElementById("st_notes").value = "door code 1234"; D.getElementById("stclose").click(); await B.tick(200);
  const s2 = JSON.parse(o.files["fishroom/sitter.json"]);
  check(s2.notes === "door code 1234" && J(s2.zFuture) === J({ kept: 1 }), "✕ (which saves what was typed) keeps it too");

  // ---- 9: Siphon's meals ----
  const h = await A.boot({ extra: ["app/www/sitter.js", "app/www/sitter-siphon.js"], now: "2026-12-26T10:00:00" });
  await A.tick(200);
  const SS = h.w.SitterSheet, SP = h.w.SiphonSitter, ARC = h.w.ARC;
  const from = "2026-12-28", to = "2027-01-25"; // (Leave Mon Dec 28, Back Mon Jan 25)
  for (const [set, fd, name] of [[{ days: [1, 4], mode: "closest" }, 5, "Five"], [{ days: [1, 3, 5], mode: "closest" }, 3, "Three"], [{ days: [1, 2, 3, 4, 5, 6], mode: "closest" }, 2, "Two"]]) {
    await h.send("fish_tank_update", { add: true, tank: name, changes: { group: "Shrimp", started: "2026-06-01", wcDays: 14, feedDays: fd, food: "Bacter AE", livestock: [{ name: "Blue Dream", count: 40 }] } });
    await h.send("fish_log", { tank: name, type: "feed", date: "2026-12-25" }); await A.tick(80);
    ARC.maintDays = set;
    const t = h.card()._model().tanks.find((x) => x.name === name);
    const meals = SS.dates(SP.itemOf(t, "", from, to).feed, from, to);
    const want = []; let d = t.nextFeed < from ? from : t.nextFeed;
    for (let i = 0; i < 60 && d < to; i++) { want.push(d); d = ARC.maintSnap(add(d, fd), set, { today: d, lastDone: d, every: fd }); }
    check(J(meals) === J(want) && meals.every((x) => set.days.includes(iso(x))), `every ${fd} days, ${J(set.days)}: every meal on a maintenance day, as the app moves them (${J(meals)})`);
    check(J(SS.dates(SP.itemOf(t).feed, from, to)) === J(want), `every ${fd}: the same with no trip dates handed over`);
    ARC.maintDays = null;
    const plain = SS.dates(SP.itemOf(t, "", from, to).feed, from, to);
    check(!SP.itemOf(t, "", from, to).feed.on && plain.length && plain[1] === add(plain[0], fd), `every ${fd}, off: every ${fd} days as before`);
  }
  await h.send("fish_tank_update", { add: true, tank: "Exact", changes: { group: "Shrimp", started: "2026-06-01", feedDays: 5, maintExact: true, livestock: [{ name: "Blue Dream", count: 4 }] } });
  await h.send("fish_tank_update", { add: true, tank: "Daily", changes: { started: "2026-06-01", feedDays: 1, livestock: [{ name: "Guppy", count: 4 }] } });
  await A.tick(80);
  ARC.maintDays = { days: [1, 4], mode: "closest" };
  const tk = (n) => h.card()._model().tanks.find((x) => x.name === n);
  check(!SP.itemOf(tk("Exact"), "", from, to).feed.on, "Keep Exact Date: the meals aren't moved");
  check(!SP.itemOf(tk("Daily"), "", from, to).feed.on && SS.dates(SP.itemOf(tk("Daily"), "", from, to).feed, from, to).length === 28, "daily feeding: every day, as before");

  // ---- 13: "Feed On Friday" ----
  const sh = SS.build({ app: "Corkbark", word: "Animals", from: "2027-01-01", to: "2027-01-03", today: "2026-12-26", items: [{ id: "x", name: "Rex", kind: "snake", feed: { every: 7, next: "2027-01-01" } }, { id: "y", name: "Bo", kind: "snake", feed: { every: 7, next: "2027-01-01", food: "Pellets" } }], settings: {} });
  const tx = SS.text(sh);
  check(/\bFeed On Friday\b/.test(tx) && !/Feed: Feed/.test(tx), `no food named: "Feed On Friday" (${(tx.match(/.*On Friday.*/g) || []).join(" | ")})`);
  check(/Feed: Pellets On Friday/.test(tx), "a food named: \"Feed: Pellets On Friday\"");
  console.log(bad ? `test3053: ${bad} failed` : "test3053: all passed");
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
