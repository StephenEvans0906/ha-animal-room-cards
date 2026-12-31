// Corkbark: Back from the Pro sheet opened by a feature's Upgrade (Govee Sensor here) steps back to that feature's sheet
// without a "Nothing Saved" toast: the Pro sheet has nothing to save (test6172, night sim Dec 31 2026). A form still says it.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
(async () => {
  const backs = [];
  const t = await boot({}, Date.parse("2026-12-24T12:00:00"), (w) => {
    w.Capacitor = { isNativePlatform: () => false, getPlatform: () => "android", Plugins: { App: { addListener: (n, f) => { if (n === "backButton") backs.push(f); }, getLaunchUrl: async () => null, exitApp() {} } } };
  });
  const { w, $, click, addAnimal } = t;
  const shown = () => (w.document.getElementById("toast").classList.contains("hidden") ? "" : t.toast());
  const back = async () => { backs.forEach((f) => f()); await sleep(30); };
  await addAnimal("Verde");
  const id = JSON.parse(w.__reptile.db.lists.animals.find((i) => i.summary === "Verde").description).id;
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); await click('[data-act="atab"][data-t="details"]');
  await click('[data-act="gvadd"]');
  await click('.sheet [data-act="gvpro"]');
  assert.strictEqual(w.__reptile.ui.sheet.kind, "pro");
  w.document.getElementById("toast").classList.add("hidden");
  await back();
  assert.strictEqual(w.__reptile.ui.sheet && w.__reptile.ui.sheet.kind, "gvadd", "Back goes to the Govee sheet");
  assert.strictEqual(shown(), "", "no Nothing Saved after the Pro sheet");
  console.log("test6172: all passed"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
