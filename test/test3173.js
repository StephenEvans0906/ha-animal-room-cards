// Importer (D9 finding 30, Siphon half): a Tank Size column fills the tank's size (it was guessed as Keep As Note and
// copied into every reading's note), on a new tank and on one with no size yet; a size already set is never replaced.
// Gallons in the Water Change % column ("5 gal") become that share of the tank, also when the tank's size is only text
// ("75g"), instead of a water change with no amount.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig.js");
(async () => {
  const CSV = "Date,Tank,Tank Size,Temp,Water Change %\r\n" +
    "12/1/2026,Big One,75g,78,30%\r\n" +
    "12/2/2026,Big One,75g,78,5 gal\r\n" +
    "12/2/2026,New Tank,40g Breeder,77,10 gal\r\n" +
    "12/3/2026,Bare,29 gallon,76,\r\n" +
    "12/3/2026,Has Size,10 gal,76,\r\n";
  const h = await bootApp({ "fishroom/tanks.json": JSON.stringify([
    rec("Big One", { id: "big-one", name: "Big One", group: "Fish", size: "75g" }),
    rec("Bare", { id: "bare", name: "Bare", group: "Fish" }),
    rec("Has Size", { id: "has-size", name: "Has Size", group: "Fish", size: "20 long", volume: 20 }),
  ]) });
  await h.open("sizes.csv", CSV);
  assert.strictEqual(h.colSel("Tank Size").value, "size", "guessed as Tank Size");
  await h.check();
  assert.ok(h.$("si_go"), h.$("si_warn") && h.$("si_warn").textContent);
  await h.go();
  const T = (n) => h.tanks().find((t) => t.name === n || t._summary === n);
  assert.strictEqual(T("Big One").size, "75g", "kept as it was");
  assert.strictEqual(T("New Tank").size, "40g Breeder", "a new tank gets the file's size, as typed");
  assert.strictEqual(T("Bare").size, "29 gallon", "a tank with no size gets one");
  assert.strictEqual(T("Has Size").size, "20 long", "a size already set is never replaced");
  const L = h.log();
  assert.ok(!L.some((d) => /Tank Size/.test(d.note || "")), "no Tank Size notes");
  const wc = (tid, date) => L.find((d) => d.type === "wc" && d.tankId === tid && d.date === date);
  assert.strictEqual(wc("big-one", "2026-12-01").pct, 30);
  assert.strictEqual(wc("big-one", "2026-12-02").pct, 7, "5 gal of a 75g");
  const nt = T("New Tank").id;
  assert.strictEqual(wc(nt, "2026-12-02").pct, 25, "10 gal of a 40g Breeder");
  console.log("test3173 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
