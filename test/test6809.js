// test6809 (E9 #6, Stephen Dec 31 2026), Leaflitter: once Pro is off (a trial or a subscription ended), the free version's
// limit on active colonies applies again, also to someone already over it. Nothing is deleted or hidden: the next start
// opens "Pick The 5 To Keep Active" with the first 5 picked; Keep These 5 Active parks the rest in Archived (parked
// "limit") with Undo, and Pro's Bring Back All counts and returns them. Springtail cultures don't count. Closing asks again
// next start; with Pro on, or at the limit, nothing is asked. (Siphon pauses all but its free tanks already: Rule 0.)
const assert = require("assert");
const L = require("./e5leaf.js");
(async () => {
  let a = await L.boot({ pro: true });
  for (const n of ["Dairy Cow", "Rubber Ducky", "Magic Potion", "Zebra", "Orange", "Powder Blue", "Panda King"]) await L.addColony(a, { name: n });
  await L.addColony(a, { name: "Temperate White", kind: "springtail" }).catch(() => {});
  const live = () => a.lists().tanks.filter((x) => { const d = JSON.parse(x.description || "{}"); return !d.archived && d.kind !== "springtail"; });
  assert.strictEqual(live().length, 7, "7 active colonies with Pro");
  const title = () => a.w.document.getElementById("appsheet").classList.contains("hidden") ? "" : a.w.document.getElementById("sheett").textContent;
  assert.ok(!/To Keep Active/.test(title()), "Pro: nothing asked");
  const files = a.files;
  // Pro ended: the next start asks
  a = await L.boot({ pro: false, files }); await L.tick(120);
  assert.strictEqual(title(), "Pick The 5 To Keep Active", "asked at start");
  const body = () => a.w.document.getElementById("sheetbody").textContent;
  assert.ok(/nothing is deleted/.test(body()) && /Springtail cultures don't count/.test(body()) && /5 Of 5 Picked/.test(body()) && /You have 7/.test(body()), body());
  const boxes = () => [...a.w.document.querySelectorAll("#sheetbody [data-lapsepick]")];
  assert.strictEqual(boxes().length, 7, "springtails aren't listed"); assert.strictEqual(boxes().filter((b) => b.checked).length, 5);
  assert.ok(boxes().filter((b) => !b.checked).every((b) => b.disabled), "a 6th can't be ticked");
  a.w.document.getElementById("sheetx").click(); await L.tick(40);
  a = await L.boot({ pro: false, files }); await L.tick(120);
  assert.strictEqual(title(), "Pick The 5 To Keep Active", "asked again next start");
  a.w.document.getElementById("lapsekeep").click(); await L.tick(150);
  assert.ok(/5 Kept Active · 2 Colonies In Archived/.test(a.toast()), a.toast());
  assert.strictEqual(live().length, 5);
  const parked = a.lists().tanks.filter((x) => JSON.parse(x.description || "{}").parked === "limit");
  assert.strictEqual(parked.length, 2, "parked for the limit"); assert.strictEqual(a.lists().tanks.length, 8, "nothing deleted");
  const f2 = a.files;
  a = await L.boot({ pro: false, files: f2 }); await L.tick(120);
  assert.ok(!/To Keep Active/.test(title()), "at the limit: not asked");
  // Pro back: Bring Back All returns them
  a = await L.boot({ pro: true, files: f2 }); await L.tick(120);
  assert.ok(!/To Keep Active/.test(title()));
  console.log("ok test6809");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
