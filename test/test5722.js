// Corkbark review fixes (corkfix), moving in and the animal page (test5722): Add An Animal has Last Fed and Last Shed (in
// the Feeding section), logged with the animal so its reminders start from them; an animal never fed here says when its
// first feed is and shows in Coming Up; the New Arrival Checklist checks its feed and weigh steps from what's logged, and
// its dated steps (and an offered checklist) show on Today with Done / Start; Care on the animal page is a menu of its care
// jobs, each logged in one tap with Undo; Mark For Sale and Hand Over Records are on the Details tab; a rodent eater's
// Fed With… has rodent picks with weights that fill Prey and Prey Weight.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  const { w, $, $$, click, fill, toast, R } = T;
  const td = R.model.today;
  const ago = (n) => { const d = new Date(td + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - n); return d.toISOString().slice(0, 10); };
  // ---- Add An Animal with Last Fed and Last Shed
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]');
  assert.ok($("#a_lastfed") && $("#a_lastshed") && !$("#a_lastfed").closest("details.moredet"), "in the Feeding part, not under More Details");
  fill("a_name", "rusty"); fill("a_feed", "10"); fill("a_acq", "2025-05-01"); fill("a_lastfed", ago(4)); fill("a_lastshed", ago(20));
  await click('[data-act="save"]');
  assert.ok(/^✅ Added Rusty · Last Fed .+ · Last Shed /.test(toast()), toast());
  const rusty = R.model.byId.rusty;
  assert.strictEqual(rusty.due, (() => { const d = new Date(ago(4) + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 10); return d.toISOString().slice(0, 10); })(), "due from the last feed");
  assert.ok(rusty.logs.some((l) => l.d.type === "shed" && l.d.date === ago(20)));
  // a future Last Fed is refused
  await click('[data-act="addanimal"]'); fill("a_name", "zed"); fill("a_lastfed", "2099-01-01"); await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Last Fed: Pick A Past Date"); await click('[data-act="close"]');
  // ---- never fed here: says when, and is in Coming Up
  await click('[data-act="addanimal"]'); fill("a_name", "moss"); fill("a_feed", "5"); fill("a_acq", "2025-01-01"); await click('[data-act="save"]');
  assert.ok(/^No Feeds Logged Yet · First Feed /.test(R.model.byId.moss.statusText), R.model.byId.moss.statusText);
  assert.ok(R.model.upcoming.some((a) => a.id === "moss"), "in Coming Up");
  // ---- New Arrival Checklist: offered → Today has Start; started → its dated steps; a logged weight/feed checks them
  await click('[data-act="addanimal"]'); fill("a_name", "noodle"); await click('[data-act="save"]');
  await click('[data-act="tab"][data-t="today"]');
  const arow = () => $$(".trow").filter((r) => /Noodle/.test(r.textContent) && r.querySelector('[data-act="arrstart"], [data-act="arrstep"]'));
  assert.ok(arow().some((r) => /New Arrival Checklist Ready/.test(r.textContent) && r.querySelector('[data-act="arrstart"]')), "offered: Start on Today");
  await click(arow()[0].querySelector('[data-act="arrstart"]'));
  assert.ok(/Arrival Checklist Started/.test(toast()), toast());
  await click('[data-act="tab"][data-t="today"]');
  const steps = arow().map((r) => r.textContent);
  assert.ok(steps.length >= 1 && steps.every((t) => /Arrival: /.test(t)), JSON.stringify(steps));
  // a weight and a feed logged elsewhere check the steps
  const noodle = R.model.byId.noodle;
  const L = (x) => { const p = w.ReptileLogic.log(R.db.forLogic(), { source: "app", animal: "Noodle", date: td, ...x }, Date.now()); assert.ok(p.result.ok, p.result.error); R.db.apply(p); };
  L({ type: "feed", prey: "Pinky Mouse" });
  if (noodle.trackWeight) L({ type: "weight", grams: 80 });
  R.refresh(); R.render();
  const v = R.model.byId.noodle.arrival.steps.map((s) => s.k);
  await click('[data-act="animal"][data-id="noodle"]');
  const feedStep = $$(".arrstep").find((b) => /Feed|Food/.test(b.textContent));
  if (feedStep) assert.strictEqual(feedStep.getAttribute("aria-pressed"), "true", "the feed step is checked by the logged feed: " + feedStep.textContent);
  if (noodle.trackWeight) { const ws = $$(".arrstep").find((b) => /Weigh/.test(b.textContent)); if (ws) assert.strictEqual(ws.getAttribute("aria-pressed"), "true"); }
  assert.ok(v.length > 0);
  // ---- Care menu on the animal page
  const care = $$('.k-qmenu [data-act="carenow"][data-id="noodle"]');
  assert.ok(care.length >= 6, "each care job, one tap: " + care.length);
  assert.ok($$('.k-qmenu [data-kind="care"][data-id="noodle"]').some((b) => /Other Care/.test(b.textContent)));
  await click(care.find((b) => b.dataset.care === "water"));
  assert.strictEqual(toast(), "✅ Logged: Noodle Water Changed"); assert.ok(!$("#toastact").classList.contains("hidden"), "Undo");
  // ---- Details: Mark For Sale and Hand Over Records
  await click('[data-act="atab"][data-t="details"]');
  const fs = $('main [data-act="forsale"][data-id="noodle"]'); assert.ok(fs && /Mark For Sale/.test(fs.textContent));
  assert.ok($('main [data-act="handover"][data-id="noodle"]'));
  await click(fs); assert.ok($("#shtitle"), "the For Sale sheet opens"); await click('[data-act="close"]');
  // ---- rodent picks on a snake's Fed With…
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); if (d.id === "rusty") { d.group = "snake"; it.description = JSON.stringify(d); } }); R.refresh(); R.render();
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="animal"][data-id="rusty"]');
  await click('.k-qmenu [data-act="log"][data-kind="feed"][data-id="rusty"]');
  const mr = $('[data-act="pickrodent"][data-v="Medium Rat"]'); assert.ok(mr, "rodent picks");
  await click(mr); assert.deepStrictEqual([$("#f_prey").value, $("#f_preyg").value], ["Medium Rat", "120"]);
  console.log("test5722 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
