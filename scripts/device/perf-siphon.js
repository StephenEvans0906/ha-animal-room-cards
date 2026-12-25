// Speed with lots of data (docs/playbook/device-checks.md): Siphon with 60 tanks and two years of logs (~10 entries a
// day across the room, ~7,300 entries), on a cheap phone imitated by CPU throttling (CDP Emulation.setCPUThrottlingRate).
// Times: first screen, opening a tank, Today, Money, typing in a search, saving a log entry, a backup export.
//   node scripts/device/perf-siphon.js [--rate=6] [--days=730] [--tanks=60] [--json=out.json]
// Exit 1 when a step takes over --limit ms (default 1500 at rate 6: about a second on a cheap phone, plus margin).
const { chromium } = require("playwright");
const fs = require("fs");
const S = require("../store-shots.js");
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const RATE = +arg("rate", 6), DAYS = +arg("days", 730), TANKS = +arg("tanks", 60), LIMIT = +arg("limit", 1500);

// the seed: the store shots' six tanks and their entries, made into TANKS tanks and DAYS days of entries
async function seed(browser, url) {
  const h = await S.openApp(browser, url, { photos: false });
  const f = await h.page.evaluate(() => window.__files);
  await h.ctx.close();
  const tanks = JSON.parse(f["fishroom/tanks.json"]), log = JSON.parse(f["fishroom/log.json"]);
  const D = (it) => JSON.parse(it.description);
  const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  const outT = [], ids = [];
  for (let i = 0; i < TANKS; i++) {
    const src = tanks[i % tanks.length], name = i < tanks.length ? src.summary : `${src.summary} ${Math.floor(i / tanks.length) + 1}`;
    const d = D(src); const oldId = slug(src.summary), id = slug(name);
    const desc = JSON.stringify(d).split(`"${oldId}"`).join(`"${id}"`).split(`r-${oldId}-`).join(`r-${id}-`);
    outT.push({ ...src, uid: `seed-t-${i}`, summary: name, description: desc }); ids.push({ id, name, oldId });
  }
  // entry kinds people log every day: water changes, tests, feeds, notes (copied from a real entry of that kind)
  const kinds = ["wc", "test", "feed", "note", "filter", "dose"].map((k) => log.find((x) => D(x).type === k)).filter(Boolean);
  const outL = [], end = new Date(S.NOW); let n = 0;
  for (let back = DAYS; back >= 1; back--) {
    const day = new Date(end); day.setDate(day.getDate() - back);
    const ds = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    for (let j = 0; j < 10; j++) {
      const t = ids[(back * 7 + j * 13) % ids.length], k = kinds[(back + j) % kinds.length], d = D(k);
      const sk = day.getTime() + 36e6 + j * 1000;
      const oldT = d.tankId;
      let desc = JSON.stringify({ ...d, id: `seed-${n}`, date: ds, sortKey: sk, ts: sk, updated: sk });
      if (oldT) desc = desc.split(`"${oldT}"`).join(`"${t.id}"`);
      outL.push({ uid: `seed-l-${n++}`, summary: `${ds} · ${t.name} · ${k.summary.split(" · ").slice(2).join(" · ")}`, status: "needs_action", description: desc });
    }
  }
  return { ...f, "fishroom/tanks.json": JSON.stringify(outT), "fishroom/log.json": JSON.stringify(log.concat(outL)), "fishroom/tanks.json.new": undefined, "fishroom/log.json.new": undefined };
}

