// Onboarding (test303): Remove Sample Tank is one tap and leaves zero traces (tanks, log, deletion records, Money, the
// widget's widget.json, the automatic backup), keeps everything real, and one Undo puts the sample back as it was.
const assert = require("assert");
const { boot, tick } = require("./onb-boot");
(async () => {
  // a real tank first, with an entry, a supply and a deletion record of its own
  const e = await boot({});
  assert.ok((await e.send("fish_tank_update", { add: true, tank: "Living Room", changes: { group: "Fish", wcDays: 7 } })).ok);
  assert.ok((await e.send("fish_log", { tank: "Living Room", type: "sale", what: "Guppy", count: 2, price: 6, cat: "Fish" })).ok);
  const gone = await e.send("fish_log", { tank: "Living Room", type: "note", note: "temp" }); assert.ok(gone.ok);
  const goneIt = e.recs("log").find((l) => l.d.id === gone.id);
  assert.ok((await e.send("fish_log_remove", { id: goneIt.d.id })).ok, "a real delete leaves a real marker");
  await tick(80);
  const before = { tanks: e.files["fishroom/tanks.json"], log: e.files["fishroom/log.json"], deleted: e.files["fishroom/deleted.json"], supplies: e.files["fishroom/supplies.json"] };
  await e.w.SiphonWidgetWrite(); const widget0 = JSON.parse(e.files["widget/widget.json"]);
  const money0 = JSON.stringify(e.card()._model().money.moneySales.map((x) => x.price));
  // add the sample (from the main page this time: the event, as Phone Data could) and use it
  e.w.document.dispatchEvent(new e.w.CustomEvent("siphon-sample-tank")); await tick(900);
  assert.ok(/Added/.test(e.toast()), e.toast());
  const st = e.recs("tanks").find((t) => t.d.sampleKit);
  assert.ok(st, "sample there beside the real tank");
  assert.ok((await e.send("fish_log", { tank: st.d.id, type: "wc", pct: 30 })).ok, "the person logs on the sample");
  assert.ok((await e.send("fish_log", { tank: st.d.id, type: "sale", what: "Neon Tetra", count: 1, price: 3, cat: "Fish" })).ok);
  const del = e.recs("log").find((l) => l.d.tankId === st.d.id && l.d.type === "feed");
  assert.ok((await e.send("fish_log_remove", { id: del.d.id })).ok, "a sample entry deleted: a marker is made");
  await tick(80);
  assert.ok(e.recs("deleted").some((x) => x.d.id === del.d.id));
  assert.strictEqual(JSON.stringify(e.card()._model().money.moneySales.map((x) => x.price)), money0, "the sample's sale is not in Money");
  await e.w.SiphonWidgetWrite();
  assert.ok(!e.files["widget/widget.json"].includes("Sample"), "nor on the widget");
  // entries of their own on it: Remove asks first, naming them (test503), then removes
  e.R("removesample").click(); await tick(100);
  assert.ok(e.R("keepsample") && /the 2 entries you logged on it\?/.test(e.R("keepsample").parentNode.parentNode.textContent), "asks first");
  e.R("removesample").click(); await tick(300);
  assert.ok(/✅ Sample Tank Removed \(With 2 Entries You Logged On It\)/.test(e.toast()), e.toast());
  assert.ok(!e.$("toastact").classList.contains("hidden") && e.$("toastact").textContent === "Undo", "with Undo");
  for (const k of ["tanks", "log", "deleted", "supplies"]) assert.strictEqual(e.files[`fishroom/${k}.json`], before[k], `${k} exactly as before`);
  assert.ok(!e.R("removesample"), "banner gone");
  await e.w.SiphonWidgetWrite();
  const widget1 = JSON.parse(e.files["widget/widget.json"]);
  assert.deepStrictEqual({ ...widget1, made: 0 }, { ...widget0, made: 0 }, "widget.json as before");
  assert.strictEqual(e.card()._activeTankCount(), 1);
  // Undo: all back, once
  e.$("toastact").click(); await tick(300);
  assert.ok(/Sample Tank Back/.test(e.toast()), e.toast());
  const back = e.recs("tanks").find((t) => t.d.sampleKit);
  assert.ok(back && back.d.id === st.d.id && back.summary === st.summary, "the same tank");
  assert.strictEqual(e.recs("log").filter((l) => l.d.tankId === st.d.id).length, 41, "its 40 made-up entries less the deleted one, plus the two logged");
  assert.ok(e.recs("deleted").some((x) => x.d.id === del.d.id), "its marker back too");
  assert.ok(e.R("removesample"), "banner back");
  // remove again: as before again; the automatic backup never holds it
  e.R("removesample").click(); await tick(100); e.R("removesample").click(); await tick(300); // (asks first: its own entries are back too)
  for (const k of ["tanks", "log", "deleted"]) assert.strictEqual(e.files[`fishroom/${k}.json`], before[k], `${k} as before again`);
  // the automatic backup made while the sample is there leaves it out
  {
    const e2 = await boot({});
    e2.R("sampletank").click(); await tick(900);
    assert.ok((await e2.send("fish_tank_update", { add: true, tank: "Mine", changes: { group: "Fish", wcDays: 7 } })).ok); await tick(60);
    e2.w.localStorage.removeItem("fishroom/pref.autoBackupTry");
    delete e2.files["fishroom/auto-backup.json"];
    assert.strictEqual(await e2.w.SiphonAutoBackup(), true, "written");
    const doc = JSON.parse(e2.files["fishroom/auto-backup.json"]);
    {
      assert.ok(doc.lists.tanks.every((t) => !/Sample/.test(t.summary)), "no sample tank in the automatic backup");
      assert.ok(doc.lists.log.every((l) => !JSON.parse(l.description).sample), "no sample entries");
      assert.ok(doc.lists.tanks.some((t) => t.summary === "Mine"));
    }
    // Cloud Backup takes the same lists as the automatic backup (the app passes keep: kitOut; drivebackup.js listsOf uses it)
    const src = require("./onb-boot").read;
    assert.ok(/keep: \(name\) => kitOut\(name\)/.test(src("app/www/app.js")) && /tanks: k\("tanks", l\.tanks\), log: k\("log", l\.log\)/.test(src("app/www/drivebackup.js")), "Cloud Backup leaves the sample out");
    // removing with nothing there says so
    e2.R("removesample").click(); await tick(300);
    e2.w.document.dispatchEvent(new e2.w.CustomEvent("siphon-sample-remove")); await tick(200);
    assert.ok(/Already Gone/.test(e2.toast()), e2.toast());
    // a phone with only the sample has no data to sync: the sync refuses while it is there (checked by the message)
    assert.ok(/Remove The Sample Tank First/.test(require("./onb-boot").read("app/www/app.js")));
  }
  // review fixes: no Move between the sample and a real tank; Purchase never picks the sample; its orders and its entries
  // are not in On Order or the log CSV; an entry moved off it by Edit Entry still goes with it; renamed, it is the person's own
  {
    const e3 = await boot({});
    e3.R("sampletank").click(); await tick(900);
    const c3 = e3.card(), kit = e3.recs("tanks")[0];
    assert.strictEqual(c3._soleFor(), "", "Purchase / Sale don't preselect the sample");
    assert.ok((await e3.send("fish_tank_update", { add: true, tank: "Real", changes: { group: "Fish", wcDays: 7 } })).ok); await tick(60);
    assert.ok(c3._soleFor() !== "" && c3._soleFor() !== kit.d.id, "the real one is");
    const mk = c3._model(), sm = mk.tanks.find((t) => t.sampleKit), real = mk.tanks.find((t) => t.name === "Real");
    assert.ok(!/<option value="real"/.test(c3._moveHtml(sm, mk.tanks)) && !c3._moveHtml(real, mk.tanks).includes(`value="${kit.d.id}"`), "no Move across");
    assert.ok((await e3.send("fish_log", { tank: kit.d.id, type: "expense", what: "Cherry Shrimp", count: 10, price: 20, cat: "Livestock", extra: { order: "open" } })).ok); await tick(60);
    assert.strictEqual(c3._model().openOrders.length, 0, "a sample order isn't On Order");
    const csv = c3._exportData("log").text;
    assert.ok(!/Harlequin/.test(csv), "log CSV leaves the sample out");
    // its entries carry the kit's mark, so one edited onto another tank still goes with Remove (kitParts) and stays out of Money
    assert.ok(e3.recs("log").filter((l) => l.d.tankId === kit.d.id && l.d.sample).every((l) => l.d.sampleKit === "planted20"));
    // renamed: the person's own (counts, no badge, the older Clear Samples banner keeps it)
    assert.ok((await e3.send("fish_tank_update", { tank: kit.d.id, changes: { name: "My 20" } })).ok); await tick(80);
    assert.strictEqual(c3._activeTankCount(), 2, "renamed: it counts");
    assert.ok(!e3.R("removesample") && e3.R("clearsamples"), "the Clear Samples banner instead");
    assert.ok(!e3.root().querySelector(".onbbadge"), "no Sample badge");
    e3.R("clearsamples").click(); await tick(650); e3.R("clearsamples").click(); await tick(400);
    assert.ok(/Kept My 20/.test(e3.toast()), e3.toast());
    assert.ok(e3.recs("tanks").some((t) => t.summary === "My 20" && t.d.sample !== true), "kept as a real tank");
    assert.ok(e3.recs("log").every((l) => l.d.sample !== true), "made-up entries gone");
  }
  console.log("test303 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test303", err); process.exit(1); });
