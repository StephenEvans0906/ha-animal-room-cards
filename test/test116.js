// Google Play Billing for Siphon Pro (app/www/billing.js + the Pro sheet in app.js), with a mocked billing plugin:
// price shown, buy → Pro on and acknowledged, cancel, pending → unlocks later, restore, offline cache, refund,
// test builds and "Pro for everyone" never touch billing, every upsell opens the Pro sheet.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const Billing = require("../app/www/billing.js");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

const PLAY = { number: 7, commit: "abcdef1", date: "2026-12-22", store: "play", proForAll: false };
const OWNED = (ack = false) => ({ productIdentifier: "siphon_pro", purchaseState: "1", purchaseToken: "tok-1", isAcknowledged: ack, transactionId: "tok-1" });
const PENDING = { productIdentifier: "siphon_pro", purchaseState: "0", purchaseToken: "tok-1", isAcknowledged: false, transactionId: "tok-1" };

// a stand-in for @capgo/native-purchases: records every call
function mockPlugin(o = {}) {
  const m = {
    calls: [], purchases: o.purchases || [], listeners: {},
    async getProducts(a) { m.calls.push(["getProducts", a]); if (o.productsFail) throw new Error("offline"); return { products: [{ identifier: "siphon_pro", title: "Siphon Pro", priceString: o.price || "$4.99", price: 4.99 }] }; },
    async getPurchases(a) { m.calls.push(["getPurchases", a]); if (m.offline) throw new Error("Service unavailable"); return { purchases: m.purchases.slice() }; },
    async purchaseProduct(a) { m.calls.push(["purchaseProduct", a]); if (m.buy instanceof Error) throw m.buy; return m.buy; },
    async acknowledgePurchase(a) { m.calls.push(["acknowledgePurchase", a]); m.purchases = m.purchases.map((p) => (p.purchaseToken === a.purchaseToken ? { ...p, isAcknowledged: true } : p)); },
    async addListener(ev, fn) { m.calls.push(["addListener", ev]); m.listeners[ev] = fn; return { remove() {} }; },
  };
  m.offline = !!o.offline;
  return m;
}
const err = (code, message) => Object.assign(new Error(message || code), { code });

async function boot(build, plugin, { cache, extra = {} } = {}) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  if (cache) w.localStorage.setItem(Billing.CACHE, J(cache));
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const appL = {};
  const LN = { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async getPending() { return { notifications: [] }; }, async cancel() {}, async schedule() {} };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} },
    App: { addListener(ev, fn) { appL[ev] = fn; return Promise.resolve({ remove() {} }); } },
    LocalNotifications: LN,
    ...(plugin ? { NativePurchases: plugin } : {}), ...extra,
  } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/billing.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const $ = (id) => w.document.getElementById(id);
  return { w, $, appL, files, card: () => w.document.querySelector("fish-room-card"), sheetOpen: () => !$("prosheet").classList.contains("hidden"), toastText: () => $("toasttext").textContent };
}
const calledBilling = (m) => m.calls.filter((c) => c[0] !== "addListener");

