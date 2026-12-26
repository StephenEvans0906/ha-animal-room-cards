// Duet campaign 3, Corkbark in the app (D5 #2, #4, #6, #8, #9, #10; D2 C1, C2; D7 #7; D8 #10):
// 1. Restore From A File on Free keeps 5 active (the rest archived with their history), and the sheet and toast say so
// 2. the Pro sheet opened at the limit says why (the count and what to do)
// 3. a Leopard Gecko (Prey blank) gets the insect picks and Dusting; a Crested Gecko's plant picks are CGD and Fruit
// 4. a backdated feed when the freezer had none then says nothing was taken
// 5. a label link while a form has typed text keeps the form and asks (Open <Name> on the toast)
// 6. a disarmed Tap Again row is redrawn
// 7. saving the Pet Sitter Sheet's dates redraws Today at once (Away card, nothing late)
// 8. the Today badge's count is hidden text ", N Due"; feed rows read "Feed Overdue Since …", as the animal page (R5 finding 14)
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const day = (d) => Date.parse(`${d}T15:00:00`);
(async () => {
  // ---- 1. a backup of 8 animals, made with Pro on, restored on a free phone
  let T = await boot({});
  T.R.db.settings.pro = true;
  for (let i = 1; i <= 8; i++) await T.addAnimal(`Snake ${i}`, { a_feed: "7" });
  assert.strictEqual(T.R.model.active.length, 8);
  T.R.db.settings.pro = false;
  const text = await T.R.db.exportBackup(new Date(day("2026-12-24")));
  T = await boot({});
  let { $, click, toast, R } = T;
  R.importText(text); await sleep(30);
  assert.ok(/Free keeps 5 active animals: 3 of these go to Archived Animals with their history/.test($("#sheethost").textContent), $("#sheethost").textContent);
  await click('#sheethost [data-act="save"]'); await sleep(80);
  assert.strictEqual(R.model.active.length, 5); assert.strictEqual(R.model.archived.length, 3);
  assert.ok(/✅ Restored 8 Animals And 0 Log Entries · 3 Kept In Archived Animals \(Free Keeps 5 Active\)/.test(toast()), toast());
  assert.ok(R.model.archived.every((a) => a.archivedOn === "2026-12-24"));

  // ---- 2. ➕ Animal at the limit: the Pro sheet says why
  await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]');
  assert.ok($("#prowhy") && /You have 5 active animals, and Corkbark Free keeps 5\. Archive one to add another/.test($("#prowhy").textContent), $("#sheethost").textContent);
  await click('#sheethost [data-act="close"]');

  // ---- 3-6 on a fresh phone
  T = await boot({}, day("2026-12-15")); ({ $, click, toast, R } = T);
  const { w, fill } = T;
  await T.addFeeder("Small Rat", 0);
  await T.addAnimal("Pancake", { a_species: "Leopard Gecko", a_feed: "4" });
  await T.addAnimal("Mango", { a_species: "Crested Gecko", a_feed: "3", a_prey: "" });
  await T.addAnimal("Atlas", { a_species: "Ball Python", a_feed: "7" });
  const id = (n) => R.model.active.find((a) => a.name === n).id;
  // a tap on a Log button for an animal and kind (as the app's own buttons do)
  const logFor = async (aid, kind) => { const b = w.document.createElement("button"); b.dataset.act = "log"; b.dataset.id = aid; b.dataset.kind = kind; w.document.getElementById("app").appendChild(b); await click(b); };
  await logFor(id("Pancake"), "feed");
  let sheet = $("#sheethost").textContent;
  assert.ok(/Calcium \+ D3/.test(sheet) && /Crickets/.test(sheet), "Leopard Gecko: Dusting and insect picks: " + sheet.slice(0, 300));
  await click('#sheethost [data-act="close"]');
  await logFor(id("Mango"), "feed");
  sheet = $("#sheethost").textContent;
  assert.ok(/CGD/.test(sheet) && !/Collards/.test(sheet), "Crested Gecko: CGD and Fruit, no greens: " + sheet.slice(0, 300));
  await click('#sheethost [data-act="close"]');
  // 4. the freezer: none until a buy logged today; a feed dated yesterday takes none
  const fz = R.model.freezer[0];
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:freezer"]');
  await click(`[data-act="fzbuy"][data-id="${fz.id}"]`); fill("z_qty", "10"); await click('#sheethost [data-act="save"]');
  assert.strictEqual(R.model.freezer[0].count, 10);
  await logFor(id("Atlas"), "feed");
  fill("f_fz", fz.id); w.document.getElementById("f_fz").dispatchEvent(new w.Event("change")); w.document.getElementById("f_pull").checked = true;
  fill("f_date", "2026-12-14"); await click('#sheethost [data-act="save"]'); await sleep(30);
  assert.strictEqual(R.model.freezer[0].count, 10);
  assert.ok(/No Small Rat Taken: The Freezer Had None On Dec 14/.test(toast()) && !/Taken From The Freezer/.test(toast()), toast());
  // 5. a label link with typed text
  await logFor(id("Atlas"), "note");
  const note = $("#sheethost textarea"); note.value = "Half typed"; note.dispatchEvent(new w.Event("input", { bubbles: true }));
  assert.ok(R.ui.sheet && R.ui.sheet.dirty, "the sheet knows it was typed in");
  R.openLink(w.CorkbarkLabel.link(id("Pancake"))); await sleep(30);
  assert.ok($("#sheethost .sheet") && $("#sheethost textarea").value === "Half typed", "the form stays");
  assert.ok(/Not Saved Yet: Save or cancel this first, or tap Open Pancake to leave what you typed\./.test(toast()), toast());
  assert.strictEqual($("#toastgo").textContent, "Open Pancake");
  await click("#toastgo"); await sleep(30);
  assert.ok(!$("#sheethost .sheet") && R.ui.animal === id("Pancake"), "Open Pancake leaves the form");
  // 6. Tap Again disarmed by a tap elsewhere goes back to its first look
  await click('[data-act="tab"][data-t="log"]');
  const del = $('[data-act="dellog"]'); assert.ok(del);
  await click(del); assert.ok(R.ui.open);
  const before = $("main").innerHTML;
  await click('[data-act="tab"][data-t="log"]'); await sleep(10);
  assert.ok(!R.ui.open && $("main").innerHTML !== before, "the armed row is drawn again");

  // ---- 7, 8: Away Dates saved from the sheet; the badge
  T = await boot({}, day("2026-12-12")); ({ $, click, toast, R } = T);
  await T.addAnimal("Bo", { a_feed: "7" });
  R.db.lists.animals.forEach((it) => { const d = JSON.parse(it.description); d.acquired = "2026-12-01"; delete d.added; delete d.arrival; it.description = JSON.stringify(d); });
  await R.db.save(); R.refresh(); R.render(); await click('[data-act="tab"][data-t="today"]');
  assert.ok(/Feed Overdue Since Dec 8/.test($("main").textContent), $("main").textContent.slice(0, 300));
  const badge = $(".nav .badge"); assert.strictEqual(badge.getAttribute("aria-hidden"), "true"); assert.ok(!badge.hasAttribute("aria-label"));
  assert.strictEqual(badge.nextElementSibling.className, "vh"); assert.strictEqual(badge.nextElementSibling.textContent, ", 1 Due");
  R.openSitter(); await sleep(80);
  const set = (k, v) => { const el = T.w.document.getElementById(k); el.value = v; el.dispatchEvent(new T.w.Event("change")); el.dispatchEvent(new T.w.Event("input")); };
  set("st_from", "2026-12-10"); set("st_to", "2026-12-14");
  await click("#stsave"); await sleep(60);
  assert.strictEqual(toast(), "✅ Sitter Details Saved");
  assert.strictEqual(R.model.dueCount, 0, "Today redrawn at once"); assert.ok(R.model.away && R.model.away.now);
  assert.ok(/✈️ Away Until/.test(T.w.document.getElementById("app").textContent), "the Away card is drawn");
  console.log("test2651 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
