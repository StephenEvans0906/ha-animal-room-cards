// Duet campaign 4, Corkbark app (apps/reptile/www): the fixes on screens.
// E13 #1 damaged data said at start, Backup & Restore's card, Automatic Backup paused · E13 #5 a double tap never confirms
// E8 #3 buttons name what they act on · E8 #4 a gone toast has no Undo and no old words · E8 #5 no words run together
// E12 #1 a blocked Daily Reminder is said · E14 #3 a sale typed with an animal's name is its sale · E9 #10 the test switch is
// test-build only · E10 #3 #6 restore: duplicate ids left out, no version / the dashboard's backup read · E10 #4 labels with a
// very long id · E10 #11 Govee names tidied · E9 #5 Lifetime with a running subscription says so
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const P = "reptileroom/";
const item = (summary, d) => ({ uid: `u-${d.id}`, summary, status: "needs_action", description: JSON.stringify(d) });
(async () => {
  // ---- E13 #1: a damaged animals.json at start ----
  {
    const good = JSON.stringify([item("Noodle", { id: "noodle", name: "Noodle", feedEvery: 7, lastFed: "2026-12-20" })]);
    const store = { [P + "animals.json"]: '{"animals":[]}', [P + "animals.json.bak"]: good };
    const t = await boot(store);
    await sleep(500);
    assert.ok(/Some Saved Data Was Damaged: Animals: Damaged, Put Back From The Spare Copy/.test(t.toast()), t.toast());
    assert.ok(t.$("#toastgo") && /Backup & Restore/.test(t.$("#toastgo").textContent), "the toast goes to Backup & Restore");
    assert.strictEqual(t.R.model.animals.map((a) => a.name).join(","), "Noodle", "the spare is shown");
    await t.click("#toastgo");
    const card = t.$(".probcard");
    assert.ok(card && /Saved Data Problem/.test(card.textContent) && /Automatic Backup is paused/.test(card.textContent), "Backup & Restore says so");
    assert.strictEqual(t.dump()[P + "animals.json.damaged.json"], '{"animals":[]}', "the damaged text is kept");
    assert.strictEqual(await t.w.__autoBackup(), false, "no Automatic Backup while the data looks damaged");
    assert.ok(t.$('[data-act="clrdamaged"]'), "the keeper can say everything looks right");
    await t.click('[data-act="clrdamaged"]'); await sleep(50);
    assert.ok(/Automatic Backup Resumed/.test(t.toast()), t.toast());
    assert.strictEqual(t.dump()[P + "animals.json.damaged.json"], undefined);
  }
  // ---- the rest on one ordinary phone ----
  const ln = { perm: "granted", asked: 0, checkPermissions: async () => ({ display: ln.perm }), requestPermissions: async () => { ln.asked++; return { display: ln.perm === "prompt" ? "granted" : ln.perm }; }, schedule: async () => {}, cancel: async () => {}, getPending: async () => ({ notifications: [] }), registerActionTypes: async () => {}, addListener: () => {} };
  const t = await boot({}, Date.parse("2026-12-24T15:00:00"), (w) => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { LocalNotifications: ln } }; });
  await t.addAnimal("Mango", { a_species: "Leopard Gecko" });
  await t.addAnimal("Noodle", { a_species: "Ball Python" });
  // E8 #5: a reader-only ", " between the name and the species line
  await t.click('[data-act="tab"][data-t="animals"]');
  const row = t.$$('[data-act="animal"]').find((b) => /Mango/.test(b.textContent));
  assert.ok(row && /Mango, Leopard Gecko/.test(row.textContent.replace(/\s+/g, " ")), row && row.textContent);
  // E8 #3: Today's buttons and the log's ✏️ ✕ say what they act on
  await t.click('[data-act="tab"][data-t="today"]');
  const named = t.$$(".tdo button, .k-row-end button").filter((b) => b.offsetParent !== undefined);
  for (const b of named) { const l = b.getAttribute("aria-label") || ""; if (/^(Done|Fed|Refused|Weigh|Log Shed|Bought)$/.test(b.textContent.trim())) assert.ok(/Mango|Noodle|:/.test(l), `"${b.textContent.trim()}" has a name: ${l}`); }
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click(t.$$('[data-act="animal"]').find((b) => /Mango/.test(b.textContent)));
  const feed = t.$('[data-act="quickfeed"]'); if (feed) { await t.click(feed); await sleep(50); }
  await t.click('[data-act="tab"][data-t="log"]');
  const del = t.$('[data-act="dellog"]'), ed = t.$('[data-act="editlog"]');
  assert.ok(del, "a log row"); { assert.ok(/^Delete .+ · Mango · /.test(del.getAttribute("aria-label")), del.getAttribute("aria-label")); assert.ok(/^Edit /.test(ed.getAttribute("aria-label")) && ed.getAttribute("aria-label") !== "Edit Entry"); }
  // Edit Animal: the Max boxes and gear boxes say which
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click(t.$$('[data-act="animal"]').find((b) => /Mango/.test(b.textContent)));
  const ea = t.$('[data-act="editanimal"]') || t.$$("button").find((b) => /Edit Details/.test(b.textContent));
  if (!ea) { const det = t.$$("button").find((b) => /^Details$/.test(b.textContent.trim())); if (det) await t.click(det); }
  await t.click(t.$('[data-act="editanimal"]'));
  const maxes = t.$$('input[id^="a_t_"][id$="_1"]').map((i) => i.getAttribute("aria-label"));
  assert.ok(maxes.length && maxes.every((l) => /^\S.* Max \(/.test(l)) && new Set(maxes).size === maxes.length, maxes.join(" | "));
  const gev = t.$$('input[id^="a_gevery"]').map((i) => i.getAttribute("aria-label"));
  assert.ok(gev.length === 3 && new Set(gev).size === 3, gev.join(" | "));
  await t.click('[data-act="cancel"]').catch(() => {}); t.R.closeSheet && t.R.closeSheet();
  // E8 #4: a toast that went has no Undo to reach and its words go soon after
  const css = fs.readFileSync(path.join(WWW, "styles.css"), "utf8");
  assert.ok(/\.toast\.hidden button \{ display: none !important; \}/.test(css), "a hidden toast's buttons are hidden");
  t.w.document.getElementById("toastmsg").textContent = "x";
  t.$("#toast").classList.remove("hidden"); t.$("#toast").click(); // (a tap on the toast closes it)
  assert.ok(t.$("#toast").classList.contains("hidden"));
  await sleep(1700);
  assert.strictEqual(t.toast(), "", "the old words are gone");
  // E13 #5: a double tap (trusted, 30 ms apart) on Delete Animal only arms it; a later tap deletes
  t.w.__trustTaps = true;
  await t.click('[data-act="tab"][data-t="animals"]'); await t.click(t.$$('[data-act="animal"]').find((b) => /Noodle/.test(b.textContent)));
  const det = t.$$("button").find((b) => /^Details$/.test(b.textContent.trim())); if (det) await t.click(det);
  const dl = () => t.$('[data-act="delanimal"]');
  dl().click(); dl().click(); await sleep(60);
  assert.ok(t.R.model.animals.some((a) => a.name === "Noodle"), "a double tap doesn't delete");
  assert.ok(/Tap Again/.test(dl().textContent), "still armed");
  await sleep(550); dl().click(); await sleep(60);
  assert.ok(!t.R.model.animals.some((a) => a.name === "Noodle"), "a real second tap deletes");
  t.w.__trustTaps = false;
  // E14 #3: Sale with What "Mango" and For left at General is Mango's sale
  await t.click('[data-act="tab"][data-t="money"]');
  const sale = t.$$("button").find((b) => b.dataset.act === "sale" || /Log A Sale|^💵 Sale|Sale$/.test(b.textContent.trim()));
  if (sale && sale.dataset.act !== "sale") await t.click(sale); else t.R.openSheet ? t.R.openSheet("money", { sale: true }) : await t.click(sale);
  if (!t.$("#m_what")) t.R.openSheet("money", { sale: true });
  await sleep(30);
  t.fill("m_what", "mango"); t.fill("m_price", "60"); await t.click('[data-act="save"]'); await sleep(60);
  assert.ok(t.$("#toastgo") && /Archive Mango As Sold/.test(t.$("#toastgo").textContent), "Archive Mango As Sold is offered: " + t.toast());
  const se = t.R.db.lists.log.map((x) => JSON.parse(x.description)).find((d) => d.type === "sale");
  const mango = t.R.model.animals.find((a) => a.name === "Mango");
  assert.ok(se.animalId === mango.id || se.animal === "Mango", "the sale carries the animal: " + JSON.stringify(se));
  // E12 #1: reminders on, then blocked by the phone: Settings says so, once with a toast
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]');
  await t.click('[data-act="remon"][data-v="1"]'); await sleep(100);
  assert.ok(!t.$("#remblocked"));
  ln.perm = "denied"; await t.R.scheduleReminders(); await sleep(50);
  assert.ok(t.$("#remblocked") && /blocked/.test(t.$("#remblocked").textContent), "Settings says blocked");
  assert.ok(/Blocks Corkbark's Notifications/.test(t.toast()), t.toast());

  // ---- E9 #10: the test switch's saved Pro is only in test builds (cut from store builds) ----
  {
    const strip = require("../scripts/roomapp-store.js").strip;
    const src = fs.readFileSync(path.join(WWW, "rapp.js"), "utf8"), store = strip(src, "rapp.js");
    assert.ok(/testPro = \(\) => !storeBuild\(\) && !!\(db && db\.settings\.pro\)/.test(src));
    assert.ok(!/db\.settings\.pro\)/.test(store.slice(store.indexOf("let testPro"), store.indexOf("const Gate"))), "a store build has no test switch Pro");
    assert.ok(/let testPro = \(\) => false;/.test(store));
  }
  // ---- E9 #5: the Lifetime plan line with a subscription still running ----
  assert.ok(/You also have a subscription: cancel it with Manage Subscription so \$\{store\} doesn't charge you again\./.test(fs.readFileSync(path.join(WWW, "rapp.js"), "utf8")));
  // ---- E10 #3 #6: restore ----
  {
    const lists = { animals: [item("Pip", { id: "pip", name: "Pip" }), item("Pippa", { id: "pip", name: "Pippa" })], log: [], freezer: [], supplies: [], deleted: [] };
    const r = S.readBackup(JSON.stringify({ format: S.FORMAT, version: 1, lists, settings: {} }));
    assert.ok(r.ok); assert.deepStrictEqual(r.lists.animals.map((x) => x.summary), ["Pip"]); assert.strictEqual(r.counts.dupes, 1); assert.deepStrictEqual(r.counts.dupNames, ["Pippa"]);
    const nov = S.readBackup(JSON.stringify({ format: S.FORMAT, lists, settings: {} }));
    assert.ok(nov.ok, "no version: a first-version backup");
    assert.ok(/Newer Version/.test(S.readBackup(JSON.stringify({ format: S.FORMAT, version: 2, lists })).error));
    assert.ok(/Damaged/.test(S.readBackup(JSON.stringify({ format: S.FORMAT, version: "x", lists })).error));
    const dash = S.readBackup(JSON.stringify({ format: "reptile-room-backup", v: 1, made: "2026-12-30T00:00:00Z", lists: { "todo.reptiles": [{ summary: "Ash", status: "needs_action", description: JSON.stringify({ id: "ash", name: "Ash" }) }], "todo.reptile_log": [], "todo.reptile_freezer": [], "todo.reptile_supplies": [], "todo.reptile_briefing": [] } }));
    assert.ok(dash.ok, dash.error); assert.strictEqual(dash.counts.animals, 1, "the Reptiles dashboard card's backup restores");
    const IM = require("../apps/reptile/www/rimport.js");
    const ho = IM.readHandover(JSON.stringify({ format: "corkbark-handover", animal: { name: "Ash" }, log: [] }), { today: "2026-12-30" });
    assert.ok(ho && !/Newer Version/.test(ho.error || ""), "a hand-over file with no version isn't 'newer'");
  }
  // ---- E10 #4: a label whose link can't fit a code ----
  {
    const LB = require("../apps/reptile/www/rlabel.js");
    const long = "x".repeat(260);
    assert.strictEqual(LB.qr(LB.link(long)), null);
    const d = LB.doc([{ id: long, name: "Long", species: "Ball Python" }, { id: "pip", name: "Pip", species: "Ball Python" }], {});
    assert.ok(d.pages.length === 1 && d.pages[0].ops.some((o) => o.t === "text" && /Long/.test(o.s)), "the label is drawn without its code");
  }
  // ---- E10 #11: Govee names ----
  {
    const GV = require("../apps/reptile/www/rgovee.js");
    assert.strictEqual(GV.cleanName("   "), "");
    assert.strictEqual(Array.from(GV.cleanName("a".repeat(5000))).length, 40);
    assert.strictEqual(GV.cleanName("  Gecko\u200b  Tank\n"), "Gecko Tank");
    assert.strictEqual(GV.niceName("GVH5075_ABCD"), "H5075 ABCD");
  }
  console.log("test6701 ok: Corkbark Duet campaign 4 fixes (damaged data said, double taps, names, toast, reminders, sale, restore, labels, Govee names)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
