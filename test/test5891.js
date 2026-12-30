// Siphon Pro ending turns Phone Reminders off (test5891; sim user s-betta, Dec 30 2026). Reminders are Siphon Pro: when
// the store says Pro has ended (expired, refunded, a cancelled subscription or trial running out) the plan sent to the
// native side is empty (every scheduled reminder cancelled), the setting is turned off so More says Off, and it's said once,
// plainly, in a toast and on the Phone Reminders screen. A subscription that won't renew never has reminders planned past
// its end, so they stop on time even when Siphon isn't opened again. The screen always has a way to turn reminders off.
const assert = require("assert");
const { boot, seed } = require("./app-boot.js");
const J = JSON.stringify;
const MSG = "Pro Has Ended: Phone Reminders are now off. Turn them back on with Pro.";
(async () => {
  const plans = [], DAY = 864e5;
  let purchases = null, ends = 0;
  const stubs = (w) => {
    ends = w.Date.now() + 3.5 * DAY;
    purchases = [{ productIdentifier: "siphon_pro_sub", planIdentifier: "monthly", purchaseState: "1", isAcknowledged: true, purchaseToken: "t1", expirationDate: new w.Date(ends).toISOString(), willCancel: true, isActive: true }];
    w.fetch = async (u) => { if (/build\.json/.test(String(u))) return { json: async () => ({ number: 5, store: "play", proForAll: false }) }; throw new Error("x"); };
    w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "23:59" }));
    w.Capacitor.Plugins.NativePurchases = {
      async isBillingSupported() { return { isBillingSupported: true }; },
      async getProducts() { return { products: [] }; },
      async getPurchases({ productType } = {}) { return { purchases: productType === "subs" || !productType ? purchases.slice() : [] }; },
      async acknowledgePurchase() { return {}; }, addListener() { return { remove() {} }; },
    };
    w.Capacitor.Plugins.LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } };
    w.Capacitor.Plugins.SiphonReminders = { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } };
  };
  const h = await boot({ before: stubs, pro: true, extra: ["app/www/billing.js"] });
  const w = h.w;
  w.dispatchEvent(new w.Event("online")); await h.tick(300); // (the store asked: the cancelled subscription, Pro until it ends)
  assert.ok(w.SiphonPro.active && w.SiphonPro.reason === "play", J(w.SiphonPro));
  await seed(h); await h.tick(150);
  const last = () => plans[plans.length - 1];
  assert.ok(last() && last().pro === true && last().days.length, "Pro: a plan");
  // ---- a subscription that won't renew: nothing planned from the day it ends ----
  assert.strictEqual(last().ends, ends, "the plan knows when Pro ends");
  assert.ok(last().days.every((d) => d.at < ends), `no reminder after Pro ends: ${J(last().days.map((d) => d.date))}`);
  assert.ok(last().days.some((d) => d.at < ends && d.at > w.Date.now()), "the days before it still remind");
  // ---- the store says Pro has ended ----
  purchases = [];
  w.dispatchEvent(new w.Event("online")); await h.tick(400);
  assert.strictEqual(w.SiphonPro.active, false, "Pro ended");
  assert.ok(last().pro === false && last().days.length === 0, `an empty plan: every reminder cancelled: ${J(last())}`);
  const pref = JSON.parse(w.localStorage.getItem("fishroom/pref.reminders"));
  assert.strictEqual(pref.on, false, `the setting is off: ${J(pref)}`);
  // said once: a toast (after the store's own toast when that one is showing) and the Phone Reminders screen
  await h.tick(5200);
  const seen = [h.$("toasttext").textContent];
  assert.ok(seen.some((t) => t.includes(MSG)), `the toast: ${J(seen)}`);
  assert.ok(h.$("remstatus").textContent.includes(MSG) && !h.$("remstatus").classList.contains("hidden"), `the Phone Reminders screen: ${h.$("remstatus").textContent}`);
  assert.ok(/Siphon Pro/.test(h.$("remtoggle").textContent), h.$("remtoggle").textContent);
  // More says Off (not "On · 11:59 PM")
  w.document.getElementById("nav_more") && w.document.getElementById("nav_more").click(); await h.tick(150);
  const moreTxt = h.sq(h.$("dataview").textContent);
  assert.ok(/Phone Reminders\s*Off/.test(moreTxt) && !/Phone Reminders\s*On/.test(moreTxt), moreTxt.slice(0, 600));
  // a later change: not said again, nothing planned
  const toastsBefore = h.$("toasttext").textContent;
  h.$("toasttext").textContent = "";
  await h.send("fish_log", { tank: "Black Rose", type: "feed" }); await h.tick(300);
  assert.ok(!h.$("toasttext").textContent.includes(MSG), "said once");
  assert.ok(last().pro === false && last().days.length === 0, "still nothing planned");
  void toastsBefore;
  // ---- the screen always has a way off: on without Pro (the moment before Siphon turns them off) shows Turn Off ----
  const app = require("fs").readFileSync(require("path").join(__dirname, "..", "app/www/app.js"), "utf8");
  assert.ok(app.includes('$("remoff").classList.toggle("hidden", !(p.on && (!pro || remBlocked)))'), "Turn Off shows whenever reminders are on, Pro or not");
  // ---- Pro back: turning them on again clears the note ----
  purchases = [{ ...JSON.parse(J({ productIdentifier: "siphon_pro_sub", planIdentifier: "monthly", purchaseState: "1", isAcknowledged: true, purchaseToken: "t2", isActive: true })), expirationDate: new w.Date(w.Date.now() + 30 * DAY).toISOString(), willCancel: false }];
  w.dispatchEvent(new w.Event("online")); await h.tick(400);
  assert.ok(w.SiphonPro.active, "Pro again");
  h.$("remtoggle").click(); await h.tick(400);
  const p2 = JSON.parse(w.localStorage.getItem("fishroom/pref.reminders"));
  assert.ok(p2.on === true && !p2.proOff, J(p2));
  assert.ok(last().pro === true && last().days.length && !last().ends, "planned again, a renewing subscription has no end");
  assert.ok(!h.$("remstatus").textContent.includes(MSG), h.$("remstatus").textContent);
  console.log("test5891 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
