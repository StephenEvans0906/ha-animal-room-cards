// The three apps the simulation harness can run, each started exactly as its store-shot script starts it (the build,
// the local server and openApp are those scripts' own exports), plus how a seed file's collection is written through
// the app's own logic. docs/playbook/sim-harness.md says how a persona uses all this.
"use strict";
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..", "..");

const cfgOf = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
// the store's prices for the stand-in billing (Corkbark's and Leaflitter's from their store-shot stubs; Siphon has no stub there)
const PRICES = {
  reptile: { lifetime: ["$69.99", 69.99], monthly: ["$3.99", 3.99], yearly: ["$29.99", 29.99] },
  isopod: { lifetime: ["$44.99", 44.99], monthly: ["$2.99", 2.99], yearly: ["$19.99", 19.99] },
  siphon: { lifetime: ["$39.99", 39.99], monthly: ["$2.99", 2.99], yearly: ["$19.99", 19.99] },
};
function products(app) {
  const p = app === "siphon" ? { lifetime: "siphon_pro", sub: "siphon_pro_sub", iosMonthly: "siphon_pro_monthly", iosYearly: "siphon_pro_yearly" }
    : cfgOf(`apps/${app}/app.config.json`).products;
  const pr = PRICES[app], prices = { [p.lifetime]: pr.lifetime, [p.sub]: pr.monthly, [p.iosMonthly]: pr.monthly, [p.iosYearly]: pr.yearly, monthly: pr.monthly, yearly: pr.yearly };
  return { ids: { lifetime: p.lifetime, sub: p.sub, iosMonthly: p.iosMonthly, iosYearly: p.iosYearly }, prices };
}

// the iPhone's safe areas, as the store-shot scripts give them
const IOS_INSETS = { top: 62, bottom: 34 };
const NAMES = { reptile: "Corkbark", isopod: "Leaflitter", siphon: "Siphon" };
const ALIAS = { reptile: "reptile", corkbark: "reptile", isopod: "isopod", leaflitter: "isopod", siphon: "siphon", fish: "siphon" };

// ---------- each app: build + serve (once per session), open (a new phone), ready, seed ----------
const ADAPTERS = {
  reptile: {
    tz: "America/Phoenix",
    async build(flavour) {
      const V = require("../reptile-store-shots-v2.js");
      const b = V.buildWww(flavour === "ios" ? "ios" : "play"); const srv = await V.serve(b.www);
      return { url: `http://127.0.0.1:${srv.address().port}/index.html`, close: () => { srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); } };
    },
    // (openApp seeds the store-shot collection; the session wipes it unless the start is "store")
    open: (browser, url, o) => require("../reptile-store-shots-v2.js").openApp(browser, url, { vw: o.view.width, vh: o.view.height, dpr: o.dpr, store: o.flavour === "ios" ? "ios" : "play", owned: false }),
    ready: (page) => page.waitForFunction(() => !!(window.__reptile && window.__reptile.db && document.querySelector(".nav, #app")), null, { timeout: 15000 }),
  },
  isopod: {
    tz: "America/Phoenix",
    async build(flavour) {
      const V = require("../isopod-store-shots-v2.js");
      const b = V.buildWww(flavour === "ios" ? "ios" : "play"); const srv = await V.serve(b.www);
      return { url: `http://127.0.0.1:${srv.address().port}/index.html`, close: () => { srv.close(); fs.rmSync(b.tmp, { recursive: true, force: true }); } };
    },
    open: (browser, url, o) => require("../isopod-store-shots-v2.js").openApp(browser, url, { view: o.view, dpr: o.dpr, ios: o.flavour === "ios", ipad: false }, { owned: false }),
    ready: (page) => page.waitForFunction(() => { const c = document.querySelector("isopod-room-card"); return !!(window.IsoApp && c && c.shadowRoot && c.shadowRoot.childElementCount); }, null, { timeout: 15000 }),
  },
  siphon: {
    tz: "America/Chicago",
    async build() {
      const S = require("../store-shots.js");
      const srv = await S.serve();
      return { url: `http://127.0.0.1:${srv.address().port}/`, close: () => srv.close() };
    },
    // (scripts/store-shots-v2.js opens it through store-shots.js's openApp, with ios.js turned on for the iPhone build; the
    // session's own first script does that here, and build.json is stamped as a store build so Pro comes from the store)
    open: (browser, url, o) => require("../store-shots.js").openApp(browser, url, { view: o.view, dpr: o.dpr, init: o.preInit, seed: o.start === "store", photos: o.start === "store" }),
    ready: (page) => page.waitForFunction(() => { const c = document.querySelector("fish-room-card"); return !!(c && c._hass && c.shadowRoot); }, null, { timeout: 15000 }),
  },
};

