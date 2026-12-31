// Store-build Pro switch (test1251), as Siphon has it: a Play build sells Pro through Google Play Billing; a Play build
// stamped "proForAll": true (the closed test, roomapps-play.yml's pro_for_all) is Pro for every tester and never asks
// the store; a test build keeps its own switch. Corkbark runs from its store-cut www (scripts/roomapp-store.js), so
// the cut leaves an app that starts; Leaflitter through the Isopod rig.
const fs = require("fs"), path = require("path"), os = require("os");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
const iso = require("./iso-boot.js");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "roomapp-pro-"));

// Corkbark from a folder (the rig in reptile-app-rig.js, for any www): build.json answered by fetch
async function cork(www, build, store) {
  const html = fs.readFileSync(path.join(www, "index.html"), "utf8");
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window, calls = [];
  w.__now = () => Date.parse("2026-12-24T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true; w.scrollTo = () => {};
  w.fetch = async (u) => (String(u).includes("build.json") && build ? { ok: true, json: async () => build } : { ok: false });
  if (store) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { NativePurchases: {
    async getProducts(o) { calls.push(["products", o.productType]); return { products: [] }; },
    async getPurchases(o) { calls.push(["purchases", o.productType]); return { purchases: [] }; },
    async addListener() { return { remove() {} }; } } } };
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) w.eval(fs.readFileSync(path.join(www, f), "utf8"));
  await w.__reptileStart(); await sleep(80);
  const $ = (s) => w.document.querySelector(s);
  const click = async (s) => { const el = $(s); if (!el) throw new Error("no element " + s); el.click(); await sleep(40); };
  return { w, $, click, calls, toast: () => w.document.getElementById("toastmsg").textContent };
}
(async () => {
  const www = path.join(tmp, "corkbark");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), www, { recursive: true });
  fs.rmSync(path.join(www, "link.js"), { force: true }); // the test builds' owner-only link (gitignored): a store build's configure.js (REPTILE_RELEASE=1) leaves it out
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(www, "reptilelogic.js"));
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
  for (const f of R.files(www)) fs.writeFileSync(f, R.strip(fs.readFileSync(f, "utf8")));
  check(R.check(www, { name: cfg.appName, id: cfg.appId }).length === 0, "Corkbark store cut is clean");

  // paid Play build: billing asked, free until bought, the store's sheet, no test switch, quiet build line
  const a = await cork(www, { number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }, true);
  check(a.w.__reptile.billing && a.calls.some((c) => c[0] === "purchases") && a.w.ReptileGate.isPro() === false, "Corkbark Play build: Google Play Billing asked, free until bought");
  await a.click('[data-act="tab"][data-t="more"]');
  check(/^(Version [\d.]+ · )?Build 41$/.test(a.$('[data-act="buildline"]').textContent) && !/Version 1\.0 ·/.test(a.$('[data-act="buildline"]').textContent), "Corkbark Play build: Build 41 with the phone's own version, never a fixed Version 1.0 (no Test Build label; E1 #7)");
  for (let i = 0; i < 7; i++) a.$('[data-act="buildline"]').click();
  await sleep(40);
  check(!/Home Assistant/.test(a.toast()), "Corkbark Play build: 7 taps on the build line say nothing about Home Assistant");
  await a.click('[data-act="more:pro"]');
  const sheet = a.w.document.body.textContent;
  check(/Restore Purchase/.test(sheet) && !/Test Build/.test(sheet) && !a.$('[data-act="protest"]'), "Corkbark Play build: the store's Pro sheet, no Unlock (Test Build)");

  // closed test: Pro for every tester, billing never started
  const b = await cork(www, { number: 42, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: true }, true);
  check(!b.w.__reptile.billing && b.calls.length === 0 && b.w.ReptileGate.isPro() === true, "Corkbark closed-test build: Pro for every tester, Google Play never asked");
  await b.click('[data-act="tab"][data-t="more"]'); await b.click('[data-act="more:pro"]');
  check(/Unlocked For Every Tester/.test(b.w.document.body.textContent) && !b.$('[data-act="probuy"]') && !b.$('[data-act="protest"]'), "Corkbark closed-test build: the sheet thanks the tester, nothing to buy");
  // only exactly true counts
  const c = await cork(www, { number: 43, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: "true" }, true);
  check(c.w.__reptile.billing && c.w.ReptileGate.isPro() === false, "Corkbark: proForAll must be exactly true (a string doesn't unlock)");

  // test build (uncut www): its own switch, no billing
  const tw = path.join(tmp, "corktest");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), tw, { recursive: true });
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(tw, "reptilelogic.js"));
  const t = await cork(tw, { number: 9, commit: "abc1234", date: "2026-12-25" }, true);
  await t.click('[data-act="tab"][data-t="more"]'); await t.click('[data-act="more:pro"]');
  check(!t.w.__reptile.billing && t.calls.length === 0 && !!t.$('[data-act="protest"]') && /Test Build 9/.test(t.w.document.body.textContent), "Corkbark test build: Unlock (Test Build) switch and Test Build line, no billing");

  // Leaflitter: closed test (Pro for every tester, no billing) and a paid build (billing)
  const st = { calls: [], async getProducts(o) { this.calls.push("products"); return { products: [] }; }, async getPurchases() { this.calls.push("purchases"); return { purchases: [] }; }, async addListener() { return { remove() {} }; } };
  const l = await iso.boot({ test: false, proOnSale: true, store: st, build: { store: "play", proForAll: true } }); await sleep(100);
  check(l.w.IsoPro.active === true && !l.w.IsoPro.billing() && st.calls.length === 0, "Leaflitter closed-test build: Pro for every tester, Google Play never asked");
  check(/Unlocked For Testers/.test(l.w.IsoApp.info().proName), "Leaflitter closed-test build: More says Pro (Unlocked For Testers)");
  await l.tab("more"); await l.click('[data-app="pro"]', 100);
  const lb = l.w.document.getElementById("sheetbody");
  check(/unlocked for every tester/.test(lb.textContent) && !lb.querySelector("[data-buy]") && !lb.querySelector("#pfree"), "Leaflitter closed-test build: the sheet thanks the tester, nothing to buy, no Preview Free");
  const st2 = { calls: [], async getProducts() { this.calls.push("products"); return { products: [] }; }, async getPurchases() { this.calls.push("purchases"); return { purchases: [] }; }, async addListener() { return { remove() {} }; } };
  const p = await iso.boot({ test: false, proOnSale: true, store: st2, build: { store: "play", proForAll: "yes" } }); await sleep(100);
  check(p.w.IsoPro.billing() && p.w.IsoPro.active === false && st2.calls.includes("purchases"), "Leaflitter paid build: Google Play Billing, free until bought (proForAll must be exactly true)");
  fs.rmSync(tmp, { recursive: true, force: true });
  if (failed) { console.log(`test1251: ${failed} failed`); process.exit(1); }
  console.log("test1251: all passed"); process.exit(0);
})().catch((e) => { console.error(e); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); });
