// test3607 (R11 finding 14): Money's ‹ (Previous Month) stops at the first month with money in it, in all three apps
// (the kit's switcher, APPKIT.money.nav, in Corkbark and Leaflitter; Siphon's own month step): with nothing logged it is off
// on this month; with an entry in October, ‹ steps back to October and is off there. › still stops at this month.
const assert = require("assert");
const walkBack = async (get, tap, label) => { let n = 0; for (; n < 30; n++) { const q = get(); if (!q || q.disabled) break; await tap(q); } return { n, at: label() }; };
(async () => {
  // the kit's switcher itself
  {
    const { JSDOM } = require("jsdom"), fs = require("fs"), path = require("path");
    const w = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window;
    w.eval(fs.readFileSync(path.join(__dirname, "../apps/shared/appkit.js"), "utf8"));
    const nav = (ym, first) => { const d = w.document.createElement("div"); d.innerHTML = w.APPKIT.money.nav(ym, "2026-12-28", first); return [...d.querySelectorAll("button")].map((b) => b.disabled); };
    assert.deepStrictEqual(nav("2026-12", []), [true, true], "nothing logged: ‹ off on this month (› too)");
    assert.deepStrictEqual(nav("2026-12", [{ date: "2026-10-04" }, { date: "2026-11-30" }]), [false, true], "December, money since October: ‹ on");
    assert.deepStrictEqual(nav("2026-10", [{ date: "2026-10-04" }, { date: "2026-11-30" }]), [true, false], "October, the first month: ‹ off, › on");
    assert.deepStrictEqual(nav("2026-10", "2026-10"), [true, false], "first given as a month");
    assert.deepStrictEqual(nav("2026-10"), [false, false], "no first given: as before");
    console.log("ok - APPKIT.money.nav");
  }
  // Corkbark: the sample animals' money starts in an earlier month
  {
    const R = require("./reptile-app-rig.js");
    const a = await R.boot();
    await a.click('[data-act="tab"][data-t="money"]');
    assert.ok(a.$(".k-month [data-kmonth]").disabled, "Corkbark, nothing logged: ‹ off");
    await a.R.addSamples(); await a.sleep(200);
    await a.click('[data-act="tab"][data-t="today"]'); await a.click('[data-act="tab"][data-t="money"]');
    const r = await walkBack(() => a.$(".k-month [data-kmonth]"), (q) => a.click(q), () => a.$(".k-month-l").textContent);
    assert.ok(r.n > 0 && r.n < 24, `Corkbark: ‹ stops (${r.n} steps, at ${r.at})`);
    assert.ok(!/Nothing Sold/.test(a.$(".k-money").textContent) || !/Nothing Bought/.test(a.$(".k-money").textContent), `Corkbark: the month it stops at has money (${r.at})`);
    console.log("ok - Corkbark");
  }
  // Leaflitter
  {
    const B = require("./iso-boot.js");
    const b = await B.boot(); await b.w.IsoApp.samples(); await B.tick(300);
    await b.tab("money");
    const r0 = await walkBack(() => b.$(".iso-money .k-month [data-kmonth]"), (q) => b.click(q, 80), () => b.$(".k-month-l").textContent);
    assert.strictEqual(r0.at, "December 2026", "Leaflitter, money only this month: ‹ off on December");
    const res = await b.w.IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "isopod_log", service_data: { species: "Rubber Ducky", event: "Sold", price: "20", count: "5", date: "2026-10-05" }, return_response: true });
    assert.ok(res.response && res.response.ok, JSON.stringify(res)); await B.tick(200);
    await b.tab("today"); await b.tab("money");
    const r = await walkBack(() => b.$(".iso-money .k-month [data-kmonth]"), (q) => b.click(q, 80), () => b.$(".k-month-l").textContent);
    assert.strictEqual(r.at, "October 2026", `Leaflitter: ‹ stops at October (${r.n} steps)`);
    console.log("ok - Leaflitter");
  }
  // Siphon
  {
    const S = require("./app-boot.js");
    const h = await S.boot(); await S.seed(h);
    const res = await h.send("fish_log", { tank: "Black Rose", type: "expense", what: "Heater", price: 30, date: "2026-10-03" }); assert.ok(res && res.ok !== false, JSON.stringify(res));
    await h.tick(80); await h.tap(h.$("nav_money"), 200);
    const r = await walkBack(() => h.R("#mprev"), (q) => h.tap(q, 80), () => h.sq(h.R("#mperbtn").textContent));
    assert.ok(/October 2026/.test(r.at) && r.n === 2, `Siphon: ‹ stops at October (${r.n} steps, at ${r.at})`);
    console.log("ok - Siphon");
  }
  console.log("test3607 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
