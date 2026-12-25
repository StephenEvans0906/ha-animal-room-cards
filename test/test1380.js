// Corkbark first five minutes, fresh install (test1380): the first screen has one clear action (Add Your First Animal)
// plus Try With Sample Animals and Restore From A Backup, and no Pro, price or limit text; every tab's empty state has
// one helpful action (Today: Add Your First Animal and no Log button; Log: Add Your First Animal; Money: Log A Purchase);
// More's Pro row talks no limits before the first animal; the widget says Add Your First Animal.
const { boot } = require("./reptile-app-rig.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const tc = (t) => t.split(/\s+/).filter((w) => /^[a-z]/.test(w) && !/^(a|an|and|or|the|of|to|in|on|at|for|with|from|as|by)$/.test(w)).length === 0;
(async () => {
  const t = await boot();
  const main = () => t.$("main").textContent;
  const btns = () => t.$$("main button").map((b) => b.textContent.trim());
  check(/Welcome To Corkbark/.test(main()), "the first screen welcomes");
  const prim = t.$$("main .btn.acc");
  check(prim.length === 1 && /Add Your First Animal/.test(prim[0].textContent) && prim[0].dataset.act === "addanimal", `one primary action: Add Your First Animal (${prim.map((b) => b.textContent).join(" | ")})`);
  check(btns().some((b) => /Try With Sample Animals/.test(b)) && btns().some((b) => /Restore From A Backup/.test(b)), "Try With Sample Animals and Restore From A Backup are there");
  check(btns().every(tc), `buttons are Title Case (${btns().join(" | ")})`);
  check(!/Pro\b|Upgrade|\$\d|Free: Up To|Limit/i.test(main()), "no Pro, price or limit text on the first screen");
  check(!t.$(".fab") && !t.$(".samplebar") && !t.$(".hintcard"), "no Log button, sample banner or hint before anything exists");

  // every tab, empty
  await t.click('.nav [data-t="today"]');
  check(/Nothing To Do Yet/.test(main()) && t.$('main [data-act="addanimal"]') && /Add Your First Animal/.test(t.$('main [data-act="addanimal"]').textContent), "Today: empty state with Add Your First Animal");
  check(!t.$('.appbar [data-act="log"]'), "Today: no Log button that would only say add an animal first");
  await t.click('main [data-act="addanimal"]');
  check(t.$("#a_name"), "Today's button opens Add An Animal");
  await t.click('[data-act="close"]');
  await t.click('.nav [data-t="log"]');
  check(/Nothing Logged Yet/.test(main()) && t.$('main [data-act="addanimal"]') && !t.$('main .empty [data-act="log"]'), "Log: empty state offers Add Your First Animal, not Log Something");
  await t.click('.nav [data-t="money"]');
  check(/No Money Logged Yet/.test(main()) && t.$('main .empty [data-act="purchase"]'), "Money: empty state offers Log A Purchase");
  await t.click('main .empty [data-act="purchase"]');
  check(t.$("#sheethost") && /Purchase/.test(t.$("#sheethost").textContent), "Log A Purchase opens the purchase sheet");
  await t.click('[data-act="close"]');
  await t.click('.nav [data-t="more"]');
  const pro = t.$('[data-act="more:pro"]');
  check(pro && /Restore A Purchase Or See What Pro Adds/.test(pro.textContent) && !/Free: Up To/.test(main()), "More: the Pro row stays (restoring a purchase) but talks no limits yet");
  await t.click('[data-act="more:freezer"]');
  check(/No Feeder Sizes Yet/.test(main()) && t.$('main .empty [data-act="fzadd"]'), "Freezer: empty state with one action");
  await t.click('[data-act="back"]'); await t.click('[data-act="more:supplies"]');
  check(/No Supplies Yet/.test(main()) && t.$('main .empty [data-act="supadd"]'), "Supplies: empty state with one action");

  // widget
  const wd = JSON.parse(t.w.__widget || "{}");
  check(wd.empty === "Add Your First Animal" && wd.rows && wd.rows.length === 0, `widget empty state (${wd.empty})`);

  // after the first animal: the Pro row shows the plan
  await t.addAnimal("Mango");
  await t.click('.nav [data-t="more"]');
  check(/Free: Up To 5 Active Animals/.test(t.$('[data-act="more:pro"]').textContent), "with an animal of your own, More shows the free plan");
  if (failed) { console.log(`test1380: ${failed} failed`); process.exit(1); }
  console.log("test1380: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
