// test7001 (Stephen, Jan 1 2027, decision 4; Rule 0): a day with more than 5 jobs due posts the 5 most overdue as their
// own notifications plus one "+N More Due Today" (Siphon: test5951). Leaflitter's One Per Colony did the same only up to 30
// and put the rest in the summary, which an iPhone never shows, so those jobs were dropped there: now it is 5 plus one
// "+N More Due Today" of its own, on Android and iPhone. (Corkbark: test4530.)
const assert = require("assert");
const L = require("./e5leaf.js"), { tick } = L;
(async () => {
  const a = await L.boot({ now: "2027-01-05T12:00:00" });
  for (let i = 1; i <= 8; i++) await L.addColony(a, { name: `Colony ${String.fromCharCode(64 + i)}`, count: 20 });
  a.w.localStorage.setItem("isopod/remind", "on");
  a.w.localStorage.setItem("isopod/remEach", "1");
  await tick(300);
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "apps/isopod/src/isoapp.js"), "utf8");
  assert.ok(/REM_GROUP = "leaflitter\.reminders", REM_CAP = 5,/.test(src), "the cap is 5");
  assert.ok(src.includes("if (more) out.push(note({ id: idOf(`more|${d.date}`), title: `+${more} More Due Today`"), "the rest are one +N More Due Today");
  const plan = a.w.IsoApp.remPlan().filter((n) => n.extra && n.extra.rem === "lf" && n.extra.day);
  {
    const byDay = {}; plan.forEach((n) => { const d = n.extra && n.extra.day; (byDay[d] = byDay[d] || []).push(n); });
    const busy = Object.values(byDay).find((l) => l.some((n) => /More Due Today$/.test(n.title)));
    assert.ok(busy, `a busy day has +N More Due Today: ${JSON.stringify(Object.values(byDay).map((l) => l.map((n) => n.title)))}`);
    const own = busy.filter((n) => !n.groupSummary && !/More Due Today$/.test(n.title)), mo = busy.find((n) => /More Due Today$/.test(n.title));
    assert.strictEqual(own.length, 5, "5 of their own");
    const sum = busy.find((n) => n.groupSummary), total = sum ? Number((/(\d+) Colonies To Tend$/.exec(sum.title) || [])[1]) : 0;
    assert.ok(total > 5 && mo.title === `+${total - 5} More Due Today`, `${mo.title} of ${total}`);
  }
  a.w.close();
  console.log("test7001 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
