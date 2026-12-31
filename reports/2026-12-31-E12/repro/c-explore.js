const { cork } = require("./c-lib");
(async () => {
  const t = await cork("2027-01-04T06:00:00");
  t.R.db.settings.pro = true;
  await t.addAnimal("Ash", { a_feed: "7", a_lastfed: "2026-12-30" });
  await t.addAnimal("Bo", { a_feed: "10", a_lastfed: "2026-12-27" });
  await t.addAnimal("Cy", { a_feed: "5", a_lastfed: "2027-01-01" });
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:settings"]'); await t.click('[data-act="remon"][data-v="1"]'); await t.sleep(100);
  console.log(t.toast(), JSON.stringify(t.R.db.settings.remind));
  console.log(t.pend().join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
