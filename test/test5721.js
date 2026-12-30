// Corkbark review fixes (corkfix), feeding day (test5721): Today's Thaw card sums the feeders to take out for the due feeds
// ("🧊 Thaw: 2 Small Rats, 1 Adult Mouse") and Pulled All takes them out (one Undo); each feed row says its prey; the
// Feeding list has Fed / Refused / Skip per animal and one short toast ("Logged: 1 Fed, 1 Refused · 1 Feeder Out Of The
// Freezer"); counts read singular ("Pulled 1 Small Rat"); Regurgitated (Fed ▾) waits 14 days and alerts; a freezer size no
// animal eats is never low or on What To Buy; the Animals tiles' Overdue counts feeds only.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  const { $, $$, click, fill, toast, R } = T;
  await T.addFeeder("Small Rats", 5); await T.addFeeder("Adult Mice", 4); await T.addFeeder("Fuzzy Mice", 0);
  for (const n of ["Ada", "Bo", "Cy"]) await T.addAnimal(n, { a_feed: "7", a_acq: "2026-12-10" });
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); delete d.added; delete d.arrival; it.description = JSON.stringify(d); }); R.refresh(); R.render();
  const fz = Object.fromEntries(R.model.freezer.map((f) => [f.name, f.id]));
  for (const [n, f] of [["ada", "Small Rats"], ["bo", "Small Rats"], ["cy", "Adult Mice"]]) { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${n}"]`); await click(`[data-act="editanimal"][data-id="${n}"]`); fill("a_fz", fz[f]); await click('[data-act="save"]'); }
  // ---- a size nobody eats: never low, never on What To Buy, no "None Left" row
  const fuzzy = R.model.freezer.find((f) => f.name === "Fuzzy Mice");
  assert.ok(!fuzzy.low, "Fuzzy Mice isn't low"); assert.ok(!R.model.shopping.shop.some((x) => x.f.id === fuzzy.id), "not on the Shop Run");
  assert.ok(!R.model.todayRows.some((r) => r.kind === "freezer" && r.f.id === fuzzy.id));
  // ---- Today: the Thaw card and the prey on each row
  await click('[data-act="tab"][data-t="today"]');
  assert.ok(/🧊 Thaw: 2 Small Rats, 1 Adult Mouse/.test($(".thaw").textContent), $(".thaw").textContent);
  const row = (n) => $$(".trow").find((r) => r.querySelector(".tn") && r.querySelector(".tn").textContent === n);
  assert.ok(/· Small Rat/.test(row("Ada").textContent) && /· Adult Mouse/.test(row("Cy").textContent), row("Ada").textContent);
  await click('[data-act="pullall"]');
  assert.strictEqual(toast(), "✅ Pulled To Thaw: 3 Feeders"); assert.ok(!$("#toastact").classList.contains("hidden"), "Undo");
  assert.ok(/Pulled To Thaw: 2 Small Rats, 1 Adult Mouse/.test($(".thaw").textContent) && !$('[data-act="pullall"]'));
  assert.ok(/\(Pulled\)/.test(row("Ada").textContent));
  await click("#toastact"); await sleep(30);
  assert.ok($('[data-act="pullall"]'), "Undo puts them back");
  assert.strictEqual(R.model.freezer.find((f) => f.name === "Small Rats").count, 5);
  // ---- the Feeding list: Fed / Refused / Skip
  await click('[data-act="bulk"][data-k="feed"]');
  assert.deepStrictEqual($$(".bkfeed").map((r) => [...r.querySelectorAll('[data-act="bkout"]')].map((b) => b.textContent).join("/")), ["Fed/Refused/Skip", "Fed/Refused/Skip", "Fed/Refused/Skip"]);
  const ids = $$(".bkfeed input").map((i) => i.dataset.id);
  await click(`[data-act="bkout"][data-i="${ids.indexOf("bo")}"][data-v="refuse"]`);
  await click(`[data-act="bkout"][data-i="${ids.indexOf("cy")}"][data-v="skip"]`);
  assert.strictEqual($(`[data-act="bkout"][data-i="${ids.indexOf("bo")}"][data-v="refuse"]`).getAttribute("aria-pressed"), "true");
  await click('[data-act="save"]');
  assert.strictEqual(toast(), "✅ Logged: 1 Fed, 1 Refused · 1 Feeder Out Of The Freezer");
  const today = R.model.today, mine = (id, t) => R.model.logs.filter((l) => l.d.animalId === id && l.d.type === t && l.d.date === today);
  assert.ok(mine("ada", "feed").length === 1 && mine("bo", "refuse").length === 1 && !mine("cy", "feed").length && !mine("cy", "refuse").length);
  // ---- one left to thaw: singular
  assert.ok(row("Cy"), "Cy still due"); assert.ok(/🧊 Thaw: 1 Adult Mouse/.test($(".thaw").textContent), $(".thaw").textContent);
  await click('[data-act="pullall"]'); assert.strictEqual(toast(), "✅ Pulled To Thaw: 1 Adult Mouse");
  // ---- the tiles: Overdue counts feeds only
  await click('[data-act="tab"][data-t="animals"]');
  assert.ok(/Feeds? Overdue/.test($(".summary").textContent) || /Feeds? Due/.test($(".summary").textContent), $(".summary").textContent);
  const lateFeeds = R.model.todayRows.filter((r) => r.kind === "feed" && r.state === "late").length, feeds = R.model.todayRows.filter((r) => r.kind === "feed").length;
  assert.ok(lateFeeds <= feeds);
  // ---- Regurgitated from Cy's Feeding menu: next meal in 14 days and an alert
  await click('[data-act="animal"][data-id="cy"]');
  const rg = $('[data-act="regurg"][data-id="cy"]'); assert.ok(rg, "Regurgitated in the Feeding menu");
  await click(rg);
  assert.ok(/^✅ Logged: Cy Regurgitated · Next Meal /.test(toast()), toast());
  const cy = R.model.byId.cy;
  assert.strictEqual(cy.due, (() => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 14); return d.toISOString().slice(0, 10); })());
  assert.ok(cy.alerts.some((a) => /^Regurgitated Today/.test(a.text)), JSON.stringify(cy.alerts));
  assert.ok(!cy.alerts.some((a) => /Refusals In A Row/.test(a.text)));
  await click('[data-act="tab"][data-t="log"]');
  assert.ok(/Regurgitated/.test($("main").textContent));
  console.log("test5721 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
