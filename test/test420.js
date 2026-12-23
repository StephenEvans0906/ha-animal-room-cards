// Play review (test420): Google Play's In-App Review card at a happy moment, on Google Play builds only.
// The rules one by one (window.SiphonReview.decide), then the app itself: a 10th water change and a Share Tank share ask
// Play once when every rule says yes; the first minute, an open form, 90-day spacing, the 3-ask cap, a crash, a young
// install, few open days, a test build and a build without the plugin never ask; counters stay in localStorage.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const tank = (id, name, x = {}) => rec(name, { id, name, group: "Fish", ...x });
const DAY = 86400000;
const NOW = "2026-12-20T15:00:00";
const T0 = new Date(NOW).getTime();
const wcs = (n) => Array.from({ length: n }, (_, i) => rec("wc", { id: `w${i}`, tankId: "t1", type: "wc", pct: 25, date: `2026-11-${String(i + 1).padStart(2, "0")}`, sortKey: i + 1 }));

async function boot({ log = [], build = { number: 9, commit: "abcdef1234", date: "2026-12-20", store: "play", proForAll: true }, review = { first: T0 - 30 * DAY, days: 8, lastDay: "2026-12-19", asks: [] }, install = T0 - 30 * DAY, plugin = true, problems = null } = {}) {
  const files = { "fishroom/tanks.json": J([tank("t1", "Planted 29", { wcDays: 7 })]), "fishroom/log.json": J(log), "fishroom/deleted.json": "[]", "fishroom/supplies.json": "[]" };
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  // the clock pinned, with a shift the test moves forward (the first minute after opening)
  const clock = { shift: 0 };
  const RD = w.Date, t0 = RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(T0 + clock.shift + RD.now() - t0); } static now() { return T0 + clock.shift + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(T0 + clock.shift + ND.now() - n0); } static now() { return T0 + clock.shift + ND.now() - n0; } };
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const calls = { review: [], listing: 0, opened: [], shared: 0 };
  const Plugins = {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; }, async rename() {} },
    Share: { async share() { calls.shared++; return {}; } },
    Browser: { async open(o) { calls.opened.push(o.url); } },
    App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return null; } },
  };
  if (plugin) Plugins.SiphonReview = { async installedAt() { return { firstInstall: install }; }, async requestReview(o) { calls.review.push(o); return { launched: true }; }, async openListing() { calls.listing++; return { via: "market" }; } };
  w.Capacitor = { isNativePlatform: () => true, Plugins };
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  if (review) w.localStorage.setItem("siphon/review", J(review));
  if (problems) w.localStorage.setItem("fishroom/problems", J(problems));
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(350);
  const SR = w.SiphonReview;
  SR.rules.retryMs = 40; SR.rules.firstMs = 60; // quicker than on a phone (5 s and 2.5 s)
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const logWc = () => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "t1", type: "wc", pct: 25 }, return_response: true });
  const pastMinute = () => { clock.shift += 61000; };
  const saved = () => JSON.parse(w.localStorage.getItem("siphon/review"));
  return { w, $, card, calls, clock, SR, logWc, pastMinute, saved, files };
}

