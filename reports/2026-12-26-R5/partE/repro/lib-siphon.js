// D3 harness: the Siphon app (app/www/index.html + its scripts, the app layout, Away Dates, Cycling, Sitter, Habits) in
// jsdom with a fixed phone clock, the phone's files in memory, Siphon Pro on, Phone Reminders on (the native plan captured).
// Based on test/app-boot.js and test/test311.js. REPO = the checkout (default /root/w/r5wE); copied from reports/2026-12-26-D3/repro (R5 part E). The time zone is the process's TZ.
const fs = require("fs");
const path = require("path");
const ROOT = process.env.REPO || "/root/w/r5wE";
const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
const EXTRA = ["app/www/habits.js", "app/www/sitter.js", "app/www/sitter-siphon.js", "app/www/away.js", "app/www/cycling.js"];
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function boot({ files = {}, now, pro = true, remTime = "09:00", remOn = true } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  // R5 part E: MAINT='{"days":[1],"mode":"closest"}' starts the phone with that Maintenance Days setting
  if (process.env.MAINT && !("fishroom/maintdays.json" in files)) files["fishroom/maintdays.json"] = process.env.MAINT;
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  let shift = fixed - t0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  if (remOn) w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: remTime }));
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const st = { plans: [] };
  const nextOf = (p) => { const a = (p.days || []).filter((d) => p.pro && d.remind).map((d) => d.at).sort((x, y) => x - y); return a[0] || 0; };
  const LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() { return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; } };
  const SiphonReminders = { async set({ plan }) { const p = JSON.parse(plan); st.plans.push(p); return { ok: true, enabled: true, exact: false, next: nextOf(p) }; }, async status() { return { ok: true, enabled: true, next: nextOf(st.plans[st.plans.length - 1] || {}) }; }, async openSettings() { return { ok: true }; }, async test() { return { ok: true }; }, addListener() { return { remove() {} }; } };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: {}, Browser: {}, LocalNotifications, SiphonReminders,
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() {}, async exitApp() {} },
    CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  const list = ["cards/shared.js", "cards/calculators.js", "cards/applayout.js", "cards/animal-room-cards.js", "app/www/species-data.js", "app/www/species.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", ...EXTRA, "app/www/app.js"];
  for (const f of list) if (fs.existsSync(path.join(ROOT, f))) w.eval(read(f));
  await tick(250);
  w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
  const h = {
    w, files, st, card, send, sq, tick,
    R: (sel) => card().shadowRoot.querySelector(sel), RA: (sel) => [...card().shadowRoot.querySelectorAll(sel)],
    recs: (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]").map((x) => ({ ...x, d: JSON.parse(x.description || "{}") })),
    toast: () => (w.document.getElementById("toasttext") || {}).textContent || "",
    render: async () => { card()._render(); await tick(); },
    // the plan the app hands the native reminders now (the reminder time box's change runs remApply)
    plan: async () => { const n = st.plans.length; const el = w.document.getElementById("remtime"); el.value = remTime; el.dispatchEvent(new w.Event("change")); for (let i = 0; i < 50 && st.plans.length === n; i++) await tick(40); return st.plans[st.plans.length - 1]; },
    todayText: async () => { card().appTab("today"); await tick(60); return sq(card().shadowRoot.getElementById("today") ? card().shadowRoot.getElementById("today").textContent : ""); },
    tanksText: async () => { card().appTab("tanks"); await tick(60); return sq(card().shadowRoot.textContent); },
    setNow: async (when) => { shift = new RD(when).getTime() - RD.now(); card()._render(); await tick(60); },
  };
  return h;
}
// tanks and logs through the app's own scripts
async function seed(h, { gear = true } = {}) {
  const ok = (r) => { if (!r || r.ok === false) throw new Error(J(r)); return r; };
  const tank = (name, changes) => h.send("fish_tank_update", { add: true, tank: name, changes });
  ok(await tank("Black Rose", { group: "Fish", started: "2025-03-15", size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", testDays: 7, livestock: [], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] }));
  ok(await tank("Murder Bowl", { group: "Invert", started: "2026-01-12", size: "29 gal", wcDays: 10, livestock: [], equipmentList: [{ name: "HOB Filter", kind: "hob", every: 30 }] }));
  ok(await tank("Lotl Lounge", { group: "Amphibian", size: "40 gal", wcDays: 7, feedDays: 2, food: "Axolotl Pellets", livestock: [] }));
  await h.tick(60);
}
module.exports = { boot, seed, rec, tick, read, ROOT, J };