(async () => {
  // the sheet lists what Pro includes and shows Google Play's price; buy → Pro on, acknowledged, thank-you toast
  {
    const m = mockPlugin({ price: "4,99 €" });
    const h = await boot(PLAY, m);
    assert.strictEqual(h.w.SiphonPro.active, false, "not owned yet");
    assert.strictEqual(h.w.SiphonPro.reason, "play");
    assert.ok(m.calls.some((c) => c[0] === "getPurchases" && c[1].productType === "inapp"), "owned purchases asked on start");
    assert.ok(!h.$("proget").classList.contains("hidden"), "Unlock Siphon Pro on the Phone Data page");
    h.card()._getPro("years"); await tick(80);
    assert.ok(h.sheetOpen(), "upsell opens the Pro sheet");
    const feats = h.$("profeats").textContent;
    for (const f of [/Unlimited tanks/, /Past years in Money/, /Phone reminders/]) assert.ok(f.test(feats), feats);
    assert.strictEqual(h.$("proprice").textContent, "Price: 4,99 €", "localized price from Play");
    assert.strictEqual(h.$("probuy").textContent, "Buy Siphon Pro For 4,99 €");
    assert.ok(!h.$("prorestore").classList.contains("hidden"), "Restore Purchase offered");
    assert.ok(h.$("cardview").hasAttribute("inert"), "the app behind the sheet can't be reached");
    m.buy = OWNED(false); m.purchases = [OWNED(false)];
    h.$("probuy").click(); await tick(120);
    const buy = m.calls.find((c) => c[0] === "purchaseProduct");
    assert.strictEqual(J(buy[1]), J({ productIdentifier: "siphon_pro", productType: "inapp", autoAcknowledgePurchases: false }));
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase" && c[1].purchaseToken === "tok-1"), "acknowledged");
    assert.strictEqual(h.w.SiphonPro.active, true, "Pro on at once");
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Unlocked — Thank You!");
    assert.ok(!h.sheetOpen() && !h.$("cardview").hasAttribute("inert"), "sheet closed");
    assert.ok(h.$("proget").classList.contains("hidden"), "no Unlock button once owned");
    assert.ok(/unlocked/i.test(h.$("prostatus").textContent), h.$("prostatus").textContent);
    assert.strictEqual(JSON.parse(h.w.localStorage.getItem(Billing.CACHE)).owned, true, "cached for offline use");
  }
  // cancel: nothing changes, a clear toast
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(60);
    assert.ok(h.sheetOpen());
    m.buy = err("USER_CANCELED", "User cancelled the purchase");
    h.$("probuy").click(); await tick(100);
    assert.strictEqual(h.w.SiphonPro.active, false);
    assert.strictEqual(h.toastText(), "Purchase Cancelled: Nothing Was Charged");
    assert.ok(h.sheetOpen(), "sheet stays so they can try again");
    // any other failure says why
    m.buy = err("SERVICE_UNAVAILABLE", "Play Store not reachable");
    await tick(600);
    h.$("probuy").click(); await tick(100);
    assert.ok(/^⚠️ Couldn't Buy Siphon Pro: Play Store not reachable/.test(h.toastText()), h.toastText());
    // ✕ closes
    h.$("proclose").click();
    assert.ok(!h.sheetOpen());
  }
  // pending (e.g. cash payment): "Purchase Pending", then unlocks when Play says it went through (on resume)
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(60);
    m.buy = err("PURCHASE_PENDING", "Purchase is pending"); m.purchases = [PENDING];
    h.$("probuy").click(); await tick(100);
    assert.strictEqual(h.w.SiphonPro.active, false, "not Pro while pending");
    assert.ok(/Purchase Pending/.test(h.toastText()), h.toastText());
    assert.strictEqual(h.$("proprice").textContent, "⏳ Purchase Pending");
    assert.ok(h.$("probuy").disabled, "can't buy twice while pending");
    h.$("proclose").click();
    m.purchases = [OWNED(false)];
    h.appL.resume(); await tick(120);
    assert.strictEqual(h.w.SiphonPro.active, true, "unlocked once Play confirms");
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase"), "acknowledged after pending");
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Unlocked — Thank You!");
  }
  // pending completing while the app is open (transactionUpdated) unlocks too
  {
    const m = mockPlugin({ purchases: [PENDING] });
    const h = await boot(PLAY, m);
    assert.ok(/pending/i.test(h.$("prostatus").textContent), h.$("prostatus").textContent);
    m.purchases = [OWNED(true)];
    m.listeners.transactionUpdated(OWNED(true)); await tick(80);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.ok(!m.calls.some((c) => c[0] === "acknowledgePurchase"), "already acknowledged by Play: not again");
  }
  // restore: owned on this Google account → Pro; none → says so; offline → says so
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(60);
    h.$("prorestore").click(); await tick(100);
    assert.ok(/^No Siphon Pro Purchase Found/.test(h.toastText()), h.toastText());
    m.offline = true; await tick(600);
    h.$("prorestore").click(); await tick(100);
    assert.ok(/^⚠️ Couldn't Reach Google Play/.test(h.toastText()), h.toastText());
    m.offline = false; m.purchases = [OWNED(true)]; await tick(600);
    h.$("prorestore").click(); await tick(100);
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Restored");
    assert.strictEqual(h.w.SiphonPro.active, true);
  }
  // already owned when buying (bought on another phone): treated as a restore
  {
    const m = mockPlugin({});
    const h = await boot(PLAY, m);
    h.$("proget").click(); await tick(60);
    m.buy = err("ITEM_ALREADY_OWNED", "Item already owned"); m.purchases = [OWNED(true)];
    h.$("probuy").click(); await tick(120);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.strictEqual(h.toastText(), "⭐ Siphon Pro Restored");
  }
  // offline start: the last answer is kept, Pro works; refunded later: back to free, said once
  {
    const m = mockPlugin({ offline: true });
    const h = await boot(PLAY, m, { cache: { owned: true, checked: 1 } });
    assert.strictEqual(h.w.SiphonPro.active, true, "cached Pro works offline");
    m.offline = false; m.purchases = [];
    h.w.dispatchEvent(new h.w.Event("online")); await tick(100);
    assert.strictEqual(h.w.SiphonPro.active, false, "refund / revoke takes Pro away when Play answers");
    assert.ok(/Isn't On This Google Account Any More/.test(h.toastText()), h.toastText());
  }
  // no cache and no billing plugin: free, and the sheet says why when buying
  {
    const h = await boot(PLAY, null);
    assert.strictEqual(h.w.SiphonPro.active, false);
    h.$("proget").click(); await tick(60);
    h.$("probuy").click(); await tick(80);
    assert.ok(/^⚠️ Couldn't Buy Siphon Pro/.test(h.toastText()), h.toastText());
  }
  // test builds: Pro for testers as before, never a billing call; the sheet only explains
  {
    const m = mockPlugin({ purchases: [OWNED(true)] });
    const h = await boot({ number: 3, commit: "abcdef1", date: "2026-12-22" }, m);
    assert.strictEqual(h.w.SiphonPro.active, true);
    h.$("propreview").click(); await tick(60);
    assert.strictEqual(h.w.SiphonPro.active, false, "Preview Free still works");
    h.card()._getPro("years"); await tick(60);
    assert.ok(h.sheetOpen());
    assert.ok(h.$("probuy").classList.contains("hidden") && h.$("prorestore").classList.contains("hidden"), "no Buy on a test build");
    assert.ok(/test build/.test(h.$("pronote").textContent), h.$("pronote").textContent);
    assert.strictEqual(m.calls.length, 0, `test build touched billing: ${J(m.calls)}`);
  }
  // Pro for everyone (closed test): Pro, billing skipped
  {
    const m = mockPlugin();
    const h = await boot({ ...PLAY, proForAll: true }, m);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.strictEqual(h.w.SiphonPro.reason, "beta");
    assert.strictEqual(m.calls.length, 0, "Pro-for-everyone build touched billing");
    assert.ok(h.$("proget").classList.contains("hidden"));
  }
  // unreadable build.json: fails closed, no billing, even with a cached Pro
  {
    const m = mockPlugin({ purchases: [OWNED(true)] });
    const h = await boot(null, m, { cache: { owned: true } });
    assert.strictEqual(h.w.SiphonPro.active, false);
    assert.strictEqual(calledBilling(m).length, 0);
  }
  // every upsell opens the sheet: Add Tank past the limit (⭐ Get Siphon Pro), Money's past years, Phone Reminders;
  // buying from the tank-limit box closes that box
  {
    const m = mockPlugin();
    const h = await boot(PLAY, m);
    const card = h.card();
    card._getPro("years"); await tick(40); assert.ok(h.sheetOpen(), "Money past years"); h.$("proclose").click();
    assert.ok(/Phone Reminders Are Siphon Pro/.test(h.$("remtoggle").textContent), h.$("remtoggle").textContent);
    h.$("remtoggle").click(); await tick(60); assert.ok(h.sheetOpen(), "reminders"); h.$("proclose").click();
    card._state.modal = "prolimit"; card._render(); await tick(40);
    card.shadowRoot.getElementById("getpro").click(); await tick(60);
    assert.ok(h.sheetOpen(), "tank limit");
    m.buy = OWNED(false);
    h.$("probuy").click(); await tick(150);
    assert.strictEqual(h.w.SiphonPro.active, true);
    assert.ok(card._state.modal !== "prolimit" && !card.shadowRoot.getElementById("getpro"), "tank-limit box closed after buying");
  }
  // billing.js on its own: a pending purchase found at start is kept pending, then completes; ack failures are retried
  {
    const store = {}, storage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } };
    const m = mockPlugin({ purchases: [OWNED(false)] });
    let ackFail = true; const realAck = m.acknowledgePurchase;
    m.acknowledgePurchase = async (a) => { if (ackFail) { m.calls.push(["ackFail"]); throw new Error("net"); } return realAck(a); };
    const toasts = [];
    const b = Billing.create({ plugin: m, storage, toast: (t) => toasts.push(t) });
    await b.start();
    assert.strictEqual(b.owned, true, "Pro on even when the ack failed");
    ackFail = false;
    await b.check("resume");
    assert.ok(m.calls.some((c) => c[0] === "acknowledgePurchase"), "ack tried again on the next check");
    assert.strictEqual(JSON.parse(store[Billing.CACHE]).owned, true);
  }
  console.log("test116 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