// ---------- seeds: a JSON collection written through the app's own logic, dated back from the simulated "now" ----------
// Every "daysAgo" counts back from the session's start time. Unknown keys on an animal / colony / tank go straight into
// the app's own record (so any field the app knows can be set). docs/playbook/sim-harness.md has the format.
async function seed(app, page, data) {
  // ("@ago:N" anywhere in the file: the date N days before the start, YYYY-MM-DD on the phone's calendar)
  const ns = [...new Set((JSON.stringify(data).match(/"@ago:\d+"/g) || []).map((x) => +x.slice(6, -1)))];
  if (ns.length) {
    const map = await page.evaluate((ns) => Object.fromEntries(ns.map((n) => { const x = new Date(Date.now() - n * 864e5); return [n, `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`]; })), ns);
    data = JSON.parse(JSON.stringify(data).replace(/"@ago:(\d+)"/g, (m, n) => JSON.stringify(map[n])));
  }
  if (app === "reptile") return seedReptile(page, data);
  if (app === "isopod") return seedIsopod(page, data);
  return seedSiphon(page, data);
}

async function seedReptile(page, data) {
  const r = await page.evaluate((data) => {
    const L = window.ReptileLogic, db = window.__reptile.db, NOW = Date.now(); let t = 0;
    const ymd = (ms) => { const x = new Date(ms); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
    const d = (n) => ymd(NOW - n * 864e5), noon = (n) => { const x = new Date(NOW - n * 864e5); x.setHours(12, 0, 0, 0); return Math.min(x.getTime(), NOW - 1000); };
    const bad = [];
    for (const f of data.freezer || []) {
      const id = f.id || f.name.toLowerCase().replace(/[^a-z0-9]+/g, "_");
      db.lists.freezer.push({ uid: "f" + id, summary: f.name, status: "needs_action", description: JSON.stringify({ id, name: f.name, low: f.low || 2, grams: f.grams || 0 }) });
    }
    const logs = [];
    for (const a0 of data.animals || []) {
      const { name, acquiredDaysAgo = 365, lastFedDaysAgo, lastShedDaysAgo, weights, ...ch } = a0;
      ch.acquired = d(acquiredDaysAgo);
      const p = L.update(db.forLogic(), { animal: name, add: true, changes: ch }, noon(acquiredDaysAgo) + (++t % 1000));
      if (!p.result.ok) { bad.push(name + ": " + p.result.error); continue; }
      db.apply(p);
      if (lastFedDaysAgo != null) logs.push({ daysAgo: lastFedDaysAgo, type: "feed", animal: name, prey: ch.prey });
      if (lastShedDaysAgo != null) logs.push({ daysAgo: lastShedDaysAgo, type: "shed", animal: name, quality: "clean" });
      for (const w of weights || []) logs.push({ daysAgo: w.daysAgo, type: "weight", animal: name, grams: w.grams });
    }
    logs.push(...(data.log || []));
    logs.sort((a, b) => b.daysAgo - a.daysAgo);
    for (const { daysAgo, ...x } of logs) {
      const p = L.log(db.forLogic(), { source: "app", ...x, date: d(daysAgo) }, noon(daysAgo) + (++t % 1000));
      if (!p.result.ok) { bad.push(JSON.stringify(x) + ": " + p.result.error); continue; }
      p.adds.forEach((a) => { const e = JSON.parse(a.description); e.id = "app-sim" + (++t); a.description = JSON.stringify(e); });
      db.apply(p);
    }
    db.save();
    return { bad, animals: db.lists.animals.length, log: db.lists.log.length };
  }, data);
  return r;
}

async function seedIsopod(page, data) {
  const now = await page.evaluate(() => Date.now());
  await page.evaluate(async () => { const G = ARC.ISOGUIDE; for (let i = 0; i < 60 && !G.ensure(); i++) await new Promise((r) => setTimeout(r, 100)); if (!G.ensure()) throw new Error("the species guide didn't load"); });
  const steps = [], bad = [];
  for (const c of data.colonies || []) {
    const { species, count = "20", guideId, addedDaysAgo = 120, lastFedDaysAgo, lastCountDaysAgo, lastCount, ...rest } = c;
    steps.push([addedDaysAgo, "isopod_add", { species, count: String(count), gid: guideId, ...rest }]);
    if (lastFedDaysAgo != null) steps.push([lastFedDaysAgo, "isopod_log", { species, event: "Misted & Fed" }]);
    if (lastCountDaysAgo != null) steps.push([lastCountDaysAgo, "isopod_log", { species, event: "Count Update", quantity: String(lastCount || count) }]);
  }
  for (const { daysAgo, ...x } of data.log || []) steps.push([daysAgo, "isopod_log", x]);
  steps.sort((a, b) => b[0] - a[0] || (a[1] === "isopod_add" ? -1 : 1));
  let k = 0;
  // (each entry is made with the page clock on its own day, as apps/isopod/store/make-store.js makes its colonies)
  for (const [ago, s, d] of steps) {
    const at = new Date(now - ago * 864e5); at.setHours(10, 0, 0, 0);
    await page.clock.setSystemTime(new Date(Math.min(at.getTime() + ++k * 60e3, now - 1000)));
    let sd = d;
    if (s === "isopod_add") {
      const g = d.gid ? await page.evaluate((id) => { const G = ARC.ISOGUIDE, e = G.byId(id); return e ? { guide: e.id, tgt: G.targets(e), care: G.careCard(e) } : null; }, d.gid) : {};
      if (!g) { bad.push("no guide entry " + d.gid); continue; }
      const { gid, ...rest } = d; void gid; sd = { ...rest, ...g };
    } else { const x = new Date(now - ago * 864e5); sd = { ...d, date: `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}` }; }
    const r = await page.evaluate(async ([s, d]) => { const r = await IsoApp.local.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: s, service_data: d }); return r && r.ok === false ? String(r.error) : ""; }, [s, sd]);
    if (r) bad.push(`${s} ${JSON.stringify(d).slice(0, 80)}: ${r}`);
  }
  await page.clock.setSystemTime(new Date(now));
  const n = await page.evaluate(() => { try { return JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /tanks|isopods/.test(k))) || "[]").length; } catch (e) { return null; } });
  return { bad, steps: steps.length, colonies: n };
}

