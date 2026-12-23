// Redesign B (test510): the Home Assistant dashboard's Fish Room card is unchanged by the app redesign. Every dashboard
// screen test/dash-render.js draws (main page, three tank popups, five Log Something kinds, Edit Tank, Money, Purchase,
// Sale, Add Tank, Search, Export, Calculators) must match the fingerprint made from the code before the redesign
// (test/fixtures/dash-snapshot.json, written by scripts/dash-snapshot.js). And none of the app layout's pieces (app bar,
// bottom tabs, icons, Today) show on the dashboard, while layout: "app" does draw them.
const assert = require("assert");
const path = require("path");
const D = require("./dash-render.js");
const snap = require("./fixtures/dash-snapshot.json");
(async () => {
  const out = await D.render(path.join(__dirname, "../cards"));
  const now = D.hash(out), bad = Object.keys(snap.screens).filter((k) => now[k] !== snap.screens[k]);
  assert.deepStrictEqual(Object.keys(now).sort(), Object.keys(snap.screens).sort(), "the same dashboard screens");
  assert.deepStrictEqual(bad, [], `dashboard screens changed since ${snap.ref} ${snap.sha.slice(0, 7)}: ${bad.join(", ")}`);
  for (const [k, h] of Object.entries(out)) assert.ok(!/class="(appbar|apptabs|ic |today)/.test(h) && !/data-apptab/.test(h), `no app layout on the dashboard (${k})`);
  const app = await D.render(path.join(__dirname, "../cards"), { layout: "app" });
  assert.ok(/class="appbar/.test(app.main), "layout: app draws the app bar");
  console.log(`test510 ok: ${Object.keys(now).length} dashboard screens unchanged`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
