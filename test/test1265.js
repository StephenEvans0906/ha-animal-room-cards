// QA night (test1265), Corkbark outside Arizona: ReptileLogic put a phone's local date together with Phoenix's time of
// day, so a day's entries swapped order at 07:00 UTC (7 am in London, 6 pm in Sydney): a recount or a weight logged
// later that day sorted before the morning's feed / weight, and the freezer and latest weight showed the older values.
// The phone app now gives its own zone (opts.tz); without it (Home Assistant's scripts, the dashboard card) the keys are
// exactly as before.
const assert = require("assert");
const L = require("../app/www/reptilelogic.js");
const LISTS = () => ({ "todo.reptiles": [{ uid: "u1", summary: "Noodle", status: "needs_action", description: JSON.stringify({ id: "noodle", name: "Noodle" }) }], "todo.reptile_freezer": [] });
const old = (d, ts) => Date.parse(d + "T00:00:00-07:00") + ((ts - 25200000) % 86400000);
// the default is unchanged
for (const iso of ["2026-12-10T06:00:00Z", "2026-12-10T08:00:00Z", "2026-06-10T23:59:00-07:00", "2027-03-14T09:30:00Z"]) {
  const ts = Date.parse(iso), d = L.today(ts);
  assert.strictEqual(L.sortKeyOf(d, ts), old(d, ts), "Phoenix keys unchanged " + iso);
  const plan = L.log(LISTS(), { type: "note", note: "x", animal: "Noodle" }, ts);
  assert.strictEqual(JSON.parse(plan.adds[0].description).sortKey, old(d, ts), "log() default " + iso);
}
// a day's entries keep their order in every zone
for (const [tz, am, pm] of [[0, "2026-12-10T06:00:00Z", "2026-12-10T08:00:00Z"], [660, "2026-12-10T08:00:00+11:00", "2026-12-10T20:00:00+11:00"], [840, "2026-12-10T08:00:00+14:00", "2026-12-10T22:00:00+14:00"], [-300, "2026-12-10T01:00:00-05:00", "2026-12-10T03:00:00-05:00"], [-420, "2026-12-10T06:00:00-07:00", "2026-12-10T20:00:00-07:00"]]) {
  const a = Date.parse(am), b = Date.parse(pm);
  const ka = JSON.parse(L.log(LISTS(), { type: "note", note: "am", animal: "Noodle", date: "2026-12-10" }, a, { tz }).adds[0].description).sortKey;
  const kb = JSON.parse(L.log(LISTS(), { type: "note", note: "pm", animal: "Noodle", date: "2026-12-10" }, b, { tz }).adds[0].description).sortKey;
  assert.ok(kb > ka, `tz ${tz}: the later entry sorts later`);
  assert.strictEqual(new Date(ka + tz * 60000).toISOString().slice(0, 10), "2026-12-10", `tz ${tz}: the key is on its own day`);
  assert.strictEqual(L.today(a, tz), "2026-12-10", `tz ${tz}: today is the phone's day`);
}
// the app passes its zone
const src = require("fs").readFileSync(require("path").join(__dirname, "../apps/reptile/www/rapp.js"), "utf8");
assert.ok(/L\.log\([^;]*zone\(/.test(src) && !/L\.log\(db\.forLogic\(\), \{ source: "app", \.\.\.x \}, stamp\(\)\)/.test(src), "rapp.js gives ReptileLogic the phone's zone");
console.log("test1265 ok");
