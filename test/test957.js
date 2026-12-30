// Isopod app (test957): Pro through the store, behind the one gate (IsoPro). A store build with Pro on sale asks Google Play
// (isobilling.js, Siphon's rules with the Isopod product ids from app.config.json) for prices and purchases: the Pro sheet
// shows the store's prices, Buy unlocks unlimited colonies, Restore finds an earlier purchase, a cancel charges nothing.
// A store build with Pro not on sale, and every test build, never touch billing.
const { boot, check, done, tick } = require("./iso-boot.js");
function fakeStore(owned = []) {
  const calls = [], have = owned.slice();
  return { calls, have,
    async getProducts({ productIdentifiers, productType }) { calls.push(["products", productType, productIdentifiers.join()]);
      if (productType === "inapp") return { products: productIdentifiers.includes("isopod_pro") ? [{ identifier: "isopod_pro", priceString: "$99.99", price: 99.99 }] : [] };
      return { products: productIdentifiers.includes("isopod_pro_sub") ? [{ identifier: "monthly", priceString: "$4.99", price: 4.99, offerToken: "m" }, { identifier: "yearly", priceString: "$39.99", price: 39.99, offerToken: "y" }, { identifier: "yearly", offerId: "yearly-trial", priceString: "$39.99", price: 39.99, offerToken: "yt" }] : [] }; },
    async getPurchases({ productType }) { calls.push(["purchases", productType]); return { purchases: have.filter((t) => (productType === "subs") === (t.productIdentifier === "isopod_pro_sub")) }; },
    async purchaseProduct(o) { calls.push(["buy", o.productIdentifier, o.planIdentifier || "", o.offerToken || ""]); if (this.cancel) { const e = new Error("User canceled"); e.code = "USER_CANCELED"; throw e; } const t = { productIdentifier: o.productIdentifier, planIdentifier: o.planIdentifier, purchaseState: "1", purchaseToken: "tok", isAcknowledged: false }; have.push(t); return t; },
    async acknowledgePurchase() { calls.push(["ack"]); return {}; },
    async addListener() { return { remove() {} }; },
  };
}
const addVia = async (a, name) => { await a.click("#addbtn", 60); a.type("#newname", name); await a.click("#addgo", 250); };
(async () => {
  const st = fakeStore();
  const a = await boot({ test: false, proOnSale: true, store: st });
  await tick(150);
  check(a.w.IsoPro.billing() && a.w.IsoPro.active === false && st.calls.some((c) => c[0] === "purchases"), "store build on sale: billing asked at start, free until bought");
  for (const n of ["A One", "B Two", "C Three", "D Four", "E Five", "F Six"]) await addVia(a, n);
  check(a.bins().length === 5 && /Free Version Keeps 5/.test(a.toast()) && /Free Version Keeps 5/.test(a.w.document.getElementById("sheetbody").textContent), "free limit before buying: the Pro sheet opens");
  a.w.document.getElementById("sheetx").click(); await tick(30); a.card._state.modal = null; a.card._render(); await tick(30);
  await a.tab("more"); await a.click('[data-app="pro"]', 200);
  const body = () => a.w.document.getElementById("sheetbody");
  check(/\$39\.99 \/ Year · 7-Day Free Trial/.test(body().textContent) && /\$4\.99 \/ Month/.test(body().textContent) && /\$99\.99 Once/.test(body().textContent), "Pro sheet shows the store's prices and the trial");
  st.cancel = true; body().querySelector('[data-buy="monthly"]').click(); await tick(150);
  check(/Purchase Cancelled: Nothing Was Charged/.test(a.toast()) && a.w.IsoPro.active === false, "cancel: nothing charged, still free");
  st.cancel = false; body().querySelector('[data-buy="yearly"]').click(); await tick(200);
  const buy = st.calls.filter((c) => c[0] === "buy").pop();
  check(buy[1] === "isopod_pro_sub" && buy[2] === "yearly" && buy[3] === "yt", "yearly bought with the trial offer, Isopod product ids");
  check(a.w.IsoPro.active === true && /Pro Unlocked: Thank You/.test(a.toast()) && /Leaflitter Pro/.test(a.toast()) && st.calls.some((c) => c[0] === "ack"), "Pro on, acknowledged, thanked by name");
  a.w.document.getElementById("sheetx").click(); await tick(30);
  await a.tab("colonies"); await addVia(a, "G Seven");
  check(a.bins().length === 6, "Pro: a 6th colony fits");

  // restore on another phone with the purchase on the account
  const st2 = fakeStore([{ productIdentifier: "isopod_pro", purchaseState: "1", purchaseToken: "x", isAcknowledged: true }]);
  const b = await boot({ test: false, proOnSale: true, store: st2 }); await tick(150);
  check(b.w.IsoPro.active === true, "an earlier lifetime purchase is found at start");
  await b.tab("more"); await b.click('[data-app="pro"]', 150);
  b.w.document.getElementById("prestore").click(); await tick(150);
  check(/Pro Restored/.test(b.toast()), "Restore Purchase says so");

  // not on sale / test builds: billing never loaded
  const st3 = fakeStore(), c = await boot({ test: false, proOnSale: false, store: st3 }); await tick(100);
  check(!c.w.IsoPro.billing() && st3.calls.length === 0 && c.w.IsoPro.active === false, "Pro not on sale: no billing calls, the limit applies");
  await c.tab("more"); await c.click('[data-app="pro"]');
  check(/isn't on sale yet/.test(c.w.document.getElementById("sheetbody").textContent) && !c.w.document.querySelector("#sheetbody [data-buy]"), "not on sale: no Buy buttons");
  const st4 = fakeStore(), d = await boot({ test: true, proOnSale: true, store: st4 }); await tick(100);
  check(!d.w.IsoPro.billing() && st4.calls.length === 0 && d.w.IsoPro.active === true, "test build: Pro for everyone, billing never asked");
  done("test957");
})().catch((e) => { console.error(e); process.exit(1); });
