// R6 finding 31 (importer): the check lists what the save would refuse or can't be, instead of stopping the whole file
// at the save or keeping it without a word: a Top Off / Water Change over 100,000 gal or below 0, inches over 100, a
// Top Off or Water Change more than the tank holds (or a Top Off taller than it), a purchase Qty that isn't a whole
// number 1-100,000, a Tank Size that isn't a size ("abc", "🐟", "-5 gal"). The rest of the file imports.
const assert = require("assert");
const { bootApp, rec } = require("./import-rig.js");
(async () => {
  const CSV = "Date,Tank,Water Change (Gallons),Top Off (Gallons),Top Off (Inches)\r\n" +
    "12/1/2026,Reef 20,99999999,,\r\n12/2/2026,Reef 20,,99999999,\r\n12/3/2026,Reef 20,30,,\r\n12/4/2026,Reef 20,,40,\r\n" +
    "12/5/2026,Reef 20,-5,,\r\n12/6/2026,Reef 20,,,40\r\n12/7/2026,Reef 20,,,999\r\n12/8/2026,Reef 20,5,2,\r\n";
  const T = () => JSON.stringify([rec("Reef 20", { id: "reef-20", name: "Reef 20", group: "Fish", size: "20 gal", volume: 20, dimL: 24, dimW: 12, dimH: 16, dimUnit: "in" })]);
  let h = await bootApp({ "fishroom/tanks.json": T() });
  await h.open("water.csv", CSV); await h.check();
  const P = h.$("si_problems") ? h.$("si_problems").textContent : "";
  for (const x of ['Water Change (Gallons) "99999999" Is More Than 100,000 Gal', 'Top Off (Gallons) "99999999" Is More Than 100,000 Gal', 'Water Change "30 gal" Is More Than Reef 20 Holds (20 Gal)',
    'Top Off "40 gal" Is More Than Reef 20 Holds (20 Gal)', 'Water Change (Gallons) "-5" Can\'t Be Negative', 'Top Off "40 in" Is More Than Reef 20 Is Tall (16 In)', 'Top Off (Inches) "999" Is More Than 100 In']) assert.ok(P.includes(x), `${x}\n${P}`);
  assert.ok(h.$("si_go"), "the rest can still be imported");
  await h.go();
  const L = h.log();
  assert.ok(!L.some((d) => d.type === "topoff" && (+d.gal > 20 || +d.in > 16)), JSON.stringify(L));
  assert.ok(L.some((d) => d.type === "wc" && d.pct === 25) && L.some((d) => d.type === "topoff" && d.gal === 2), "the good row is in");
  h.w.close();
  const CSV2 = "Date,Tank,Item,Price,Qty,Category\r\n12/1/2026,Reef 20,Gobies,12,99999999,Fish\r\n12/2/2026,Reef 20,Snails,10,abc,Inverts\r\n12/3/2026,Reef 20,Coral,10,-3,Other\r\n12/4/2026,Reef 20,Clownfish,25,2,Fish\r\n";
  h = await bootApp({ "fishroom/tanks.json": T() });
  await h.open("buys.csv", CSV2); await h.check();
  const P2 = h.$("si_problems") ? h.$("si_problems").textContent : "";
  for (const q of ["99999999", "abc", "-3"]) assert.ok(P2.includes(`Qty "${q}" Isn't A Whole Number From 1 To 100,000`), `${q}\n${P2}`);
  await h.go();
  const B = h.log().filter((d) => d.type === "expense");
  assert.strictEqual(B.length, 4, "every purchase is kept (without a count it can't have)");
  assert.deepStrictEqual(B.map((d) => d.count ?? null).sort(), [2, null, null, null].sort());
  h.w.close();
  const CSV3 = "Date,Tank,Tank Size,Water Change %\r\n12/1/2026,Brand New,abc,30\r\n12/1/2026,Second New,🐟🐟,30\r\n12/1/2026,Third New,-5 gal,30\r\n12/1/2026,Fourth New,40g Breeder,30\r\n";
  h = await bootApp({ "fishroom/tanks.json": "[]" });
  await h.open("sizes.csv", CSV3); await h.check();
  const P3 = h.$("si_problems") ? h.$("si_problems").textContent : "";
  for (const z of ["abc", "🐟🐟", "-5 gal"]) assert.ok(P3.includes(`Tank Size "${z}" Isn't A Size`), `${z}\n${P3}`);
  await h.go();
  const tk = h.tanks();
  assert.ok(!tk.some((t) => ["abc", "🐟🐟", "-5 gal"].includes(t.size)), JSON.stringify(tk.map((t) => t.size)));
  assert.ok(tk.some((t) => t.size === "40g Breeder"));
  h.w.close();
  console.log("test3255 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
