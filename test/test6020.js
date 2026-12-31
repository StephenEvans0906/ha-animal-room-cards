// Corkbark: ‹ Back on a second step (Stephen, Dec 30 2026: an animal's Log, then Care by mistake, had no way back to the Log
// choices). Log → another kind, Paired, More Options' rows (Done For All) and a quick menu's Other Care… each get a ‹ Back at
// the top left that goes to where they came from, nothing saved ("Nothing Saved"); typing asks first; the phone's Back too.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const t = await boot();
  await t.addAnimal("Noodle", { a_species: "Ball Python" });
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click('[data-act="animal"]');
  const title = () => t.$("#shtitle") && t.$("#shtitle").textContent.trim();
  const backBtn = () => t.$('#sheethost [data-act="sheetback"]');
  const picked = () => { const b = t.$('#sheethost [data-act="pickk"][aria-pressed="true"]'); return b && b.dataset.v; };
  const logs = () => Object.values(t.dump()).join("").split('"type"').length;
  const n0 = logs();
  // 1. More (the Log sheet, every kind) → Care: a ‹ Back, top left (before the title), back to the Log sheet as it opened
  await t.click('.qgrid [data-kind="more"]');
  assert.strictEqual(title(), "Log For Noodle"); assert.ok(!backBtn(), "the first sheet has no ‹ Back"); const first = picked();
  await t.click('#sheethost [data-act="pickk"][data-v="care"]');
  assert.strictEqual(picked(), "care"); const b = backBtn(); assert.ok(b, "‹ Back on the second step");
  assert.strictEqual(b.textContent.trim(), "‹ Back");
  assert.ok(b.compareDocumentPosition(t.$("#shtitle")) & 4, "‹ Back comes before the title (top left)");
  assert.strictEqual(b.parentNode, t.$("#shtitle").parentNode, "in the sheet's head");
  await t.click('#sheethost [data-act="pickk"][data-v="note"]');
  assert.strictEqual(picked(), "note"); assert.ok(backBtn(), "a chain of kinds keeps ‹ Back");
  await t.click(backBtn());
  assert.strictEqual(picked(), first, "back to the Log sheet as it first opened"); assert.ok(!backBtn(), "no ‹ Back on the first sheet again");
  assert.strictEqual(t.toast(), "Nothing Saved"); assert.strictEqual(logs(), n0, "nothing saved");
  // 2. typed into the second step: Back asks first, a second Back throws it away (as Back on a sheet does)
  await t.click('#sheethost [data-act="pickk"][data-v="care"]');
  const note = t.$("#f_note"); note.value = "misted twice"; note.dispatchEvent(new t.w.Event("input", { bubbles: true }));
  await t.click(backBtn());
  assert.ok(/Not Saved Yet/.test(t.toast()), t.toast()); assert.strictEqual(picked(), "care", "still on Care");
  await t.click(backBtn());
  assert.strictEqual(picked(), first); assert.strictEqual(t.toast(), "Threw Away What You Typed"); assert.strictEqual(logs(), n0);
  // 3. the phone's Back (and Escape) on the second step goes back one step, then closes
  await t.click('#sheethost [data-act="pickk"][data-v="shed"]');
  assert.strictEqual(picked(), "shed"); assert.strictEqual(t.w.__reptileBack(), true);
  assert.strictEqual(picked(), first, "phone Back: back to the Log choices"); assert.ok(t.$("#sheethost .sheet"));
  assert.strictEqual(t.w.__reptileBack(), true); assert.ok(!t.$("#sheethost .sheet"), "then Back closes it");
  // 4. Paired (Breeding's own sheet) from the Log sheet
  await t.click('.qgrid [data-kind="more"]');
  const pair = t.$('#sheethost [data-act="pickk"][data-v="pair"]');
  if (pair) { await t.click(pair); assert.ok(backBtn(), "Paired's sheet has ‹ Back: " + title()); await t.click(backBtn()); assert.strictEqual(title(), "Log For Noodle"); }
  await t.click('#sheethost [data-act="close"]');
  // 5. a quick menu's Other Care… : ‹ Back opens the menu again
  const careTile = [...t.$$(".qgrid .k-qopen")].find((x) => /Care/.test(x.textContent)); assert.ok(careTile, "the Care tile");
  await t.click(careTile); const menu = t.$("#" + careTile.dataset.kqm); assert.ok(!menu.hidden, "menu open");
  await t.click([...menu.querySelectorAll("button")].find((x) => /Other Care/.test(x.textContent)));
  assert.strictEqual(picked(), "care"); assert.ok(backBtn(), "‹ Back after a quick menu");
  await t.click(backBtn());
  assert.ok(!t.$("#sheethost .sheet"), "the sheet closes"); assert.ok(!t.$("#" + careTile.dataset.kqm).hidden, "and the Care menu is open again");
  assert.strictEqual(t.toast(), "Nothing Saved");
  t.w.document.body.click(); await t.sleep(30);
  // 6. More Options' rows (Done For All: Weigh, Log A Purchase) go back to More Options
  await t.click('[data-act="tab"][data-t="animals"]');
  const mm = t.$('[data-act="mainmenu"]'); assert.ok(mm, "More Options on the Animals page");
  {
    await t.click(mm); assert.strictEqual(title(), "More Options");
    await t.click('#sheethost [data-act="menugo"][data-v="purchase"]'); assert.ok(backBtn(), "Log A Purchase from More Options: " + title());
    await t.click(backBtn()); assert.strictEqual(title(), "More Options");
    const bw = t.$('#sheethost [data-act="menugo"][data-v="batch:weight"]');
    assert.ok(bw, "Done For All: Weigh row"); await t.click(bw);
    if (title() !== "More Options") { assert.ok(backBtn(), "Done For All from More Options: " + title()); await t.click(backBtn()); assert.strictEqual(title(), "More Options"); } else console.log("  (Done For All: Weigh stayed on More Options: " + t.toast() + ")");
    await t.click('#sheethost [data-act="close"]');
  }
  await t.click('[data-act="animal"]');
  // 7. a sheet opened from the page itself has no ‹ Back
  await t.click('.qgrid [data-kind="more"]'); assert.ok(!backBtn()); await t.click('#sheethost [data-act="close"]');
  console.log("test6020 ok: Corkbark ‹ Back on a second step");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
