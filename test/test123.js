// Home screen widget (test123): the app writes widget/widget.json (14 days from dueSchedule, the Pro flag, the last
// date it covers) and asks the native SiphonWidget plugin to redraw, after a change. The Android side
// (SiphonWidget.java) is checked here only for the pieces it relies on: the file name, the fields it reads, the
// receiver in the manifest and the plugin registered before the bridge starts.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;

(async () => {
  const files = {};
  const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
  // a water change 10 days ago on a 7-day schedule: overdue today
  const ago = new Date(); ago.setDate(ago.getDate() - 10);
  files["fishroom/tanks.json"] = J([rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", size: "10g", wcDays: 7, livestock: [{ name: "Shrimp", count: 3 }], updated: 1, v: 1 })]);
  files["fishroom/log.json"] = J([rec(`${ymd(ago)} · Blue Dreams · Water Change · 30%`, { id: "l1", tankId: "bd", type: "wc", pct: 30, date: ymd(ago), sortKey: 1, updated: 1, v: 1 })]);
  for (const n of ["supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 1 }) }; throw new Error("x"); }; // a test build: Pro
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  try { w.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
  let redraws = 0, failLog = false; const wq = { queue: [], open: null }, putBacks = [];
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { if (failLog && /log\.json/.test(p)) throw new Error("No space left on device"); files[p] = data; return { uri: p }; } },
      Share: {}, Browser: { async open() {}, async close() {} },
      App: { addListener() {}, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      SiphonWidget: { async refresh() { redraws++; return { ok: true }; }, async takeQueue() { const r = { queue: J(wq.queue), open: wq.open ? J(wq.open) : "" }; wq.queue = []; wq.open = null; return r; }, async putBack({ queue }) { putBacks.push(JSON.parse(queue)); return { ok: true }; } },
    },
  };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  assert.strictEqual(typeof w.SiphonWidgetWrite, "function", "the app has the widget writer");
  assert.strictEqual(await w.SiphonWidgetWrite(), true, "written");
  const j = JSON.parse(files["widget/widget.json"]);
  const today = ymd(new Date()), until = new Date(); until.setDate(until.getDate() + 13);
  assert.strictEqual(j.until, ymd(until), "covers 14 days");
  assert.strictEqual(typeof j.pro, "boolean");
  const t0 = j.days.find((d) => d.date === today);
  assert.ok(t0 && t0.named.some((x) => /^Water Change Due: Blue Dreams/.test(x)), `today lists the overdue water change: ${J(j.days[0])}`);
  assert.ok(redraws >= 1, "the widget is asked to redraw");

  // Pro rows: one per thing due today, today's date on them
  const card = w.document.querySelector("fish-room-card") || w.__card;
  assert.ok(w.SiphonPro && w.SiphonPro.active, "test builds are Pro");
  assert.strictEqual(j.pro, true);
  assert.strictEqual(j.rowsFor, today);
  const wc = j.rows.find((r) => r.key === "wc|bd");
  assert.ok(wc && wc.text === "Blue Dreams · 30% Water Change · Overdue 3d" && wc.log.type === "wc" && wc.log.pct === 30, `water change row: ${J(j.rows)}`);

  // a row ticked on the widget yesterday is logged with yesterday's date when Siphon opens, and the list follows
  const yest = new Date(); yest.setDate(yest.getDate() - 1);
  const logN = () => JSON.parse(files["fishroom/log.json"]).length, n0 = logN();
  wq.queue = [{ key: wc.key, row: wc, at: Date.now(), date: ymd(yest) }];
  const toasts = []; w.addEventListener("hass-notification", (e) => toasts.push(e.detail.message), true);
  w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail.message), true);
  await w.SiphonWidgetTake(); await tick(100);
  assert.strictEqual(logN(), n0 + 1, "one entry logged");
  const added = JSON.parse(files["fishroom/log.json"]).map((x) => JSON.parse(x.description)).find((d) => d.type === "wc" && d.date === ymd(yest));
  assert.ok(added && added.tankId === "bd" && added.pct === 30, `logged as the button would, dated the day ticked: ${J(added)}`);
  await tick(1700);
  const j2 = JSON.parse(files["widget/widget.json"]);
  assert.ok(!j2.rows.some((r) => r.key === "wc|bd"), "the water change row is gone after logging");

  // a row for a tank that's gone is refused with a reason, nothing logged
  wq.queue = [{ key: "wc|nope", row: { key: "wc|nope", tank: "nope", text: "Gone · Water Change", log: { type: "wc", pct: 30 } }, at: Date.now(), date: today }];
  await w.SiphonWidgetTake(); await tick(100);
  assert.strictEqual(logN(), n0 + 1, "nothing logged for a missing tank");

  assert.strictEqual(putBacks.length, 0, "a refused row isn't kept on the widget");

  // a tick that can't be saved (storage full) goes back on the widget's list, ticked, with a warning that says so
  // (the row without its key: it was logged above, and a keyed row no longer due is "Nothing To Log" now, Duet E12 #3)
  const n1 = logN(), wc2 = { ...wc, key: "" };
  failLog = true; wq.queue = [{ key: "wc|bd", row: wc2, at: Date.now(), date: today }];
  await w.SiphonWidgetTake(); await tick(100); failLog = false;
  assert.strictEqual(logN(), n1, "nothing saved");
  assert.ok(putBacks.length === 1 && putBacks[0][0].key === "wc|bd", `kept on the widget: ${J(putBacks)}`);
  toasts.push(w.document.getElementById("toasttext").textContent); // the app's own toast
  assert.ok(toasts.some((m) => /⚠️ Not Logged: Blue Dreams · 30% Water Change \(.*\) · Still Waiting On The Widget/.test(m)), `warned: ${J(toasts.slice(-2))}`);
  assert.ok(!toasts.some((m) => /Logged From Widget:.*Overdue/.test(m)), "the toast names the task, not how late it was");
  // the launch take waits for build.json (Pro isn't known before it) instead of refusing the ticks
  assert.ok(/proReady/.test(read("app/www/app.js")) && /await Promise\.race\(\[proReady/.test(read("app/www/app.js")), "widgetTake waits for Pro to be known");

  // a water test row opens that tank on the test form, even when Siphon was left on Backup & Phone Data
  w.document.getElementById("dataview").classList.remove("hidden"); w.document.getElementById("cardview").classList.add("hidden");
  wq.open = { tank: "bd", open: "test" };
  await w.SiphonWidgetTake(); await tick(100);
  const fc = [...w.document.querySelectorAll("*")].find((e) => e._state && e.widgetOpen);
  assert.ok(fc && fc._state.ev === "test" && fc._state.open, "opened on the test form");
  assert.ok(w.document.getElementById("dataview").classList.contains("hidden") && !w.document.getElementById("cardview").classList.contains("hidden"), "the tank screen is showing");
  // the Free widget's footer opens the Siphon Pro sheet (in Preview Free)
  w.localStorage.setItem("fishroom/pref.previewFree", "1"); w.SiphonPro.active = false;
  wq.open = { pro: true };
  await w.SiphonWidgetTake(); await tick(100);
  assert.ok(!w.document.getElementById("prosheet").classList.contains("hidden"), "the Pro sheet is open");
  w.SiphonPro.active = true; w.localStorage.removeItem("fishroom/pref.previewFree");
  assert.ok(/putExtra\("pro", true\)/.test(read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonWidget.java")) && /getBooleanExtra\("pro"/.test(read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/WidgetTapActivity.java")), "the footer is wired to it");
  assert.ok(/putBack/.test(read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonWidgetPlugin.java")), "the plugin can put rows back");

  // the Android side reads the same file and fields, and is wired up
  const java = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonWidget.java");
  for (const k of ['"widget/widget.json"', '"pro"', '"days"', '"until"', '"date"', '"named"', '"rowsFor"', '"rows"', "Siphon Pro"]) assert.ok(java.includes(k), `SiphonWidget.java uses ${k}`);
  const tap = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/WidgetTapActivity.java");
  assert.ok(/ARM_MS/.test(tap) && /"queue"/.test(tap) && /undone/.test(tap), "tap twice to log, tap again to undo");
  const plug = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonWidgetPlugin.java");
  assert.ok(/takeQueue/.test(plug) && /remove\("queue"\)/.test(plug), "the app takes the queue");
  const man = read("app/android/app/src/main/AndroidManifest.xml");
  assert.ok(/<receiver android:name="\.SiphonWidget"[\s\S]*APPWIDGET_UPDATE[\s\S]*@xml\/siphon_widget_info/.test(man), "widget receiver in the manifest");
  assert.ok(/\.SiphonWidgetService" android:permission="android.permission.BIND_REMOTEVIEWS"/.test(man) && /\.WidgetTapActivity"/.test(man), "row service and tap screen in the manifest");
  // widget layouts may only use the views RemoteViews allows (a plain View leaves the list on "Loading..." for good)
  const OK = new Set(["FrameLayout", "LinearLayout", "RelativeLayout", "GridLayout", "TextView", "ImageView", "ImageButton", "Button", "ListView", "GridView", "StackView", "AdapterViewFlipper", "ViewFlipper", "ProgressBar", "Chronometer", "AnalogClock", "ViewStub"]);
  for (const f of ["widget_siphon.xml", "widget_row.xml"]) {
    const x = read(`app/android/app/src/main/res/layout/${f}`).replace(/<!--[\s\S]*?-->/g, "");
    for (const m of x.matchAll(/<([A-Za-z.]+)[\s>]/g)) assert.ok(OK.has(m[1]), `${f}: <${m[1]}> can't be used in a widget`);
  }
  // Android resources: an unescaped apostrophe fails the build
  for (const f of ["res/values/strings.xml", "res/layout/widget_siphon.xml", "res/layout/widget_row.xml"]) { const x = read(`app/android/app/src/main/${f}`); assert.ok(!/[^\\]'/.test(x.replace(/<\?xml[^>]*>/, "").replace(/<!--[\s\S]*?-->/g, "")), `no unescaped apostrophe in ${f}`); }
  const main = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/MainActivity.java");
  assert.ok(main.indexOf("registerPlugin(SiphonWidgetPlugin.class)") >= 0 && main.indexOf("registerPlugin(SiphonWidgetPlugin.class)") < main.indexOf("super.onCreate"), "plugin registered before the bridge starts");
  console.log("test123 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
