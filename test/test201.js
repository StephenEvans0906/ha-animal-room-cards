// Reptile R2: input rules (readNum / readDate), prey % clearable, Paid with the money rule, weight sanity check,
// Freezer date box, the dead Bought handler gone.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const R = require("./reptile-rig.js");
(async () => {
  let h = R.make(R.SEED()); await h.ready();
  const logs0 = () => h.logs().length;
  await h.click("[data-open='a1']");
  // Weigh: text, negative and 0 refused with ⚠️
  for (const [v, re] of [["abc", /Must Be A Number/], ["-5", /Can't Be Negative/], ["0", /More Than 0/], ["", /Enter The Weight/]]) {
    const n = logs0(); h.set("wq", v); await h.click("#wbtn");
    assert.strictEqual(logs0(), n, `weight ${v} refused`); assert.ok(/^⚠️/.test(h.last()) && re.test(h.last()), h.last());
  }
  // a big jump asks once; the same weight again saves it
  let n = logs0(); h.set("wq", "600"); await h.click("#wbtn");
  assert.strictEqual(logs0(), n, "a 50% jump asks first"); assert.ok(/50% More Than The Last Weight/.test(h.last()) && /Tap Weigh Again If Right/.test(h.last()), h.last());
  h.set("wq", "600"); await h.click("#wbtn");
  assert.strictEqual(logs0(), n, "a double tap (within half a second) doesn't confirm it");
  h.advance(800); h.set("wq", "600"); await h.click("#wbtn");
  assert.strictEqual(logs0(), n + 1, "tapped again: saved");
  // a normal change saves at once
  h.advance(3000); n = logs0(); h.set("wq", "620"); await h.click("#wbtn"); assert.strictEqual(logs0(), n + 1);
  // "1,250" reads as 1250 (and asks: it's a big jump)
  h.advance(3000); n = logs0(); h.set("wq", "1,250"); await h.click("#wbtn"); assert.ok(/1250 g/.test(h.last()), h.last());

  // Log form: future and blank dates refused; prey grams follow the rules
  h.set("ev", "note"); await h.tick();
  h.set("fnote", "Hi"); h.set("fdate", "2026-12-25"); n = logs0(); await h.click("#logbtn");
  assert.strictEqual(logs0(), n, "future date refused"); assert.ok(/In The Future/.test(h.last()), h.last());
  h.set("fdate", ""); await h.click("#logbtn"); assert.ok(/Pick A Date/.test(h.last()), h.last());
  h.set("fdate", "2026-02-30"); await h.click("#logbtn"); assert.ok(/Not A Real Date|Pick A Date/.test(h.last()), h.last());
  h.set("fdate", "2026-12-19"); await h.click("#logbtn");
  assert.strictEqual(logs0(), n + 1); assert.strictEqual(h.logs().pop().date, "2026-12-19", "backdated");
  h.set("ev", "feed"); await h.tick(); h.set("fg", "-3"); n = logs0(); await h.click("#logbtn");
  assert.strictEqual(logs0(), n); assert.ok(/Can't Be Negative/.test(h.last()));
  h.set("ev", "weight"); await h.tick(); h.set("fg", ""); await h.click("#logbtn"); assert.ok(/Enter The Weight/.test(h.last()), h.last());
  await h.click("#close"); if (h.q(".modal")) await h.click("#close");

  // Freezer: How Many and Price rules, a date box (backdating allowed, future refused)
  await h.click("#fzopen");
  assert.ok(h.$("fzdate"), "the Freezer form has a date");
  h.set("fzqty", "ten"); n = logs0(); await h.click("#fzbuy"); assert.strictEqual(logs0(), n); assert.ok(/Whole Number/.test(h.last()), h.last());
  h.set("fzqty", "10"); h.set("fzprice", "1,000.5"); h.set("fzdate", "2026-12-22"); await h.click("#fzbuy");
  assert.strictEqual(logs0(), n); assert.ok(/In The Future/.test(h.last()), h.last());
  h.set("fzdate", "2026-12-18"); await h.click("#fzbuy");
  const fb = h.logs().pop();
  assert.strictEqual(logs0(), n + 1); assert.strictEqual(fb.price, 1000.5, "commas in money read"); assert.strictEqual(fb.date, "2026-12-18");
  await h.click("#fzopen"); h.set("fzqty", "0"); h.set("fzdate", "2026-12-20"); n = logs0(); await h.click("#fzbuy");
  assert.strictEqual(logs0(), n, "Bought 0 refused");
  await h.click("#fzcount"); assert.strictEqual(logs0(), n + 1, "a Recount of 0 is fine"); assert.strictEqual(h.logs().pop().date, "2026-12-20");

  // Edit Animal: feed days, prey % clearable, Paid with the money rule, Acquired not in the future
  await h.click("[data-open='a1']"); await h.click("#editbtn");
  h.set("ed_feedDays", "0"); await h.click("#edsave"); assert.ok(/Feeds Every/.test(h.last()) && /^⚠️/.test(h.last()), h.last());
  h.set("ed_feedDays", "14"); h.set("ed_pmin", ""); h.set("ed_pmax", "12"); await h.click("#edsave"); assert.ok(/Both Min And Max/.test(h.last()), h.last());
  h.set("ed_pmin", "15"); await h.click("#edsave"); assert.ok(/Min Is More Than Max/.test(h.last()), h.last());
  h.set("ed_pmin", ""); h.set("ed_pmax", ""); h.set("ed_price", "abc"); await h.click("#edsave"); assert.ok(/Paid Must Be A Number/.test(h.last()), h.last());
  h.set("ed_price", "1,250"); h.set("ed_acquired", "2027-01-01"); await h.click("#edsave"); assert.ok(/In The Future|Too Far/.test(h.last()), h.last());
  h.set("ed_acquired", "2025-06-01"); await h.click("#edsave");
  const ch = h.scriptCalls("reptile_update").pop().data.changes;
  assert.strictEqual(JSON.stringify(ch), JSON.stringify({ acquired: "2025-06-01", price: 1250, preyPct: "" }), JSON.stringify(ch));
  assert.ok(!Array.isArray(h.animal("Snakey").preyPct), "prey target cleared");
  // a Paid left as it was is kept as saved (old text stays)
  h.data["todo.reptiles"][0].description = JSON.stringify({ ...JSON.parse(h.data["todo.reptiles"][0].description), price: "Trade" });
  h.card._data["todo.reptiles"] = h.data["todo.reptiles"].map((x) => ({ ...x })); h.card._render();
  await h.click("#editbtn"); h.set("ed_sex", "Male"); await h.click("#edsave");
  assert.strictEqual(JSON.stringify(h.scriptCalls("reptile_update").pop().data.changes), JSON.stringify({ sex: "Male" }));

  // Purchase of a new animal: "1,250" accepted, "abc" refused
  h = R.make(R.SEED()); await h.ready();
  await h.click("#buyopen"); h.set("bcat", "Animal"); await h.tick();
  h.set("bwhat", "Noodle"); h.set("bprice", "abc"); await h.click("#bsave");
  assert.ok(!h.animal("Noodle") && /Must Be A Number/.test(h.last()), h.last());
  h.set("bprice", "1,250"); await h.click("#bsave", 30);
  assert.ok(h.animal("Noodle")); assert.strictEqual(h.logs().find((l) => l.type === "expense").price, 1250);

  // the dead Bought handler is gone
  const src = fs.readFileSync(path.join(__dirname, "../cards/reptile-room-card.js"), "utf8");
  assert.ok(!/data-flbuy/.test(src), "no data-flbuy left");
  console.log("test201 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
