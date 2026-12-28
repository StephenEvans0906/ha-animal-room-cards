// test3647 (R11 finding 14, speed: Corkbark Today and Animals drew about twice as slowly with 150 animals on the new look):
// the kit's look pass (APPKIT.kitify) ran three times after every draw: the app's own call, then the page watcher's pass
// over the whole page for the draw, then another for the first pass's own changes. Now one draw is one pass; something
// drawn later outside it (a pop-up added to the page) still gets its own pass and the kit's look.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const J = JSON.stringify;
const it = (uid, summary, d) => ({ uid, summary, status: "needs_action", description: J({ v: 1, updated: 1, ...d }) });
(async () => {
  const animals = [];
  for (let i = 0; i < 150; i++) animals.push(it(`u-a${i}`, `Animal ${i}`, { id: `a${i}`, species: i % 2 ? "Ball Python" : "Leopard Gecko", group: i % 2 ? "snake" : "lizard", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", care: { mist: 2 } }));
  const T = await boot({ "reptileroom/animals.json": J(animals), "reptileroom/settings.json": J({ pro: true }) });
  const K = T.w.APPKIT; assert.ok(K && K.stat, "the kit counts its passes");
  await sleep(50);
  for (const tab of ["today", "animals", "log", "today"]) {
    const n0 = K.stat.passes;
    await T.click(`[data-act="tab"][data-t="${tab}"]`); await sleep(60);
    assert.strictEqual(K.stat.passes - n0, 1, `${tab}: ${K.stat.passes - n0} passes for one draw`);
    assert.ok(T.$$("#app button").every((b) => b.closest(".k-nav, .k-tabs, .k-pills, svg") || /(^|\s)k-/.test(b.className) || !b.className), `${tab}: every button has the kit's look`);
  }
  assert.ok(T.$$("#app [data-act=\"animal\"]").length >= 150 || T.$$("#app .trow").length > 0, "the rows are drawn");
  // a pop-up added later, outside the app's draw, still gets the kit's look from the watcher
  const n0 = K.stat.passes;
  const d = T.w.document.createElement("div"); d.innerHTML = '<button type="button" class="btn acc">Later</button>'; T.w.document.body.appendChild(d);
  await sleep(60);
  assert.ok(d.querySelector("button").classList.contains("k-btn"), "a later button gets the kit's look");
  assert.ok(K.stat.passes - n0 <= 2, `later: ${K.stat.passes - n0} passes`);
  console.log("test3647 ok: one kit pass per Corkbark draw");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
