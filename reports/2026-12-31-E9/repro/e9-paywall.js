// E9: the Pro sheet and a customer's whole life with each app's STORE BUILD, on Google Play and on iPhone, through the
// app's own buttons (e9-boot.js: the real billing code against a store mock shaped like @capgo/native-purchases 9.0.1,
// with the real US prices). Per app × store:
//   A  Free: the sheet's prices, periods, trial, Save %, renewal words, Terms / Privacy links, Restore, wrong-store words
//   B  Yearly with the 7-day trial: what the buy asks the store for, the thank-you, Pro on
//   C  a restart (Pro from the store), D an offline restart (Pro from the cache)
//   E  the trial ends unconverted: the restart says Pro ended; the sheet no longer offers the trial
//   F  Monthly again; G Upgrade To Lifetime over the subscription; H a new phone: Pro at start and Restore Purchase
//   I  an offer / promo code redeemed in the store while the app is in the background, then the app comes back
//   J  a refund of Lifetime; K the iPhone's billing grace period; L a pending payment (Ask To Buy) M a cancelled buy
//   REPO=<checkout> node e9-paywall.js [app]
const fs = require("fs"), path = require("path");
const E = require("./e9-boot.js");
const OUT = path.join(__dirname, "..", "out");
const IOS_BAD = /Google Play|Play Store|Google Account|Google Drive|\bAndroid\b|\bGoogle\b/;
const PLAY_BAD = /App Store|\bApple\b|iPhone|\biPad\b|iCloud|\biOS\b|StoreKit/;
const lines = []; let fails = 0;
const say = (s) => { lines.push(s); console.log(s); };
const check = (label, ok, detail = "") => { if (!ok) fails++; say(`${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + String(detail).replace(/\s+/g, " ").slice(0, 700) : ""}`); };
const vis = (h, el) => { if (!el) return ""; const out = []; const walk = (n) => { if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) out.push(t); return; } if (n.nodeType !== 1) return; if (n.hidden || n.classList.contains("hidden") || /display:\s*none/.test(n.getAttribute("style") || "")) return; for (const c of n.childNodes) walk(c); }; walk(el); return out.join(" ").replace(/\s+/g, " "); };
const A = {
  siphon: {
    pro: (h) => !!h.w.SiphonPro.active,
    open: async (h) => { h.w.document.dispatchEvent(new h.w.CustomEvent("siphon-pro")); await h.tick(300); },
    text: (h) => vis(h, h.$("prosheet")),
    close: async (h) => { const c = h.$("proclose") || h.q("#prosheet [aria-label='Close']"); if (c) await h.tap(c, 100); },
    buy: async (h, plan) => { const p = h.$(`plan_${plan}`); if (p && !h.hidden(p)) await h.tap(p, 80); const b = h.$("probuy"); if (!b || h.hidden(b) || b.disabled) return false; await h.tap(b, 500); return true; },
    upgrade: async (h) => { await A.siphon.more(h); const b = h.$("proupgrade"); if (b && !h.hidden(b)) { await h.tap(b, 500); } return A.siphon.buy(h, "lifetime"); },
    restore: async (h) => { const b = h.$("prorestore"); if (!b || h.hidden(b)) return false; await h.tap(b, 500); return true; },
    more: async (h) => { await h.tap("#nav_more", 200); const r = h.q('[data-more="pro"]'); if (r) await h.tap(r, 200); return vis(h, h.$("procard")); },
    links: (h) => ["proterms", "proprivacy"].filter((id) => h.$(id) && !h.hidden(h.$(id))).map((id) => h.nameOf(h.$(id))),
  },
  corkbark: {
    pro: (h) => !!h.w.ReptileGate.isPro(),
    open: async (h) => { const b = h.w.document.createElement("button"); b.dataset.act = "more:pro"; h.$("app").appendChild(b); b.click(); b.remove(); await h.tick(300); },
    text: (h) => vis(h, h.$("sheethost")),
    close: async (h) => { const c = h.q('#sheethost [data-act="close"]'); if (c) await h.tap(c, 100); },
    buy: async (h, plan) => { const b = h.q(`#sheethost [data-act="probuy"][data-v="${plan}"]`); if (!b || b.disabled) return false; await h.tap(b, 500); return true; },
    upgrade: async (h) => A.corkbark.buy(h, "lifetime"),
    restore: async (h) => { const b = h.q('#sheethost [data-act="prorestore"]'); if (!b) return false; await h.tap(b, 500); return true; },
    more: async (h) => { await h.tap('[data-act="tab"][data-t="more"]', 200); const r = h.q('[data-act="more:pro"]'); return r ? vis(h, r) : "(no Pro row in More)"; },
    links: (h) => h.qa("#sheethost a, #sheethost button").map((b) => h.nameOf(b)).filter((n) => /terms|privacy|eula/i.test(n)),
  },
  leaflitter: {
    pro: (h) => !!(h.w.IsoPro && h.w.IsoPro.active),
    open: async (h) => { await h.tap('.iso-nav [data-tab="more"]', 200); const r = h.q('[data-app="pro"]'); if (r) await h.tap(r, 300); },
    text: (h) => vis(h, h.$("sheetbody")) ,
    close: async (h) => { const c = h.$("sheetclose") || h.q("#sheet [aria-label='Close']"); if (c) await h.tap(c, 100); },
    buy: async (h, plan) => { const b = h.q(`#sheetbody [data-buy="${plan}"]`); if (!b || b.disabled) return false; await h.tap(b, 500); return true; },
    upgrade: async (h) => { const b = h.$("pupgrade"); if (b) { await h.tap(b, 500); return true; } return A.leaflitter.buy(h, "lifetime"); },
    restore: async (h) => { const b = h.$("prestore"); if (!b) return false; await h.tap(b, 500); return true; },
    more: async (h) => { await h.tap('.iso-nav [data-tab="more"]', 200); const r = h.q('[data-app="pro"]'); return r ? vis(h, r) : "(no Pro row in More)"; },
    links: (h) => h.qa("#sheetbody a, #sheetbody button").map((b) => h.nameOf(b)).filter((n) => /terms|privacy|eula/i.test(n)),
  },
};
const SAVE = { siphon: 33, corkbark: 37, leaflitter: 44 };
async function life(app, store) {
  const ios = store === "ios", BAD = ios ? IOS_BAD : PLAY_BAD, X = A[app], P = E.PRICES[app];
  const allText = [];
  const keep = (label, t) => { allText.push([label, t]); return t; };
  say(`\n========== ${app} ${store}`);
  E.setNow("2026-12-31T10:00:00");
  const phone = { app, store };
  let h = await E.boot(phone);
  // A: Free
  check("A starts Free", !X.pro(h));
  await X.open(h);
  let t = keep("A sheet", X.text(h));
  say(`     sheet: ${t.slice(0, 900)}`);
  const $ = (n) => `$${n.toFixed(2)}`;
  check(`A shows the store's prices ${$(P.monthly)} / ${$(P.yearly)} / ${$(P.lifetime)}`, t.includes($(P.monthly)) && t.includes($(P.yearly)) && t.includes($(P.lifetime)));
  check("A says the periods (Month / Year)", /month/i.test(t) && /year/i.test(t));
  check("A offers the 7-day trial (new customer)", /7[- ]Day|7 Days Free/i.test(t), t.match(/[^.]*7[- ]Day[^.]*/i));
  check(`A Save % matches ${SAVE[app]}% (a year of monthly vs yearly)`, !/Save \d+%/.test(t) || t.includes(`Save ${SAVE[app]}%`), (t.match(/Save \d+%/) || ["(none shown)"])[0]);
  check("A says subscriptions renew / how to cancel", /renew/i.test(t) && /cancel/i.test(t));
  if (ios) check("A iPhone: 'charged to your Apple Account' / 24 hours (App Review's usual ask)", /Apple Account/.test(t) && /24 hours/.test(t), t.match(/[^.]*(renew|Apple)[^.]*\./gi));
  check("A Restore Purchase on the sheet", /Restore Purchase/i.test(t));
  const links = X.links(h);
  check("A Terms Of Use and Privacy Policy links on the sheet (Apple 3.1.2 asks for both in the app)", links.some((n) => /terms|eula/i.test(n)) && links.some((n) => /privacy/i.test(n)), links.join(", ") || "none");
  check("A no other-store words on the sheet", !BAD.test(t), (t.match(BAD) || [""])[0]);
  // M: a cancelled buy
  phone.shop.nextBuy = Object.assign(new Error("User cancelled"), { code: "USER_CANCELED" });
  await X.buy(h, "monthly");
  check("M cancelled buy: says nothing was charged, still Free", !X.pro(h) && /Nothing Was Charged/i.test(h.toasts.slice(-1)[0] || ""), h.toasts.slice(-1)[0]);
  // B: yearly with the trial
  const nBuy = phone.shop.calls.length;
  const ok = await X.buy(h, "yearly");
  const req = phone.shop.calls.slice(nBuy).find((c) => c[0] === "purchaseProduct");
  check("B Yearly buy goes to the store", ok && !!req, req && req[1]);
  if (!ios) check("B Android: the buy carries the trial offer's token (y-trial)", req && /y-trial/.test(req[1]), req && req[1]);
  check("B Pro on after the buy, with a thank-you", X.pro(h) && /Thank You/i.test(h.toasts.join(" ")), h.toasts.slice(-2).join(" | "));
  t = keep("B sheet after buying", X.text(h)); say(`     after buying: ${t.slice(0, 400)}`);
  const moreT = keep("B More", await X.more(h)); say(`     More › Pro: ${moreT.slice(0, 300)}`);
  check("B no other-store words after buying", !BAD.test(t + " " + moreT + " " + h.toasts.join(" ")), ((t + moreT + h.toasts.join(" ")).match(BAD) || [""])[0]);
  await h.close();
  // C: a restart
  E.setNow("2027-01-02T09:00:00");
  h = await E.boot(phone);
  check("C restart: Pro", X.pro(h));
  await h.close();
  // D: offline restart
  phone.shop.offline = true;
  h = await E.boot(phone);
  check("D offline restart: Pro from the last answer", X.pro(h), h.toasts.join(" | "));
  await h.close(); phone.shop.offline = false;
  // E: the trial ends unconverted (the person cancelled during it)
  phone.shop.owned.sub.willCancel = true;
  E.setNow("2027-01-08T09:00:00");
  phone.toasts.length = 0;
  h = await E.boot(phone);
  check("E trial ended: Free again", !X.pro(h));
  const endT = h.toasts.join(" | ");
  check("E says Pro ended and nothing is deleted", /Ended/i.test(endT) && /Nothing Is Deleted/i.test(endT), endT);
  check("E the ended toast names the right store", !BAD.test(endT), endT);
  await X.open(h);
  t = keep("E sheet after the trial", X.text(h));
  check("E the sheet no longer offers the trial", !/7[- ]Day|7 Days Free/i.test(t), t.match(/[^.]*7[- ]Day[^.]*/i));
  // F: Monthly again
  await X.buy(h, "monthly");
  check("F Monthly: Pro again", X.pro(h));
  await h.close();
  E.setNow("2027-01-20T09:00:00");
  h = await E.boot(phone);
  const m2 = keep("F More", await X.more(h));
  check("F restart: Pro", X.pro(h));
  say(`     F More › Pro after a restart: ${m2.slice(0, 200)} (Google Play's purchase doesn't name the plan: the sheet says "Subscription" on Android, by design)`);
  // G: Upgrade to Lifetime over the subscription
  await X.open(h);
  t = keep("G sheet with a subscription", X.text(h)); say(`     subscribed sheet: ${t.slice(0, 500)}`);
  check("G subscribed: Upgrade To Lifetime offered with its price", /Lifetime/i.test(t) && t.includes($(P.lifetime)));
  check("G subscribed: Manage Subscription offered", /Manage Subscription/i.test(t + " " + m2));
  const up = await X.upgrade(h);
  await X.open(h);
  const gm = await X.more(h); await X.open(h);
  t = keep("G after lifetime", X.text(h) + " | More: " + gm);
  const rem = (t.match(/[^.|]*subscription[^.|]*cancel[^.|]*|[^.|]*cancel[^.|]*subscription[^.|]*/i) || [""])[0];
  check("G Lifetime bought over a subscription; afterwards the sheet or More still says to cancel the subscription (it keeps renewing)", up && phone.shop.owned.lifetime && !!rem, rem || t.slice(-300));
  check("G no other-store words", !BAD.test(t), (t.match(BAD) || [""])[0]);
  await h.close();
  // H: a new phone, the same store account: Pro is found at start; Restore Purchase on a phone with nothing to restore
  const p2 = { app, store, shop: phone.shop };
  h = await E.boot(p2);
  check("H new phone: Pro found at start (no tap needed)", X.pro(h));
  await h.close();
  const p2b = { app, store, shop: { trialUsed: true } };
  h = await E.boot(p2b);
  await X.open(h);
  const rs = await X.restore(h);
  const rt = h.toasts.slice(-1)[0] || "";
  check("H Restore Purchase with nothing bought: says none found, on the right store and account", rs && /No .*Found/i.test(rt) && !BAD.test(rt), rt);
  if (ios) check("H iPhone Restore asks the App Store afresh (restorePurchases)", p2b.shop.calls.some((c) => c[0] === "restorePurchases"));
  p2b.shop.owned.lifetime = true; // bought on another phone since
  await X.open(h); await X.restore(h);
  check("H Restore Purchase after a buy elsewhere: Pro, says restored", X.pro(h) && /Restored/i.test(h.toasts.slice(-1)[0] || ""), h.toasts.slice(-1)[0]);
  await h.close();
  // J: a refund of everything
  E.ops = null;
  phone.shop.owned.lifetime = false; if (phone.shop.owned.sub) phone.shop.owned.sub.refunded = true;
  phone.toasts.length = 0;
  h = await E.boot(phone);
  check("J refunded: Free, said once", !X.pro(h) && h.toasts.filter((x) => /Ended/i.test(x)).length === 1, h.toasts.join(" | "));
  check("J the toast names the right store", !BAD.test(h.toasts.join(" ")), h.toasts.join(" | "));
  // I: an offer / promo code redeemed in the store while the app is in the background
  h.pause();
  phone.shop.owned.sub = { plan: "yearly", expires: new E.ND(E.clockNow() + 90 * 86400000).toISOString(), offer: true };
  phone.toasts.length = 0;
  await h.resume(600);
  check("I code redeemed outside the app: Pro when the app comes back", X.pro(h), h.toasts.join(" | "));
  check("I ...and says so (a thank-you or Pro on)", /Thank|Unlocked|Restored|Pro/i.test(h.toasts.join(" ")), h.toasts.join(" | ") || "(no toast)");
  await h.close();
  // K: iPhone grace period (a renewal payment failed, Apple still gives access)
  if (ios) {
    phone.shop.owned.sub.grace = true;
    h = await E.boot(phone);
    const g = keep("K More in grace", await X.more(h));
    await X.open(h); const gs = keep("K sheet in grace", X.text(h));
    check("K grace period: still Pro, and the sheet or More asks to update the payment", X.pro(h) && /payment/i.test(g + " " + gs), (g + " | " + gs).slice(0, 300));
    check("K grace words name the App Store / Settings", !BAD.test(g + " " + gs), ((g + gs).match(BAD) || [""])[0]);
    await h.close();
    phone.shop.owned.sub.grace = false;
  }
  // L: a pending payment (Android: Play's pending state; iPhone: Ask To Buy)
  phone.shop.owned = { lifetime: false, sub: null };
  const p3 = { app, store, shop: { trialUsed: true } };
  h = await E.boot(p3);
  p3.shop.nextBuy = Object.assign(new Error("Purchase is pending"), { code: "PURCHASE_PENDING" });
  await X.open(h); await X.buy(h, "lifetime");
  const pt = h.toasts.slice(-1)[0] || "";
  await X.open(h); const ps = keep("L pending sheet", X.text(h));
  check("L pending: not Pro yet, says it waits for the store", !X.pro(h) && /Pending/i.test(pt), pt);
  check("L pending words name the right store", !BAD.test(pt + " " + ps), (pt + " " + ps).match(BAD));
  await h.close();
  const words = allText.filter(([, x]) => BAD.test(x)).map(([l, x]) => `${l}: ${(x.match(BAD) || [""])[0]}`);
  check("every Pro screen seen: no other-store words", !words.length, words.join(" ; "));
  if (phone.errors.length) say(`     errors: ${phone.errors.slice(0, 4).join(" | ")}`);
}
(async () => {
  const apps = process.argv[2] ? [process.argv[2]] : ["siphon", "corkbark", "leaflitter"];
  for (const app of apps) for (const store of ["play", "ios"]) { try { await life(app, store); } catch (e) { fails++; say(`FAIL ${app} ${store} threw: ${e.stack.split("\n").slice(0, 3).join(" ")}`); } }
  say(`\n${fails} FAIL`);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `e9-paywall${process.argv[2] ? "-" + process.argv[2] : ""}.txt`), lines.join("\n") + "\n");
  process.exit(0);
})();