async function seedSiphon(page, data) {
  const now = await page.evaluate(() => Date.now());
  const day = (n) => { const x = new Date(now - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const steps = [];
  for (const t of data.tanks || []) {
    const { name, startedDaysAgo = 200, livestock = [], plants = [], tests = [], lastWcDaysAgo, lastFedDaysAgo, ...ch } = t;
    steps.push([startedDaysAgo + 0.5, "fish_tank_update", { add: true, tank: name, changes: { started: day(startedDaysAgo), livestock: [], ...ch } }]);
    for (const l of livestock) steps.push([l.daysAgo ?? startedDaysAgo, "fish_log", { tank: name, type: "added", what: l.what, count: l.count || 1, price: l.price || 0, date: day(l.daysAgo ?? startedDaysAgo), extra: { cat: l.cat || "Fish" } }]);
    for (const p of plants) steps.push([p.daysAgo ?? startedDaysAgo, "fish_log", { tank: name, type: "added", what: p.what, count: p.count || 1, price: p.price || 0, date: day(p.daysAgo ?? startedDaysAgo), extra: { cat: "Plants" } }]);
    for (const x of tests) { const { daysAgo, ...p } = x; steps.push([daysAgo, "fish_log", { tank: name, type: "test", date: day(daysAgo), extra: p }]); }
    if (lastWcDaysAgo != null) steps.push([lastWcDaysAgo, "fish_log", { tank: name, type: "wc", pct: 30, date: day(lastWcDaysAgo) }]);
    if (lastFedDaysAgo != null) steps.push([lastFedDaysAgo, "fish_log", { tank: name, type: "feed", date: day(lastFedDaysAgo) }]);
  }
  for (const { daysAgo, tank, ...x } of data.log || []) steps.push([daysAgo, "fish_log", { tank, ...x, date: day(daysAgo) }]);
  for (const s of data.steps || []) steps.push([s.daysAgo || 0, s.service, s.data]);
  steps.sort((a, b) => b[0] - a[0]);
  const bad = await page.evaluate(async (list) => {
    const c = document.querySelector("fish-room-card"), bad = [];
    for (const [, service, data] of list) {
      const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true });
      if (!r || !r.response || r.response.ok === false) bad.push(`${service} ${JSON.stringify(data).slice(0, 80)}: ${JSON.stringify(r && r.response)}`);
    }
    return bad;
  }, steps);
  return { bad, steps: steps.length, tanks: (data.tanks || []).length };
}

module.exports = { ADAPTERS, ALIAS, NAMES, IOS_INSETS, products, seed, ROOT };
