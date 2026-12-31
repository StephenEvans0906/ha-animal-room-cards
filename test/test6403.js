// Money on the 1st of a month (test6403, Duet E2 #6), all three apps: with December's money logged and nothing yet in
// January, January's tiles say their plain lines ("Nothing Sold", "Nothing Bought") and never "↓ 100% vs Dec" in red,
// comparing one day with a whole month. Once something is logged the comparison comes back.
const assert = require("assert");
(async () => {
  // the kit's tiles (Corkbark and Leaflitter)
  {
    const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
    const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window;
    w.eval(fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8"));
    const txt = (entries) => { const d = w.document.createElement("div"); d.innerHTML = w.APPKIT.money.tiles(entries, "2027-01"); return d.textContent; };
    const dec = [{ date: "2026-12-15", in: true, amt: 40 }, { date: "2026-12-02", in: false, amt: 25 }];
    const t = txt(dec);
    assert.ok(!/vs Dec/.test(t) && /Nothing Sold/.test(t) && /Nothing Bought/.test(t) && /This Month/.test(t), t);
    const t2 = txt(dec.concat([{ date: "2027-01-01", in: true, amt: 10 }]));
    assert.ok(/↓ 75% vs Dec/.test(t2), t2);
    console.log("ok - the kit");
  }
  // Corkbark
  {
    const R = require("./reptile-app-rig.js");
    const a = await R.boot({}, Date.parse("2027-01-01T00:01:00"));
    await a.addAnimal("Bo", { a_feed: "7" });
    a.R.db.lists.log.push({ uid: "s1", summary: "sale", status: "needs_action", description: JSON.stringify({ id: "s1", type: "sale", what: "Clutch", price: 300, date: "2026-12-20" }) });
    a.R.refresh();
    await a.click('[data-act="tab"][data-t="money"]');
    const t = a.$(".k-money").textContent;
    assert.ok(!/vs Dec/.test(t) && /Nothing Sold/.test(t), "Corkbark: " + t);
    console.log("ok - Corkbark");
  }
  // Siphon
  {
    const S = require("./app-boot.js");
    const h = await S.boot({ now: "2027-01-01T00:01:00" }); await S.seed(h);
    for (const a of [{ type: "sale", what: "Frag", price: 40, date: "2026-12-15" }, { type: "expense", what: "Salt", price: 25, date: "2026-12-02" }]) { const r = await h.send("fish_log", { tank: "Black Rose", ...a }); assert.ok(r && r.ok !== false, JSON.stringify(r)); }
    await h.tick(80); await h.tap(h.$("nav_money"), 200);
    const t = h.sq(h.R(".kmoney").textContent);
    assert.ok(!/vs Dec/.test(t) && /Nothing Sold/.test(t) && /Nothing Bought/.test(t), "Siphon: " + t);
    console.log("ok - Siphon");
  }
  console.log("test6403 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
