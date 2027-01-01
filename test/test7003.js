// test7003 (Stephen, Jan 1 2027, decision 3): a Google Play build stamped Pro For Everyone honours it for 60 days from its
// build date (build.json "date", stamped at build time), then behaves as a normal store build: billing starts and the Pro
// sheet sells Pro. All three apps (Siphon app.js, Corkbark rapp.js, Leaflitter isoapp.js) use the same rule; a Play build
// with no readable date fails closed; an iPhone build is unchanged. The Play workflows keep a Pro For Everyone bundle off
// the release meant for production: it goes to its own closed-test release, named so.
const fs = require("fs"), path = require("path"), os = require("os");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
const iso = require("./iso-boot.js");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "proall-"));
const DAY = 864e5, at = (d) => Date.parse(`${d}T12:00:00Z`);
// the rule, as each app writes it (one line, the same in all three)
const SRC = { siphon: read("app/www/app.js"), corkbark: read("apps/reptile/www/rapp.js"), leaflitter: read("apps/isopod/src/isoapp.js") };
const lineOf = (s) => (/const proAllLive = [^\n]+/.exec(s) || [""])[0];
for (const [k, s] of Object.entries(SRC)) check(/const PRO_ALL_DAYS = 60;/.test(s) && lineOf(s) === lineOf(SRC.siphon) && lineOf(s), `${k}: the 60-day rule`);
const live = new Function("PRO_ALL_DAYS", `${lineOf(SRC.siphon)}; return proAllLive;`)(60);
const pb = (date) => ({ number: 5, store: "play", proForAll: true, date });
check(live(pb("2027-01-01"), at("2027-01-01")) && live(pb("2027-01-01"), at("2027-03-01")), "day 0 and day 59: still Pro For Everyone");
check(!live(pb("2027-01-01"), Date.parse("2027-03-02T00:00:00Z")) && !live(pb("2027-01-01"), at("2027-06-01")), "day 60 on: a normal store build");
check(!live(pb(""), at("2027-01-01")) && !live(pb("Jan 1"), at("2027-01-01")) && !live({ store: "play", proForAll: true }, at("2027-01-01")), "a Play build with no readable date fails closed");
check(live({ store: "ios", proForAll: true, date: "2026-01-01" }, at("2027-01-01")), "an iPhone build is unchanged");
check(/b\.proForAll === true && proAllLive\(b\) \? "beta" : "play"/.test(SRC.siphon), "Siphon: an old Pro For Everyone build is a play build (billing, the Pro sheet)");
check(/build\.proForAll === true && proAllLive\(build, now\(\)\)/.test(SRC.corkbark), "Corkbark: betaBuild needs the 60 days");
check(/CFG\.build\.proForAll === true && proAllLive\(CFG\.build\)/.test(SRC.leaflitter), "Leaflitter: BETA needs the 60 days");
// the Play workflows: a Pro For Everyone bundle never goes on the release meant for production
for (const wf of [".github/workflows/play.yml", ".github/workflows/roomapps-play.yml"]) {
  const y = read(wf);
  check(/closed-test only|closed test only/i.test(y) && /-closed-test/.test(y) && /PRO-FOR-EVERYONE/.test(y), `${wf}: a Pro For Everyone bundle goes to its own closed-test release, named so`);
  check(/60 days/.test(y), `${wf}: says it stops after 60 days`);
}
// Corkbark, running (the store-cut www, as test1251): 61 days on, billing starts and the Pro sheet sells Pro
async function cork(www, build, nowMs) {
  const html = fs.readFileSync(path.join(www, "index.html"), "utf8");
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window, calls = [];
  w.__now = () => nowMs; w.__noDownload = true; w.__reptileManualStart = true; w.scrollTo = () => {};
  w.fetch = async (u) => (String(u).includes("build.json") ? { ok: true, json: async () => build } : { ok: false });
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { NativePurchases: {
    async getProducts(o) { calls.push(["products", o.productType]); return { products: [] }; },
    async getPurchases(o) { calls.push(["purchases", o.productType]); return { purchases: [] }; },
    async addListener() { return { remove() {} }; } } } };
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) w.eval(fs.readFileSync(path.join(www, f), "utf8"));
  await w.__reptileStart(); await sleep(80);
  return { w, calls };
}
(async () => {
  const www = path.join(tmp, "corkbark");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), www, { recursive: true });
  fs.rmSync(path.join(www, "link.js"), { force: true });
  fs.copyFileSync(path.join(ROOT, "app/www/reptilelogic.js"), path.join(www, "reptilelogic.js"));
  for (const f of R.files(www)) fs.writeFileSync(f, R.strip(fs.readFileSync(f, "utf8")));
  const b = { number: 42, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: true };
  const young = await cork(www, b, at("2027-02-20"));
  check(!young.w.__reptile.billing && young.w.ReptileGate.isPro() === true, "Corkbark, day 57: Pro for every tester, no billing");
  const old = await cork(www, b, at("2027-02-24"));
  check(!!old.w.__reptile.billing && old.calls.some((c) => c[0] === "purchases") && old.w.ReptileGate.isPro() === false, "Corkbark, day 61: a normal store build (billing asked, free until bought)");
  // Leaflitter, running: an old closed-test build is a paid build
  const st = { calls: [], async getProducts() { this.calls.push("products"); return { products: [] }; }, async getPurchases() { this.calls.push("purchases"); return { purchases: [] }; }, async addListener() { return { remove() {} }; } };
  const NOW = Date.parse("2027-03-01T12:00:00"), stale = new Date(NOW - 61 * DAY).toISOString().slice(0, 10), fresh = new Date(NOW - 3 * DAY).toISOString().slice(0, 10);
  const l = await iso.boot({ test: false, proOnSale: true, store: st, build: { store: "play", proForAll: true, date: stale }, now: "2027-03-01T12:00:00" }); await sleep(100);
  check(l.w.IsoPro.active === false && !!l.w.IsoPro.billing() && st.calls.includes("purchases"), "Leaflitter, 61 days on: billing, free until bought");
  const st2 = { calls: [], async getProducts() { return { products: [] }; }, async getPurchases() { this.calls.push("purchases"); return { purchases: [] }; }, async addListener() { return { remove() {} }; } };
  const l2 = await iso.boot({ test: false, proOnSale: true, store: st2, build: { store: "play", proForAll: true, date: fresh }, now: "2027-03-01T12:00:00" }); await sleep(100);
  check(l2.w.IsoPro.active === true && !l2.w.IsoPro.billing(), "Leaflitter, 3 days on: Pro for every tester");
  fs.rmSync(tmp, { recursive: true, force: true });
  if (failed) { console.log(`test7003: ${failed} failed`); process.exit(1); }
  console.log("test7003: all passed"); process.exit(0);
})().catch((e) => { console.error(e); fs.rmSync(tmp, { recursive: true, force: true }); process.exit(1); });
