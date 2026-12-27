// Phone-conditions layout sweep: every Siphon screen and sheet on a set of phones (small phone, tall phone, foldable folded,
// unfolded and landscape, 2x text, 50 tanks with long names, a first run with no tanks), with Android's system insets
// (status bar, gesture bar, Samsung taskbar, camera cutout) passed as MainActivity does (--sat/--sab/--sal/--sar).
// For each scene it saves a picture and checks: things drawn under a bar, tap targets under 48px or covered at their
// middle, text contrast (4.5:1, 3:1 large), a toast over a button, the overscroll background, the last button of a
// sheet above the bar; for a scene with a text box, the keyboard up (the WebView 45% shorter, as adjustResize does)
// and down again (the focused field stays on screen, the sheet doesn't jump); and Android Back closing only the top layer.
//   node scripts/phone-sweep.js [siphon] [out dir] [--phones=p360,fold344] [--scenes=tanks,edit-tank] [--dpr=2]
// (--toastshot also saves <scene>-toast.png with the toast showing; --eval=<js> prints that expression after each scroll: for debugging a check.)
// Writes <out>/<phone>/<nn>-<scene>[-end|-kb|-kbdown].png and <out>/report.json + report.md. Exit code 0 always
// (it's a report); `--strict` exits 1 when anything but contrast is found.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const S = require("./store-shots.js");
const args = process.argv.slice(2), flag = (k) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ""; };
const pos = args.filter((a) => !a.startsWith("--"));
const APP = pos[0] || "siphon";
const OUT = path.resolve(pos[1] || path.join(require("os").tmpdir(), "phone-sweep"));
if (APP !== "siphon") { console.error(`phone-sweep: only "siphon" has scenes so far (asked for ${APP})`); process.exit(2); }
const PAGE = fs.readFileSync(path.join(__dirname, "phone-sweep-page.js"), "utf8");
const PHONES = [
  { tag: "p360", width: 360, height: 740, t: 24, b: 24 },                      // small phone, gesture bar
  { tag: "p412", width: 412, height: 915, t: 48, b: 24 },                      // tall status bar (camera hole)
  { tag: "fold344", width: 344, height: 882, t: 36, b: 24 },                   // foldable, folded
  { tag: "unfold884", width: 884, height: 1104, t: 32, b: 70 },                // foldable, open, Samsung taskbar
  { tag: "land1104", width: 1104, height: 884, t: 32, b: 70, l: 48 },          // open, landscape, cutout on the left
  { tag: "text2x", width: 412, height: 915, t: 36, b: 24, text: 2 },           // 2x text
  { tag: "heavy360", width: 360, height: 740, t: 24, b: 70, heavy: true },     // 50 tanks, 40-letter names, taskbar
  { tag: "empty412", width: 412, height: 915, t: 36, b: 24, empty: true },     // first run
];
const ONLYP = (flag("phones") || "").split(",").filter(Boolean), ONLYS = (flag("scenes") || "").split(",").filter(Boolean);
const EMPTY_SCENES = ["tanks", "today", "money", "more", "add-tank", "pro-paywall", "restore-paste", "about-privacy"];

