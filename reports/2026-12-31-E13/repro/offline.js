// E13: every app with no network at all: fetch refuses anything but the app's own files, CapacitorHttp refuses, Google Play
// Billing answers "service unavailable" to everything (products, purchases, buy, restore). On a store build:
//   - a Pro buyer opening the app offline keeps Pro (the last answer is kept);
//   - the Pro sheet and its buttons say something, nothing throws;
//   - the store-update check and What's New stay quiet; nothing on the phone changes.
//   REPO=<checkout> node offline.js
const fs = require("fs"), path = require("path");
const S = require("./sip-boot"), C = require("./cork-lib"), L = require("./leaf-lib");
const OUT = path.join(__dirname, "..", "out");
const lines = []; const say = (s) => { lines.push(s); console.log(s); };
const net = () => { const e = new Error("Network unavailable: BillingResponseCode SERVICE_UNAVAILABLE"); e.code = "SERVICE_UNAVAILABLE"; return e; };
const offBilling = (pl) => { for (const k of ["isBillingSupported", "getProducts", "getPurchases", "purchaseProduct", "restorePurchases", "manageSubscriptions"]) pl[k] = async () => { throw net(); }; };
const visBtns = (w, root) => [...(root || w.document).querySelectorAll("button")].filter((b) => !b.closest(".hidden") && !b.disabled);
(async () => {
  // ---------- Siphon (a Play store build) ----------
  {
    S.setNow("2027-01-04T08:00:00");
    const build = { number: 2412, commit: "9be7746", date: "2026-12-31", store: "play" };
    const p = { build, store: { sub: null, lifetime: true } }; const h = await S.boot(p); await S.tick(600);
    await h.send("fish_tank_update", { add: true, tank: "Alpha", changes: { group: "Fish", wcDays: 7, livestock: [] } }); await S.tick(200);
    const proOnline = h.w.SiphonPro.active; const before = JSON.stringify([p.files["fishroom/tanks.json"], p.files["fishroom/log.json"]]); await h.close();
    const ph = { files: p.files, ls: p.ls, build, offline: true, store: p.store, patch: (P) => { offBilling(P.NativePurchases); P.CapacitorHttp.request = async () => { throw new Error("offline"); }; } };
    const a = await S.boot(ph); offBilling(a.w.Capacitor.Plugins.NativePurchases); await S.tick(800);
    say(`Siphon · Play build, lifetime Pro bought, opened offline: Pro ${a.w.SiphonPro.active} (online it was ${proOnline}) · start toast "${a.toast()}" · errors ${a.errors.length}`);
    a.fire("App:resume"); await S.tick(500);
    say(`   resume offline: Pro ${a.w.SiphonPro.active} · toast "${a.toast()}" · errors ${a.errors.filter((e) => !/getContext/.test(e)).join(" | ").slice(0, 200)}`);
    await a.close();
    // a Free user offline opens the Pro sheet and taps a plan and Restore Purchases
    const fp = { build, offline: true, store: { sub: null, lifetime: false }, patch: (P) => offBilling(P.NativePurchases) }; const f = await S.boot(fp); await S.tick(600);
    if (f.card()._getPro) f.card()._getPro("test"); await S.tick(400);
    const sheetText = f.vis(f.w.document.body).match(/Siphon Pro[^]{0,900}/); say(`   Free, offline, Pro sheet: "${(sheetText ? sheetText[0] : "").slice(-260)}"`);
    for (const re of [/Year|Lifetime|Month/, /Restore/]) { const b = visBtns(f.w).concat(visBtns(f.w, f.root())).find((x) => re.test(x.textContent)); if (b) { b.click(); await S.tick(500); say(`   tap "${b.textContent.trim().slice(0, 40)}" → toast "${f.toast()}"`); } else say(`   no button ${re}`); }
    say(`   errors: ${f.errors.filter((e) => !/getContext/.test(e)).join(" | ").slice(0, 300) || "none"}`);
    await f.close();
  }
  // ---------- Corkbark (Play store build) ----------
  {
    const NOW = Date.parse("2027-01-04T09:00:00"), build = { number: 9, commit: "9be7746", date: "2026-12-31", store: "play" };
    const st = { lifetime: true };
    const bill = (off) => ({ NativePurchases: { async isBillingSupported() { if (off) throw net(); return { isBillingSupported: true }; }, async getProducts() { if (off) throw net(); return { products: [{ identifier: "reptile_pro", priceString: "$9.99", price: 9.99 }] }; }, async getPurchases({ productType } = {}) { if (off) throw net(); return { purchases: productType !== "subs" && st.lifetime ? [{ productIdentifier: "reptile_pro", purchaseState: "1", purchaseToken: "t", isAcknowledged: true }] : [] }; }, async purchaseProduct() { if (off) throw net(); return {}; }, async restorePurchases() { if (off) throw net(); return {}; }, async acknowledgePurchase() { return {}; }, addListener: () => ({ remove() {} }) } });
    const o = { native: true, files: {}, now: NOW, build, plugins: bill(false) }; const T = await C.boot(o); await C.sleep(500); await T.addAnimal("Noodle");
    const proOn = T.R.Gate.isPro(); const ls = T.dump();
    const A = await C.boot({ native: true, files: o.files, store: ls, now: NOW + 864e5, build, plugins: bill(true) }); await C.sleep(800);
    say(`Corkbark · Play build, Pro bought (online Pro ${proOn}), opened offline: Pro ${A.R.Gate.isPro()} · toasts "${A.toasts.join(" | ")}" · errors ${A.errors.join(" | ").slice(0, 200) || "none"}`);
    A.fire("App:resume"); await C.sleep(400); say(`   resume offline: Pro ${A.R.Gate.isPro()} · errors ${A.errors.length}`);
  }
  // ---------- Leaflitter (Play store build) ----------
  {
    const p = { test: false, build: { store: "play" }, store: { lifetime: true } }; const a = await L.boot(p); await L.tick(500); const proOn = a.w.IsoApp.PRO.active; await L.addColony(a, { name: "Dairy Cow", count: 20 }); await L.closeAll(a); await a.close();
    const ph = { files: p.files, ls: p.ls, test: false, build: { store: "play" }, store: p.store, patch: (P) => offBilling(P.NativePurchases) };
    const b = await L.boot(ph); offBilling(b.w.Capacitor.Plugins.NativePurchases); await L.tick(600);
    say(`Leaflitter · Play build, Pro bought (online Pro ${proOn}), opened offline: Pro ${b.w.IsoApp.PRO.active} · toast "${b.toast()}" · errors ${b.errors.join(" | ").slice(0, 200) || "none"}`);
    b.fire("App:resume"); await L.tick(400); say(`   resume offline: Pro ${b.w.IsoApp.PRO.active}`);
    await b.close();
    const fp = { test: false, build: { store: "play" }, pro: false, store: { lifetime: false } }; fp.patch = (P) => offBilling(P.NativePurchases); const f = await L.boot(fp); await L.tick(400);
    f.w.IsoApp.action("pro"); await L.tick(400); say(`   Free, offline, Pro sheet: "${f.sheet().slice(-260)}"`);
    for (const re of [/Year|Lifetime|Month/, /Restore/]) { const btn = [...f.w.document.querySelectorAll("#sheetbody button")].find((x) => re.test(x.textContent) && !x.disabled); if (btn) { btn.click(); await L.tick(500); say(`   tap "${btn.textContent.trim().slice(0, 40)}" → toast "${f.toast()}"`); } else say(`   no enabled button ${re}`); }
  }
  fs.writeFileSync(path.join(OUT, "offline.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
