// Widget text that fits (test152): Stephen's build 135 review ("Eh": "Test Ta…", "11d Overd…", "6d O", "Dose Easy Green · 5 …").
// widget.json carries short forms so a small widget never cuts a word: per row name / amt (the amount moves to line 2),
// kindLabel (one short word for a 1x1), tankShort, lateText ("6d Late"), short (the task in a word or two); per tank
// short, next (the next thing due, for the Tank widget when nothing is due), stock, and short insight forms. The Java
// side picks the longest form that fits (WidgetKit.pick / sizeToFit, measured), keeps "· 6d Late" in a view that never
// shrinks, and draws per size bucket on Android 12+. app/scripts/widget-previews.js checks the look at Samsung and Pixel
// grid sizes (nothing cut).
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
  files["fishroom/tanks.json"] = J([
    rec("African River", { id: "ar", name: "African River", wcDays: "0", started: ago(10), doses: [{ what: "easy green", amount: 2, unit: "ml", every: 7 }], livestock: [{ name: "Kribs", count: 3 }, { name: "Tetras", count: 20 }, { name: "Gone Fish", count: 0 }], updated: 1, v: 1 }),
    rec("Blue Dreams", { id: "bd", name: "Blue Dreams", wcDays: 7, started: ago(30), equipmentList: [{ name: "canister filter", every: 7, last: ago(9) }], livestock: [{ name: "Shrimp", count: 30 }, { name: "Snails" }], updated: 1, v: 1 }),
    rec("Blue Lagoon", { id: "bl", name: "Blue Lagoon", wcDays: 7, started: ago(3), livestock: [], updated: 1, v: 1 }),
    rec("Dutch", { id: "du", name: "Dutch", wcDays: 7, started: ago(30), livestock: [], updated: 1, v: 1 }),
  ]);
  let k = 0;
  const L = (tank, date, d) => rec(`${date} · ${tank} · ${d.type}`, { id: `l${++k}`, tankId: tank, date, sortKey: k, updated: 1, v: 1, ...d });
  files["fishroom/log.json"] = J([L("bd", ago(13), { type: "wc", pct: 30 }), L("du", ago(2), { type: "wc", pct: 25 })]);
  for (const n of ["supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => ({ number: 1 }) }; throw new Error("x"); };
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
  const row = (key) => j.rows.find((r) => r.key === key);

  // every row: the short forms, each short enough for a 1x1 (the widget still measures; these are the last resorts)
  for (const r of j.rows) {
    for (const f of ["name", "amt", "kindLabel", "tankShort", "lateText", "short"]) assert.ok(typeof r[f] === "string", `row ${r.key} has ${f}: ${J(r)}`);
    assert.ok(r.kindLabel.split(" ").length <= 2 && r.kindLabel.split(" ").every((x) => x.length <= 7), `kind label short (one line, or two short words on two lines: "Water Change"): ${r.kindLabel}`);
    assert.ok(r.tankShort.length <= 8, `tank short: ${r.tankShort}`);
    assert.ok(r.lateText.length <= 9, `late text short: ${r.lateText}`);
    assert.ok(!/Overdue/.test(r.lateText), "\"Late\", not \"Overdue\" (shorter)");
    assert.ok(r.title === r.name + (r.amt ? ` · ${r.amt}` : ""), `title = name (+ amount): ${J(r)}`);
  }
  // the dose: its amount moves to line 2 ("2 ml · African River"), the title no longer carries it
  const dose = row("dose|ar|easy green");
  assert.ok(dose, `the dose is due: ${J(j.rows.map((r) => r.key))}`);
  assert.deepStrictEqual([dose.name, dose.amt, dose.kindLabel, dose.short, dose.tankShort], ["Dose Easy Green", "2 ml", "Dose", "Easy Green", "African"], J(dose));
  assert.strictEqual(dose.lateText, dose.late > 0 ? `${dose.late}d Late` : "Due Today");
  // two tanks start with "Blue": initials, so the 1x1 never says "Blue" for both
  const wc = row("wc|bd"), gear = row("gear|bd|canister filter");
  assert.ok(wc && wc.tankShort === "BD" && wc.lateText === "6d Late" && wc.kindLabel === "Water Change" && wc.short === "Water Change", J(wc));
  assert.ok(gear && gear.short === "Canister Filter" && gear.kindLabel === "Gear" && gear.lateText === "2d Late", J(gear));
  const card = [...w.document.querySelectorAll("*")].find((e) => e._state && e.widgetTanks);
  assert.strictEqual(card._shortTank("Dutch", []), "Dutch", "8 letters or fewer: the whole name");
  assert.strictEqual(card._shortTank("Community Planted 75", []), "CP7", "a first word over 8 letters: initials");
  assert.strictEqual(card._shortTank("Test Tank", ["Test Tank"]), "Test", "a unique first word");
  assert.strictEqual(card._shortTank("Paludarium", []), "Paludarium", "one long word stays whole (never cut mid-word)");
  assert.strictEqual(card._shortTank("🐠 Reef Garden", []), "🐠RG", "an emoji is never split");

  // tanks: short name, the next thing due and the stock
  const T = (id) => j.tanks.find((t) => t.id === id);
  assert.strictEqual(T("ar").short, "African"); assert.strictEqual(T("bd").short, "BD"); assert.strictEqual(T("du").short, "Dutch");
  assert.deepStrictEqual(T("ar").stock, { species: 2, count: 23 }, "rows at 0 are left out");
  assert.deepStrictEqual(T("bd").stock, { species: 2, count: null }, "an uncounted row: species only");
  const nx = T("du").next;
  assert.ok(nx && nx.kind === "wc" && nx.what === "Water Change" && nx.date === ago(-5), `Dutch's next: ${J(nx)}`);
  assert.ok(T("ar").next === null || T("ar").next.date > ymd(new Date()), "next is after today");
  for (const t of j.tanks) assert.ok("next" in t && "stock" in t && "short" in t, `tank fields: ${J(t)}`);

  // the Android side uses them, and the rules that keep text whole
  const A = "app/android/app/src/main/";
  const java = (n) => read(`${A}java/io/github/stephenevans0906/fishroom/${n}.java`);
  const kit = java("WidgetKit");
  assert.ok(/static boolean fits\(Context ctx, CharSequence s, float sp, float widthDp, boolean medium\)/.test(kit) && /measureText/.test(kit), "text is measured as drawn");
  assert.ok(/static String pick\(/.test(kit) && /static float sizeToFit\(/.test(kit) && /static float scale\(/.test(kit), "pick a form, then a size; scale with the widget");
  assert.ok(/OPTION_APPWIDGET_SIZES/.test(kit) && /new RemoteViews\(m\)/.test(kit) && /SDK_INT >= 31/.test(kit), "Android 12+: one layout per size bucket");
  for (const n of ["SiphonNextUpWidget", "SiphonTankWidget", "SiphonWaterWidget"]) {
    const x = java(n);
    assert.ok(/WidgetKit\.responsive\(/.test(x) && /WidgetKit\.pick\(/.test(x) && /setTextViewTextSize/.test(x), `${n} picks forms and sizes per bucket`);
  }
  const all = ["SiphonWidget", "SiphonWidgetService", "WidgetKit", "SiphonNextUpWidget", "SiphonTankWidget", "SiphonWaterWidget"].map(java).join("\n").replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/d Overdue/.test(all), "the widgets say \"6d Late\", never \"Overdue\"");
  // the status never shrinks: it sits beside a weighted name inside a wrap_content row (only the name gives way)
  const shrinkOnly = (file, nameId, lateId) => {
    const x = read(`${A}res/layout/${file}`).replace(/<!--[\s\S]*?-->/g, "");
    const re = new RegExp(`<LinearLayout\\s+android:layout_width="wrap_content"[^>]*>\\s*<TextView\\s+android:id="@\\+id/${nameId}"[^>]*android:layout_weight="1"[^>]*android:ellipsize="end"[^>]*/>\\s*<TextView\\s+android:id="@\\+id/${lateId}"(?![^>]*layout_weight)(?![^>]*ellipsize)[^>]*/>`);
    assert.ok(re.test(x), `${file}: ${lateId} never shrinks, ${nameId} gives way`);
  };
  shrinkOnly("widget_row.xml", "r_sub", "r_late");
  shrinkOnly("widget_nextup_wide.xml", "n_state", "n_late");
  assert.ok(/r_title[\s\S]{0,200}android:maxLines="2"/.test(read(`${A}res/layout/widget_row.xml`)), "Today: a long task wraps to two lines before anything is cut");
  assert.ok(/"amt"/.test(java("SiphonWidgetService")) && /has\("name"\)/.test(java("SiphonWidgetService")), "Today: the amount on line 2");
  // the 1x1: short kind, big number, short tank, none of them with an ellipsis (each picked to fit)
  const small = read(`${A}res/layout/widget_nextup_small.xml`);
  for (const id of ["n_kind", "n_big", "n_tank"]) { const m = small.match(new RegExp(`android:id="@\\+id/${id}"[^/]*/>`)); assert.ok(m && !/ellipsize/.test(m[0]), `${id} is never ellipsized`); }
  const nu = java("SiphonNextUpWidget");
  assert.ok(/f\.big = late \+ "d"/.test(nu) && /"kindLabel"/.test(nu) && /"tankShort"/.test(nu) && /initials\(/.test(nu), "1x1: \"11d\", the kind label, the short tank (initials last)");
  // Tank: one short water change fact; nothing due shows the next task and the stock
  assert.ok(/wcPair\(\(-left\) \+ "d Late"\)/.test(kit) && /"Water Change " \+ fact/.test(kit) && /wcPair\("As Needed"\)/.test(kit) && !/"WC /.test(kit), "one short fact, in full words");
  const tk = java("SiphonTankWidget"), tl = read(`${A}res/layout/widget_tank.xml`);
  assert.ok(/t_next/.test(tl) && /t_stock/.test(tl) && /optJSONObject\("next"\)/.test(tk) && /" Livestock · "/.test(tk), "nothing due: next task card and stock");
  // Water: no tests yet is a small block with a "Log First Test" button that opens the test form
  const wl = read(`${A}res/layout/widget_water.xml`), ww = java("SiphonWaterWidget");
  assert.ok(/Log First Test/.test(wl) && /w_emptybtn, WidgetKit\.openTank\(ctx, id, tid, "test"\)/.test(ww), "Log First Test");
  // the picker says which tanks have tests and starts on one that does (the Water widget)
  const cfg = java("WidgetConfigActivity");
  assert.ok(/"No Tests Yet"/.test(cfg) && /"Tested " \+ WidgetKit\.ago/.test(cfg) && /tanks with tests first/.test(cfg) && /"Add Widget"/.test(cfg), "picker: tests shown, tested first, Add Widget");
  // the recreation checks every widget at Samsung 4x5 / 5x5 and Pixel 4x5 sizes
  const pv = read("app/scripts/widget-previews.js");
  assert.ok(/Samsung 4x5/.test(pv) && /Samsung 5x5/.test(pv) && /Pixel 4x5/.test(pv) && /TEXT THAT DOESN'T FIT/.test(pv), "the size check");
  console.log("test152 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
