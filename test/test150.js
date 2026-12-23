// More home screen widgets (test150): widget.json v2. The app still writes every field the Today widget reads (made,
// pro, until, days, rowsFor, rows) and adds `v: 2` and `tanks` for the Tank and Water widgets: one entry per live tank
// (archived and planned left out) with water change dates, the last test values against their targets, the free
// warnings (Falling, Swing, Rising) and, with Siphon Pro only, the insights (Free gets how many: insightN).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const ymd = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
const ago = (n) => { const t = new Date(); t.setDate(t.getDate() - n); return ymd(t); };

(async () => {
  const files = {};
  const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
  const wp = [{ k: "temp", lo: 74, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.8 }, { k: "no3", hi: 20 }, { k: "kh", lo: 3, hi: 8 }, { k: "gh" }];
  files["fishroom/tanks.json"] = J([
    rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", size: "10g", wcDays: 7, testDays: 3, waterParams: wp, livestock: [{ name: "Shrimp", count: 3 }], updated: 1, v: 1 }),
    rec("community 40", { id: "cm", name: "community 40", wcDays: 0, livestock: [], updated: 1, v: 1 }),
    rec("Old Tank", { id: "ar", name: "Old Tank", archived: true, wcDays: 7, livestock: [], updated: 1, v: 1 }),
    rec("Dream Tank", { id: "pl", name: "Dream Tank", planned: true, wcDays: 7, livestock: [], updated: 1, v: 1 }),
  ]);
  let k = 0;
  const L = (date, d) => rec(`${date} · Blue Dreams · ${d.type}`, { id: `l${++k}`, tankId: "bd", date, sortKey: k, updated: 1, v: 1, ...d });
  files["fishroom/log.json"] = J([
    L(ago(10), { type: "wc", pct: 30 }),
    L(ago(6), { type: "test", p_temp: 77, p_ph: 7.0, p_no3: 5, p_kh: 6, p_gh: 8 }),
    L(ago(4), { type: "test", p_temp: 77, p_ph: 7.2, p_no3: 10, p_kh: 5, p_gh: 8 }),
    L(ago(2), { type: "test", p_temp: 77, p_ph: 8.4, p_no3: 30, p_kh: 4, p_gh: 8 }),
  ]);
  for (const n of ["supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 1 }) }; throw new Error("x"); }; // a test build: Pro
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  try { w.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
      Share: {}, Browser: { async open() {}, async close() {} },
      App: { addListener() {}, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {} },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    },
  };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  assert.strictEqual(await w.SiphonWidgetWrite(), true, "written");
  const j = JSON.parse(files["widget/widget.json"]);

  // the old fields are all still there, as the Today widget (and an older APK) reads them
  for (const f of ["made", "pro", "until", "days", "rowsFor", "rows"]) assert.ok(f in j, `old field ${f} kept`);
  assert.strictEqual(j.v, 2, "schema version");
  assert.ok(Array.isArray(j.tanks), "tanks list");
  assert.deepStrictEqual(j.tanks.map((t) => t.id), ["bd", "cm"], `live tanks only, in the card's order: ${J(j.tanks.map((t) => t.id))}`);
  for (const t of j.tanks) for (const f of ["id", "name", "group", "size", "lastWc", "nextWc", "wcDays", "lastTest", "tests", "warn", "insights", "insightN"]) assert.ok(f in t, `tank field ${f}: ${J(t)}`);

  const bd = j.tanks[0], cm = j.tanks[1];
  assert.strictEqual(bd.name, "Blue Dreams"); assert.strictEqual(bd.group, "Shrimp"); assert.strictEqual(bd.size, "10g");
  assert.strictEqual(cm.name, "Community 40", "names in Title Case, as the rows");
  // dates, not day counts: the widget works the days out itself, so they stay right after midnight
  assert.strictEqual(bd.lastWc, ago(10)); assert.strictEqual(bd.nextWc, ago(3)); assert.strictEqual(bd.wcDays, 7); assert.strictEqual(bd.lastTest, ago(2));
  assert.strictEqual(cm.wcDays, 0, "water changes only as needed"); assert.strictEqual(cm.lastWc, null); assert.strictEqual(cm.lastTest, null);
  assert.deepStrictEqual(cm.tests, [], "no tests yet");

  // test values, as the app shows them, flagged against their targets
  const T = (key) => bd.tests.find((x) => x.k === key);
  assert.deepStrictEqual(T("ph"), { k: "ph", name: "pH", v: "8.4", unit: "", range: "6.5–7.8", out: "hi", date: ago(2) }, `pH: ${J(T("ph"))}`);
  assert.deepStrictEqual(T("no3"), { k: "no3", name: "Nitrate", v: "30", unit: "ppm", range: "≤ 20 ppm", out: "hi", date: ago(2) }, `nitrate: ${J(T("no3"))}`);
  assert.strictEqual(T("kh").out, "", "inside its target"); assert.strictEqual(T("kh").range, "3–8 dKH");
  assert.strictEqual(T("temp").range, "74–80°F", "a degree sign sits on the number"); assert.strictEqual(T("temp").unit, "°F");
  assert.strictEqual(T("gh").out, null, "no target: neither in nor out"); assert.strictEqual(T("gh").range, "");
  assert.ok(!T("no2"), "an untracked value isn't listed");
  for (const x of bd.tests) for (const f of ["k", "name", "v", "unit", "range", "out", "date"]) assert.ok(f in x, `test field ${f}`);

  // the free warnings, the same as the tank's badges
  const kinds = bd.warn.map((x) => `${x.kind}:${x.k}`).sort();
  assert.deepStrictEqual(kinds, ["falling:kh", "rising:no3", "swing:ph"], `warnings: ${J(bd.warn)}`);
  assert.ok(bd.warn.some((x) => x.text === "KH Falling") && bd.warn.some((x) => x.text === "Nitrate Rising") && bd.warn.some((x) => /^pH Swung \+1\.2$/.test(x.text)), `warning text: ${J(bd.warn)}`);
  for (const x of bd.warn) assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(x.text), "no emoji (the widget draws its own icons)");
  // insights: Siphon Pro
  assert.strictEqual(j.pro, true);
  assert.ok(bd.insights.length >= 1 && bd.insightN === bd.insights.length, `insights: ${J(bd.insights)}`);
  const ins = bd.insights.find((x) => x.k === "no3");
  assert.ok(ins && /^Nitrate Up About [\d.]+ ppm A Day$/.test(ins.title) && /^Over 20 ppm: A Water Change Brings It Down$/.test(ins.sub), `nitrate insight: ${J(ins)}`);

  // rows: the Tank widget picks its own by tank id; Next Up takes the first (most overdue first)
  assert.ok(j.rows.length >= 1 && j.rows.every((r) => j.tanks.some((t) => t.id === r.tank)), `every row belongs to a listed tank: ${J(j.rows)}`);
  for (let i = 1; i < j.rows.length; i++) assert.ok(j.rows[i - 1].late >= j.rows[i].late, "most overdue first");
  assert.strictEqual(j.rows[0].key, "wc|bd", "Next Up: the water change 3 days late");
  const test = j.rows.find((r) => r.key === "test|bd");
  assert.ok(!test || (test.kind === "test" && test.open === "test"), "a test row opens the test form");

  const card = [...w.document.querySelectorAll("*")].find((e) => e._state && e.widgetTanks);
  assert.ok(card, "the card");

  // Siphon Free: the same tanks and warnings, insights only counted (the footer sells them)
  w.localStorage.setItem("fishroom/pref.previewFree", "1"); w.SiphonPro.active = false;
  assert.strictEqual(await w.SiphonWidgetWrite(), true);
  const f = JSON.parse(files["widget/widget.json"]), fb = f.tanks.find((t) => t.id === "bd");
  assert.strictEqual(f.pro, false);
  assert.deepStrictEqual(fb.insights, [], "no insight text on Free");
  assert.strictEqual(fb.insightN, bd.insightN, "how many there are");
  assert.deepStrictEqual(fb.warn, bd.warn, "warnings are free");
  assert.deepStrictEqual(fb.tests, bd.tests, "test values are free");
  w.SiphonPro.active = true; w.localStorage.removeItem("fishroom/pref.previewFree");

  const t0 = card.widgetTanks();
  assert.ok(Array.isArray(t0) && t0.length === 2);
  // the whole file stays small (the widget reads at most 512 KB)
  assert.ok(files["widget/widget.json"].length < 64 * 1024, "small file");
  // the Java side reads the same names
  const kit = ["WidgetKit", "SiphonTankWidget", "SiphonWaterWidget", "SiphonNextUpWidget", "WidgetConfigActivity"].map((n) => read(`app/android/app/src/main/java/io/github/stephenevans0906/fishroom/${n}.java`)).join("\n");
  for (const key of ['"tanks"', '"tests"', '"warn"', '"insights"', '"insightN"', '"lastWc"', '"nextWc"', '"wcDays"', '"lastTest"', '"out"', '"range"', '"unit"', '"group"', '"size"', '"kind"', '"title"', '"sub"', '"late"', '"open"', '"tank"'])
    assert.ok(kit.includes(key), `the widgets read ${key}`);
  assert.ok(/slice\(0, 300\)/.test(read("app/www/app.js")) && /widgetLater\(\); \} catch \(e\) \{\} \/\/ the Water widget shows the new unit/.test(read("app/www/app.js")), "every row is written (a Tank widget finds its own), and °F / °C redraws the widgets");
  console.log("test150 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
