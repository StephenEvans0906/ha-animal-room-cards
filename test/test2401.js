// Corkbark flow review (batch 4): More is three short groups (Your Room, Guides & Printouts, App) with one-line
// subtitles, not one 12-row list. Every page is still there, and each opens from its group.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const T = await boot({});
  const { $$, click } = T;
  await T.addAnimal("Mango");
  await click('[data-act="tab"][data-t="more"]');
  const heads = $$("main .sect").map((h) => h.textContent);
  assert.deepStrictEqual(heads.slice(0, 3), ["Your Room", "Guides & Printouts", "App"]);
  const groups = $$("main .mlist:not(.studio)").map((g) => [...g.querySelectorAll('[data-act^="more:"]')].map((b) => b.dataset.act.slice(5)));
  assert.deepStrictEqual(groups[0], ["freezer", "supplies", "breeding", "archived"]);
  assert.deepStrictEqual(groups[1], ["guide", "outage", "sitter", "labels"]);
  assert.deepStrictEqual(groups[2].filter((k) => k !== "sync" && k !== "pro"), ["settings", "backup", "feedback", "shareapp"]);
  // (Pro: the kit's hero card at the top of More in all three apps, the owner's call; in a plain build it stays in App)
  const hero = $$('main .k-prohero[data-act="more:pro"]')[0];
  if (hero) assert.ok(hero.compareDocumentPosition($$("main .sect")[0]) & 4, "Pro's hero card sits above the groups");
  else assert.deepStrictEqual(groups[2].filter((k) => k !== "sync"), ["settings", "backup", "pro", "feedback", "shareapp"]);
  // subtitles stay short (one line on a 360px phone)
  for (const s of $$("main .mlist:not(.studio) .ms")) assert.ok(s.textContent.length <= 36, `too long: ${s.textContent}`);
  assert.ok(/Backups, spreadsheets, imports/.test(T.$('[data-act="more:backup"]').textContent), "Backup says it imports too");
  console.log("test2401 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