// a pretend Capacitor shell (as scripts/store-shots.js), keeping Android Back's listener so the sweep can press it
function shell() {
  try { localStorage.setItem("fishroom/pref.tipsSeen", "1"); localStorage.setItem("fishroom/pref.moneyTile", "small"); } catch (e) {}
  const files = {}; window.__files = files; window.__back = [];
  window.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; }, async writeFile({ path, data }) { files[path] = data; return { uri: "file:///" + path }; }, async stat({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { size: files[path].length }; }, async deleteFile({ path }) { delete files[path]; }, async readdir() { return { files: [] }; }, async mkdir() {} },
    Share: { async share() {} }, Browser: { async open() {}, async close() {} },
    App: { addListener(ev, f) { if (ev === "backButton") window.__back.push(f); return { remove() {} }; }, async getLaunchUrl() { return undefined; }, async minimizeApp() { window.__left = true; } },
    Clipboard: { async write() {} },
    SecureStoragePlugin: { async get() { throw new Error("Item with given key does not exist"); }, async set() { return { value: true }; }, async remove() { return { value: true }; } },
    CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
    StatusBar: { async setBackgroundColor() {}, async setStyle() {} },
  } };
}
const LONG = "Rainforest Blackwater Biotope Display Tank"; // (40+ letters)
function heavySteps() {
  const out = [];
  for (let i = 1; i <= 44; i++) out.push(["fish_tank_update", { add: true, tank: `${LONG.slice(0, 37)} ${String(i).padStart(2, "0")}`, changes: { group: "Fish", started: "2025-01-01", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, feedDays: 1, livestock: [] } }]);
  const t = `${LONG.slice(0, 37)} 01`;
  out.push(["fish_log", { tank: t, type: "added", what: "Pseudomugil Gertrudae Aru Ii Blue Eye Rainbow", count: 6, price: 30, date: "2026-12-01", extra: { cat: "Fish" } }]);
  for (let d = 1; d <= 28; d++) out.push(["fish_log", { tank: t, type: "wc", date: `2026-11-${String(d).padStart(2, "0")}`, extra: { pct: 25, note: "Gravel vacuumed under the driftwood and the long-named plants" } }]);
  return out;
}
async function boot(browser, ph) {
  const ctx = await browser.newContext({ viewport: { width: ph.width, height: ph.height }, deviceScaleFactor: Number(flag("dpr")) || 1, hasTouch: true, isMobile: true, timezoneId: S.TZ, colorScheme: "dark", locale: "en-US" });
  await ctx.addInitScript(shell);
  const page = await ctx.newPage();
  const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  await page.clock.install({ time: new Date(S.NOW) });
  await page.goto(URL);
  await page.waitForFunction(() => { const c = document.querySelector("fish-room-card"); return c && c._hass && c.shadowRoot; }, null, { timeout: 15000 });
  const list = ph.empty ? [] : S.steps().concat(ph.heavy ? heavySteps() : []);
  const bad = await page.evaluate(async (list) => {
    const c = document.querySelector("fish-room-card"), bad = [];
    for (const [service, data] of list) { const r = await c._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }); if (!r || !r.response || r.response.ok === false) bad.push(service + " " + JSON.stringify(data).slice(0, 60)); }
    return bad;
  }, list);
  if (bad.length) console.error(`${ph.tag}: seeding: ${bad.slice(0, 3).join("; ")}`);
  await page.evaluate((ph) => {
    const s = document.documentElement.style; s.setProperty("--sat", ph.t + "px"); s.setProperty("--sab", ph.b + "px"); s.setProperty("--sal", (ph.l || 0) + "px"); s.setProperty("--sar", (ph.r || 0) + "px");
    window.__siphonInsets = { t: ph.t, b: ph.b, l: ph.l || 0, r: ph.r || 0 };
    if (ph.text) { s.webkitTextSizeAdjust = ph.text * 100 + "%"; s.textSizeAdjust = ph.text * 100 + "%"; }
    window.dispatchEvent(new Event("siphon-insets")); window.dispatchEvent(new Event("resize"));
  }, ph);
  await page.waitForTimeout(800);
  await page.addScriptTag({ content: PAGE });
  return { ctx, page, errs };
}
// a picture of the screen with the bars drawn on it (so a picture shows what the phone would cover)
async function shot(page, ph, file, kb) {
  await page.evaluate(({ ph, kb }) => {
    let o = document.getElementById("__bars"); if (!o) { o = document.createElement("div"); o.id = "__bars"; document.documentElement.appendChild(o); }
    const b = kb ? 0 : ph.b, band = (css) => `<div style="position:fixed;${css};background:rgba(255,0,200,.35);pointer-events:none;z-index:2147483647"></div>`;
    o.innerHTML = band(`left:0;right:0;top:0;height:${ph.t}px`) + (b ? band(`left:0;right:0;bottom:0;height:${b}px`) : "") + (ph.l ? band(`left:0;top:0;bottom:0;width:${ph.l}px`) : "") + (ph.r ? band(`right:0;top:0;bottom:0;width:${ph.r}px`) : "");
  }, { ph, kb });
  await page.screenshot({ path: file });
  await page.evaluate(() => { const o = document.getElementById("__bars"); if (o) o.remove(); });
}
let URL = "";
(async () => {
  const srv = await S.serve(); URL = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  const report = {};
  try {
    for (const ph of PHONES.filter((p) => !ONLYP.length || ONLYP.includes(p.tag))) {
      const dir = path.join(OUT, ph.tag); fs.mkdirSync(dir, { recursive: true });
      const { ctx, page, errs } = await boot(browser, ph);
      const ins = { t: ph.t, b: ph.b, l: ph.l || 0, r: ph.r || 0 };
      let names = await page.evaluate(() => window.__PS.names);
      if (ph.empty) names = names.filter((n) => EMPTY_SCENES.includes(n));
      if (ONLYS.length) names = names.filter((n) => ONLYS.includes(n));
      // the first run's welcome, as it shows before anything is tapped
      if (ph.empty && (!ONLYS.length || ONLYS.includes("welcome"))) {
        await shot(page, ph, path.join(dir, "00-welcome.png"));
        report[`${ph.tag}/welcome`] = await page.evaluate((o) => window.__PS.audit(o), ins);
      }
      for (let n = 0; n < names.length; n++) {
        const name = names[n], base = path.join(dir, `${String(n + 1).padStart(2, "0")}-${name}`), found = [];
        const note = (cond, list) => list.forEach((x) => found.push({ ...x, when: cond }));
        const r = await page.evaluate((n) => window.__PS.run(n), name);
        if (r.error) { report[`${ph.tag}/${name}`] = [{ kind: "setup", msg: r.error, when: "" }]; continue; }
        await shot(page, ph, base + ".png");
        note("top", await page.evaluate((o) => window.__PS.audit(o), ins));
        for (const where of ["mid", "end"]) { await page.evaluate((w) => window.__PS.scrollAt(w), where); await page.waitForTimeout(150); if (flag("eval")) console.log(name, where, JSON.stringify(await page.evaluate(flag("eval"))));  note(where, await page.evaluate((o) => window.__PS.audit(o), ins)); }
        await shot(page, ph, base + "-end.png");
        // a toast showing over the sheet's end
        await page.evaluate(() => window.__PS.toast()); await page.waitForTimeout(350);
        if (args.includes("--toastshot")) await shot(page, ph, base + "-toast.png"); // (a picture with the toast showing, for design audits)
        note("toast", (await page.evaluate((o) => window.__PS.audit({ ...o, toast: true }), ins)).filter((x) => x.kind === "toast"));
        await page.evaluate(() => document.getElementById("toast").classList.add("hidden"));
        await page.evaluate(() => window.__PS.scrollAt("top"));
        // the keyboard: up, then down with the field still focused
        const fsel = await page.evaluate((n) => window.__PS.field(n), name);
        if (fsel) {
          let g0 = null;
          try {
            await page.evaluate((s) => window.__PS.focus(s), fsel); await page.waitForTimeout(300);
            g0 = await page.evaluate(() => window.__PS.geom());
            await page.setViewportSize({ width: ph.width, height: Math.round(ph.height * 0.55) });
            await page.evaluate(() => { document.documentElement.style.setProperty("--sab", "0px"); window.dispatchEvent(new Event("siphon-insets")); });
            await page.waitForTimeout(400);
            await page.evaluate(() => window.__PS.keepFocused()); await page.waitForTimeout(200); // (what Android's WebView does when the keyboard opens)
            await shot(page, ph, base + "-kb.png", true);
            note("keyboard up", (await page.evaluate((o) => window.__PS.audit(o), { ...ins, b: 0, kb: true })).filter((x) => x.kind !== "contrast"));
            await page.setViewportSize({ width: ph.width, height: ph.height });
            await page.evaluate((b) => { document.documentElement.style.setProperty("--sab", b + "px"); window.dispatchEvent(new Event("siphon-insets")); }, ph.b);
            await page.waitForTimeout(500);
            await shot(page, ph, base + "-kbdown.png");
            note("keyboard down", (await page.evaluate((o) => window.__PS.audit(o), { ...ins, kb: true })).filter((x) => x.kind !== "contrast"));
            const g1 = await page.evaluate(() => window.__PS.geom());
            if (g0 && g1 && g0.who === g1.who && g0.h < ph.height * 0.9 && Math.abs(g0.top - g1.top) > 40 && Math.abs(g0.h - g1.h) < 40) found.push({ kind: "keyboard", msg: `the sheet moved from ${g0.top}px to ${g1.top}px after the keyboard closed (${g0.who})`, when: "keyboard down" });
            await page.evaluate(() => window.__PS.blur());
          } catch (e) { found.push({ kind: "setup", msg: "keyboard: " + e.message.split("\n")[0], when: "" }); await page.setViewportSize({ width: ph.width, height: ph.height }); }
        }
        // Android Back closes the top layer only
        const l0 = await page.evaluate(() => window.__PS.layers());
        if (l0.length) {
          await page.evaluate(() => { window.__left = false; (window.__back || []).forEach((f) => f()); }); await page.waitForTimeout(600);
          const l1 = await page.evaluate(() => window.__PS.layers()), left = await page.evaluate(() => window.__left);
          if (left) found.push({ kind: "back", msg: `Back left the app with ${l0.join(" > ")} open`, when: "back" });
          else if (l1.length >= l0.length && l1.join() === l0.join()) { const said = await page.evaluate(() => { const t = document.getElementById("toast"); return t && !t.classList.contains("hidden") ? t.textContent.trim() : ""; }); if (!said) found.push({ kind: "back", msg: `Back did nothing (${l0.join(" > ")})`, when: "back" }); }
          else if (l1.length < l0.length - 1) found.push({ kind: "back", msg: `Back closed ${l0.length - l1.length} layers at once (${l0.join(" > ")} → ${l1.join(" > ") || "nothing"})`, when: "back" });
        }
        const u = {}; report[`${ph.tag}/${name}`] = found.filter((x) => { const k = x.kind + x.msg; if (u[k]) return false; u[k] = 1; return true; });
        process.stdout.write(".");
      }
      if (errs.length) report[`${ph.tag}/page errors`] = errs.slice(0, 10).map((m) => ({ kind: "error", msg: m, when: "" }));
      await ctx.close();
      console.log(` ${ph.tag} done`);
    }
  } finally { await browser.close(); srv.close(); }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 1));
  const kinds = {}; const md = ["# Phone sweep: " + APP, ""];
  for (const [k, list] of Object.entries(report)) { if (!list.length) continue; md.push(`## ${k}`); list.forEach((x) => { kinds[x.kind] = (kinds[x.kind] || 0) + 1; md.push(`- **${x.kind}**${x.when ? ` (${x.when})` : ""}: ${x.msg}`); }); md.push(""); }
  md.splice(1, 0, "Totals: " + (Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(", ") || "nothing found"));
  fs.writeFileSync(path.join(OUT, "report.md"), md.join("\n"));
  console.log(md[1] + `\nreport: ${path.join(OUT, "report.md")}`);
  if (args.includes("--strict") && Object.keys(kinds).some((k) => k !== "contrast")) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
