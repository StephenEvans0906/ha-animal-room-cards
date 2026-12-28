// D5: Pro on and off in each kind of build: a test build (the switch), a Play build for the closed test (proForAll),
// a Play build with the limit on (no purchase; a cached purchase; a subscription that lapsed), and what a free user
// over the limit sees. The store plugin is absent here (no purchases can be made in jsdom).
// Run: REPO=<checkout> node d5-pro.js   (writes ../out/d5-pro.txt)
const { boot, sleep, recorder } = require("./lib.js");
const { check, note, finish } = recorder("d5-pro");
const PLAY = { number: "30", store: "play", proForAll: false }, BETA = { number: "30", store: "play", proForAll: true };
const add = async (T, n) => { for (let i = 1; i <= n; i++) await T.addAnimal(`A${i}`); };
(async () => {
  // closed test: Pro for every tester
  let T = await boot({ build: BETA });
  await add(T, 7);
  check("proForAll Play build: 7 animals added, no limit", T.active().length === 7, String(T.active().length));
  await T.more("pro"); note("Pro sheet (closed test): " + T.sheet().slice(0, 240));
  check("closed test: More says Unlocked", /Unlocked/.test(T.text()) || /Unlocked For Every Tester/.test(T.sheet()));
  check("closed test: no test switch, no 'Test Build' anywhere", !T.$('[data-act="protest"]') && !/Test Build/.test(T.text("body")));
  await T.click('[data-act="close"]').catch(() => {});
  // Play build, limit on, nothing bought
  T = await boot({ build: PLAY });
  await add(T, 5);
  await T.tab("animals"); await T.click('[data-act="addanimal"]');
  const ps = T.sheet(); note("Pro sheet at the limit (Play, nothing bought): " + ps.slice(0, 400));
  check("Play build at 5: ➕ Animal opens the Pro sheet", !T.$("#a_name") && /Corkbark Pro/.test(ps));
  check("…the sheet says why it opened (you have 5 / the limit is reached)", /you have 5|5 Of 5|have 5 active|at the limit|reached/i.test(ps), "it only describes Pro");
  check("…and offers Restore Purchase", /Restore Purchase/.test(ps));
  check("Play build: no test switch", !T.$('[data-act="protest"]'));
  await T.click('[data-act="close"]').catch(() => {});
  // the settings.pro switch from a test build's backup can't unlock a Play build
  T.R.db.settings.pro = true; T.R.refresh(); T.R.render();
  check("Play build: settings.pro (a test build's switch in a restored backup) does not unlock", !T.R.Gate.isPro());
  // a cached lifetime purchase (offline start): Pro
  T = await boot({ build: PLAY, store: { "reptileroom/pro.store": JSON.stringify({ owned: true, sub: null, pending: false, checked: Date.parse("2026-12-20") }) } });
  await sleep(50);
  check("Play build with a cached lifetime purchase: Pro while offline", T.R.Gate.isPro());
  await add(T, 6); check("…6 animals added", T.active().length === 6);
  await T.more("pro"); note("Pro sheet (owned): " + T.sheet().slice(0, 200)); await T.click('[data-act="close"]').catch(() => {});
  // the purchase goes (refund): the store says nothing is owned → Pro off, nothing hidden, adding stops
  if (T.R.billing && T.R.billing.check) {
    T.w.Capacitor = { Plugins: {} };
    note("billing API: " + Object.keys(T.R.billing).join(","));
  }
  T = await boot({ build: PLAY, store: { "reptileroom/pro.store": JSON.stringify({ owned: false, sub: null, pending: false, checked: Date.parse("2026-12-20") }) } });
  T.R.db.settings.pro = true; // as if a Pro-era backup was restored onto this phone
  for (let i = 1; i <= 7; i++) { T.R.Gate.limit = 99; await T.addAnimal(`B${i}`); } T.R.Gate.limit = 5; T.R.refresh(); T.R.render();
  await T.tab("animals");
  check("Pro lapsed with 7: all 7 still listed and openable", T.$$('[data-act="animal"]').length === 7);
  await T.openAnimal("b7"); await T.click('[data-act="quickfeed"][data-id="b7"]', 60);
  check("Pro lapsed: logging on the 7th animal still works", /Logged: B7 Fed/.test(T.toast()), T.toast());
  await T.tab("animals"); await T.click('[data-act="addanimal"]'); check("Pro lapsed: ➕ Animal → Pro sheet", !T.$("#a_name"));
  await T.click('[data-act="close"]').catch(() => {});
  await T.tab("more"); note("More → Pro line, free with 7 active: " + (T.$('[data-act="more:pro"]') || { textContent: "" }).textContent.replace(/\s+/g, " "));
  check("no thrown errors", !T.errors.length, T.errors.join(" | ").slice(0, 300));
  finish(); process.exit(0);
})().catch((e) => { console.error(e); finish(); process.exit(1); });