(async () => {
  const srv = await S.serve(), url = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const out = { app: "Siphon", rate: RATE, tanks: TANKS, days: DAYS, steps: {} };
  try {
    const files = await seed(browser, url);
    for (const k of Object.keys(files)) if (files[k] === undefined) delete files[k];
    out.entries = JSON.parse(files["fishroom/log.json"]).length;
    out.mb = +(Object.values(files).reduce((s, v) => s + v.length, 0) / 1e6).toFixed(1);
    const ctx = await browser.newContext({ viewport: { width: 412, height: 860 }, isMobile: true, hasTouch: true, timezoneId: S.TZ, locale: "en-US", colorScheme: "dark" });
    await ctx.addInitScript((seedFiles) => {
      try { localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
      const files = Object.assign({}, seedFiles); window.__files = files;
      window.Capacitor = { isNativePlatform: () => true, Plugins: {
        Filesystem: { async readFile({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; }, async writeFile({ path, data }) { files[path] = data; return { uri: "file:///" + path }; }, async stat({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { size: files[path].length }; }, async deleteFile({ path }) { delete files[path]; }, async rename({ from, to }) { files[to] = files[from]; delete files[from]; }, async mkdir() {}, async readdir() { return { files: [] }; } },
        Share: { async share() { window.__shared = (window.__shared || 0) + 1; } }, Browser: { async open() {}, async close() {} },
        App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return undefined; } }, Clipboard: { async write() {} },
        LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
      } };
    }, files);
    const page = await ctx.newPage();
    const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: RATE });
    await page.clock.install({ time: new Date(S.NOW) });
    const R = (sel) => page.locator("fish-room-card").locator(sel);
    const time = async (name, fn) => { const t0 = Date.now(); await fn(); out.steps[name] = Date.now() - t0; };
    // PROFILE=first: where the first screen's time goes; PROFILE=1: the save's
    if (process.env.PROFILE === "first") { await cdp.send("Profiler.enable"); await cdp.send("Profiler.setSamplingInterval", { interval: 200 }); await cdp.send("Profiler.start"); }
    await time("first screen (60 tanks listed)", async () => {
      await page.goto(url);
      await page.waitForFunction((n) => { const c = document.querySelector("fish-room-card"); return c && c.shadowRoot && c.shadowRoot.querySelectorAll("[data-open]").length >= n; }, Math.min(TANKS, 20), { timeout: 60000, polling: 50 });
    });
    if (process.env.PROFILE === "first") await report();
    await page.waitForTimeout(1500);
    out.heapMB = +((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6).toFixed(1);
    await time("open a tank", async () => { await R("[data-open]").first().click(); await R("#tt-overview").waitFor({ timeout: 30000 }); });
    await time("tank's Log tab", async () => { await R("#tt-log").click(); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); });
    await page.waitForTimeout(500);
    await page.keyboard.press("Escape"); await page.waitForTimeout(400);
    await time("Today tab", async () => { await page.click("#nav_today"); await page.waitForFunction(() => document.querySelector("#nav_today").getAttribute("aria-selected") === "true"); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); });
    await time("Money tab", async () => { await page.click("#nav_money"); await page.waitForFunction(() => document.querySelector("#nav_money").getAttribute("aria-selected") === "true"); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); });
    // typing in Money's Transactions search, when there is one (a keystroke's wait until the next frame)
    const search = R('input[type="search"], input[placeholder*="Search"]').first();
    if (await search.count()) {
      await time("type 'filter' in a search", async () => { await search.click(); for (const ch of "filter") { await page.keyboard.type(ch); } await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); });
    } else out.steps["type in a search"] = "no search box on the first Money screen";
    await time("Tanks tab", async () => { await page.click("#nav_tanks"); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); });
    // save an entry through the app's own script (what Log It's Save calls), until it is on screen and saved
    if (process.env.PROFILE && process.env.PROFILE !== "first") { await cdp.send("Profiler.enable"); await cdp.send("Profiler.start"); }
    await time("save a log entry", async () => {
      await page.evaluate(async () => { const c = document.querySelector("fish-room-card"); await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "Planted Community", type: "wc", date: "2026-12-20", extra: { pct: 30 } }, return_response: true }); });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    });
    if (process.env.PROFILE && process.env.PROFILE !== "first") await report();
    async function report() {
      const { profile } = await cdp.send("Profiler.stop"); const self = {};
      const dt = profile.timeDeltas; const byId = Object.fromEntries(profile.nodes.map((n) => [n.id, n]));
      profile.samples.forEach((id, i) => { const n = byId[id], k = `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber + 1}`; self[k] = (self[k] || 0) + (dt[i] || 0) / 1000; });
      console.error(Object.entries(self).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`).join("\n"));
      // inclusive time (the function and what it called), once per function on a stack: where the save's time goes
      const selfN = {}; profile.samples.forEach((id, i) => { selfN[id] = (selfN[id] || 0) + (dt[i] || 0) / 1000; });
      const parent = {}; profile.nodes.forEach((n) => (n.children || []).forEach((c) => { parent[c] = n.id; }));
      const key = (n) => `${n.callFrame.functionName || "(anon)"} ${n.callFrame.url.split("/").pop()}:${n.callFrame.lineNumber + 1}`;
      const incl = {};
      for (const [id, t] of Object.entries(selfN)) { const seen = new Set(); for (let x = +id; x != null; x = parent[x]) { const k = key(byId[x]); if (!seen.has(k)) { seen.add(k); incl[k] = (incl[k] || 0) + t; } } }
      console.error("-- inclusive --\n" + Object.entries(incl).filter(([k]) => !/^\(root\)|^\(program\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${v.toFixed(0).padStart(6)} ms  ${k}`).join("\n"));
    }
    await time("backup export", async () => {
      await page.evaluate(async () => { const c = document.querySelector("fish-room-card"); const r = c._exportData ? c._exportData("backup") : null; window.__exp = r && r.text ? r.text.length : 0; });
    });
    out.exportMB = +((await page.evaluate(() => window.__exp)) / 1e6).toFixed(1);
    out.heapAfterMB = +((await cdp.send("Runtime.getHeapUsage")).usedSize / 1e6).toFixed(1);
    out.errors = errs.slice(0, 5);
  } finally { await browser.close(); srv.close(); }
  console.log(JSON.stringify(out, null, 1));
  if (arg("json")) fs.writeFileSync(arg("json"), JSON.stringify(out, null, 1));
  const slow = Object.entries(out.steps).filter(([, v]) => typeof v === "number" && v > LIMIT);
  if (slow.length) { console.error("slow: " + slow.map(([k, v]) => `${k} ${v} ms`).join(", ")); process.exit(1); }
})().catch((e) => { console.error(e); process.exit(2); });