(async () => {
  // ---- 1. the rules, one at a time ----
  {
    const e = await boot();
    const d = e.SR.decide, R = e.SR.rules;
    assert.strictEqual(R.installDays, 7); assert.strictEqual(R.openDays, 5); assert.strictEqual(R.crashDays, 7);
    assert.strictEqual(R.launchMs, 60000); assert.strictEqual(R.waitMs, 180000); assert.strictEqual(R.spacingDays, 90); assert.strictEqual(R.maxAsks, 3); assert.strictEqual(R.wcMin, 10);
    const o = (x = {}) => ({ first: T0 - 30 * DAY, days: 8, lastDay: "", asks: [], ...x });
    const c = (x = {}) => ({ play: true, plugin: true, now: T0, installed: T0 - 30 * DAY, launched: T0 - 5 * 60000, crashed: false, busy: false, ...x });
    assert.strictEqual(J(d(o(), c())), J({ ok: true, why: "" }));
    assert.strictEqual(d(o(), c({ play: false })).why, "not a Google Play build");
    assert.strictEqual(d(o(), c({ plugin: false })).why, "no review plugin");
    assert.strictEqual(d(o(), c({ installed: T0 - 6 * DAY })).why, "installed under 7 days");
    assert.ok(d(o(), c({ installed: T0 - 7 * DAY })).ok, "7 days exactly is enough");
    assert.strictEqual(d(o({ days: 4 }), c()).why, "opened on under 5 days");
    assert.ok(d(o({ days: 5 }), c()).ok);
    assert.strictEqual(d(o(), c({ crashed: true })).why, "a crash in the last 7 days");
    assert.strictEqual(d(o(), c({ launched: T0 - 59000 })).why, "first minute after opening");
    assert.strictEqual(d(o(), c({ busy: true })).why, "a form is open");
    // 90-day spacing and the cap
    assert.strictEqual(d(o({ asks: [T0 - 89 * DAY] }), c()).why, "asked in the last 90 days");
    assert.ok(d(o({ asks: [T0 - 90 * DAY] }), c()).ok, "90 days later is fine");
    assert.ok(d(o({ asks: [T0 - 400 * DAY, T0 - 200 * DAY] }), c()).ok, "a third ask");
    assert.strictEqual(d(o({ asks: [T0 - 600 * DAY, T0 - 400 * DAY, T0 - 200 * DAY] }), c()).why, "asked enough");
  }

  // ---- 2. a water change: asks only when the phone then holds 10 or more, and not in the first minute ----
  {
    const e = await boot({ log: wcs(8) });
    await e.logWc(); await tick(250); // the 9th
    assert.strictEqual(e.calls.review.length, 0, "9 water changes: no ask");
    await e.logWc(); await tick(250); // the 10th, inside the first minute: waits
    assert.strictEqual(e.calls.review.length, 0, "first minute after opening: " + e.w.__lastReviewWhy);
    assert.strictEqual(e.w.__lastReviewWhy, "first minute after opening");
    e.pastMinute(); await tick(200);
    assert.strictEqual(e.calls.review.length, 1, "asked once the minute is over");
    assert.strictEqual(J(e.calls.review[0]), J({ moment: "wc" }));
    const s = e.saved();
    assert.strictEqual(s.asks.length, 1, "the ask is counted on the phone");
    // nothing is said: no toast from the review
    assert.ok(!/review|rate/i.test(e.$("toasttext").textContent), e.$("toasttext").textContent);
    // the next water change, the same day: 90-day spacing
    await e.logWc(); await tick(250);
    assert.strictEqual(e.calls.review.length, 1, "never twice within 90 days");
    assert.strictEqual(e.w.__lastReviewWhy, "asked in the last 90 days");
  }

  // ---- 3. Share Tank: a share asks; "Not Shared" doesn't ----
  {
    const e = await boot();
    e.pastMinute();
    await e.w.ARC.sharePng({ name: "x.png", base64: "AAAA", title: "Planted 29" }); await tick(250);
    assert.strictEqual(e.calls.shared, 1);
    assert.strictEqual(J(e.calls.review), J([{ moment: "share" }]));
    const e2 = await boot();
    e2.w.Capacitor.Plugins.Share.share = async () => { throw new Error("Share canceled"); };
    e2.pastMinute();
    assert.strictEqual(await e2.w.ARC.sharePng({ name: "x.png", base64: "AAAA", title: "Planted 29" }), "Not Shared");
    await tick(250);
    assert.strictEqual(e2.calls.review.length, 0, "a cancelled share is no happy moment");
  }

  // ---- 4. mid-form: waits while a form is open, asks once it's closed ----
  {
    const e = await boot({ log: wcs(12) });
    e.pastMinute();
    e.card()._state.modal = "addtank";
    await e.logWc(); await tick(250);
    assert.strictEqual(e.calls.review.length, 0, "a form is open");
    assert.strictEqual(e.w.__lastReviewWhy, "a form is open");
    e.card()._state.modal = null; await tick(200);
    assert.strictEqual(e.calls.review.length, 1, "asked after the form closed");
    // Phone Data open counts as busy too
    const e2 = await boot({ log: wcs(12) });
    e2.pastMinute(); e2.$("dataview").classList.remove("hidden");
    assert.ok(e2.SR.busy(), "Phone Data open");
    e2.$("dataview").classList.add("hidden");
    assert.ok(!e2.SR.busy(), "the card on screen, nothing open");
    // a moment that never gets calm is let go after 3 minutes
    e2.SR.rules.waitMs = 300;
    e2.card()._state.modal = "buy";
    await e2.logWc(); await tick(700);
    e2.card()._state.modal = null; await tick(300);
    assert.strictEqual(e2.calls.review.length, 0, "the moment was let go");
  }

  // ---- 5. the gates in the real app: test build, no plugin, young install, few days, a crash, the cap ----
  {
    const cases = [
      ["test build (GitHub APK)", { build: { number: 9, commit: "abcdef1234", date: "2026-12-20" } }, null],
      ["test build stamped test", { build: { number: 9, commit: "abcdef1234", date: "2026-12-20", store: "test" } }, null],
      ["no plugin", { plugin: false }, "no review plugin"],
      ["young install", { install: T0 - 3 * DAY, review: { first: T0 - 3 * DAY, days: 8, lastDay: "2026-12-19", asks: [] } }, "installed under 7 days"],
      ["Android's install date wins over an older first-seen (a restored phone)", { install: T0 - 3 * DAY, review: { first: T0 - 30 * DAY, days: 8, lastDay: "2026-12-19", asks: [] } }, "installed under 7 days"],
      ["a crash kept on its own (pushed out of the log)", { review: { first: T0 - 30 * DAY, days: 8, lastDay: "2026-12-19", lastCrash: T0 - 6 * DAY, asks: [] } }, "a crash in the last 7 days"],
      ["the log's times are UTC: 7 days and 1 hour ago is fine", { problems: [{ t: new Date(T0 - 7 * DAY - 3600000).toISOString().slice(0, 16).replace("T", " "), m: "Error: old" }] }, "asked"],
      ["4 open days (today makes 5)", { review: { first: T0 - 30 * DAY, days: 3, lastDay: "2026-12-19", asks: [] } }, "opened on under 5 days"],
      ["a crash 2 days ago", { problems: [{ t: "2026-12-18 10:00", m: "Error: x is not defined (app.js:1)" }] }, "a crash in the last 7 days"],
      ["a crash 8 days ago is fine", { problems: [{ t: "2026-12-12 10:00", m: "Error: old" }] }, "asked"],
      ["a ⚠️ message is no crash", { problems: [{ t: "2026-12-19 10:00", m: "⚠️ Enter An Amount" }] }, "asked"],
      ["3 asks already", { review: { first: T0 - 900 * DAY, days: 80, lastDay: "2026-12-19", asks: [T0 - 800 * DAY, T0 - 500 * DAY, T0 - 200 * DAY] } }, "asked enough"],
    ];
    for (const [name, opt, why] of cases) {
      const e = await boot({ log: wcs(11), ...opt });
      e.pastMinute();
      await e.logWc(); await tick(250);
      const asked = e.calls.review.length;
      if (why === "asked") assert.strictEqual(asked, 1, name + ": " + e.w.__lastReviewWhy);
      else { assert.strictEqual(asked, 0, name); if (why) assert.strictEqual(e.w.__lastReviewWhy, why, name); }
    }
  }

  // ---- 6. open days: counted once a day, on start and on coming back; kept on the phone ----
  {
    const e = await boot({ review: null });
    let s = e.saved();
    assert.strictEqual(s.days, 1); assert.strictEqual(s.lastDay, "2026-12-20"); assert.ok(Math.abs(s.first - T0) < 60000);
    assert.strictEqual(J(s.asks), "[]");
    Object.defineProperty(e.w.document, "visibilityState", { value: "visible", configurable: true });
    e.w.document.dispatchEvent(new e.w.Event("visibilitychange"));
    assert.strictEqual(e.saved().days, 1, "same day: not counted twice");
    e.clock.shift += DAY;
    e.w.document.dispatchEvent(new e.w.Event("visibilitychange"));
    s = e.saved();
    assert.strictEqual(s.days, 2); assert.strictEqual(s.lastDay, "2026-12-21");
    // coming back restarts the first minute
    const c = e.SR.context();
    assert.ok(c.now - c.launched < 60000, "the first minute starts again on resume");
    // nothing else is sent anywhere: only localStorage holds the counters
    assert.ok(!Object.keys(e.files).some((k) => /review/.test(k)), "no review file");
  }

  // ---- 7. sample data, the tour, a photo and an uncaught error ----
  {
    // Try Sample Tanks' water changes don't count toward 10
    const sample = wcs(9).map((it) => ({ ...it, description: J({ ...JSON.parse(it.description), sample: true }) }));
    const e = await boot({ log: sample });
    e.pastMinute(); await e.logWc(); await tick(250);
    assert.strictEqual(e.calls.review.length, 0, "1 real water change + 9 samples");
    // a sample tank's share isn't a happy moment
    const samp = await boot();
    samp.pastMinute();
    // put a sample tank into the phone's data through the store the app uses
    await samp.card()._hass.callService("todo", "add_item", { entity_id: "todo.fish_tanks", item: "Sample: Reef", description: J({ id: "s9", name: "Sample: Reef", sample: true }) });
    await tick(60);
    await samp.w.ARC.sharePng({ name: "x.png", base64: "AAAA", title: "Sample: Reef" }); await tick(250);
    assert.strictEqual(samp.calls.review.length, 0, "a sample tank's share");
    // the guided tour and the photo viewer are busy
    const e3 = await boot();
    e3.card()._state.coach = 0; assert.ok(e3.SR.busy(), "the tour"); e3.card()._state.coach = null;
    e3.card()._pv = { key: "t1" }; assert.ok(e3.SR.busy(), "a photo open"); e3.card()._pv = null;
    assert.ok(!e3.SR.busy());
    // an uncaught error stamps lastCrash
    e3.w.dispatchEvent(new e3.w.ErrorEvent("error", { message: "boom" }));
    assert.ok(Math.abs(e3.saved().lastCrash - Date.now()) < 60000, "lastCrash stamped");
    assert.ok(e3.SR.context().crashed);
  }

  console.log("test420 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
