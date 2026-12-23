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
  w.fetch = async () => { throw new Error("no build.json"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  try { w.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
  let redraws = 0;
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
      Share: {}, Browser: { async open() {}, async close() {} },
      App: { addListener() {}, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      SiphonWidget: { async refresh() { redraws++; return { ok: true }; } },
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
  assert.ok(t0 && t0.named.some((x) => /^WC Due: Blue Dreams/.test(x)), `today lists the overdue water change: ${J(j.days[0])}`);
  assert.ok(redraws >= 1, "the widget is asked to redraw");

  // the Android side reads the same file and fields, and is wired up
  const java = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/SiphonWidget.java");
  for (const k of ['"widget/widget.json"', '"pro"', '"days"', '"until"', '"date"', '"named"', "Siphon Pro"]) assert.ok(java.includes(k), `SiphonWidget.java uses ${k}`);
  const man = read("app/android/app/src/main/AndroidManifest.xml");
  assert.ok(/<receiver android:name="\.SiphonWidget"[\s\S]*APPWIDGET_UPDATE[\s\S]*@xml\/siphon_widget_info/.test(man), "widget receiver in the manifest");
  const main = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/MainActivity.java");
  assert.ok(main.indexOf("registerPlugin(SiphonWidgetPlugin.class)") >= 0 && main.indexOf("registerPlugin(SiphonWidgetPlugin.class)") < main.indexOf("super.onCreate"), "plugin registered before the bridge starts");
  console.log("test123 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
