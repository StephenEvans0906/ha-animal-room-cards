// Onboarding (test300): Set Up My First Tank. Three short steps (name, what lives in it, size and water changes), each
// skippable, then a Ready screen with Show Me Around / Add Another Tank / Done. The tank it makes: the preset's water
// targets and group, the water change schedule, the volume in gallons (or liters as picked); skips save nothing made up.
const assert = require("assert");
const { boot, tick, titleCaseBad } = require("./onb-boot");
(async () => {
  const e = await boot({});
  const c = e.card(), R = e.R;
  // the welcome screen
  for (const id of ["guidestart", "sampletank", "firsttank", "restorebtn"]) assert.ok(R(id), `welcome has #${id}`);
  assert.ok(/Welcome To Siphon/.test(e.root().textContent));
  assert.deepStrictEqual(titleCaseBad(e.root()), [], "welcome Title Case");
  assert.ok(!R("trysamples"), "the old three sample tanks are not offered");
  // moving phones: Restore, and Import From A Spreadsheet (the spreadsheet import's card in Phone Data)
  assert.ok(R("importbtn") && /Import From A Spreadsheet/.test(R("importbtn").textContent), "import link");
  R("importbtn").click(); await tick(100);
  assert.ok(!e.$("dataview").classList.contains("hidden") && e.$("sheetcard"), "opens Phone Data at the import");
  e.$("back").click(); await tick(100);
  // full path: Planted, 20 gal, every week
  R("guidestart").click(); await tick();
  assert.ok(R("gd_name") && /Step 1 Of 3/.test(e.root().getElementById("ov").textContent));
  assert.deepStrictEqual(titleCaseBad(e.root()), [], "step 1 Title Case");
  R("gd_name").value = "living room  20"; R("gd_name").dispatchEvent(new e.w.Event("input"));
  R("gdnext").click(); await tick();
  assert.ok(/What Lives In It\?/.test(R("ov").textContent) && /Step 2 Of 3/.test(R("ov").textContent));
  assert.deepStrictEqual(titleCaseBad(e.root()), [], "step 2 Title Case");
  const chips = [...e.root().querySelectorAll("[data-gdkind]")].map((b) => b.querySelector("b").textContent);
  for (const k of ["Community Fish", "Planted", "Shrimp", "Betta", "Goldfish", "African Cichlids", "Saltwater"]) assert.ok(chips.includes(k), `offers ${k}`);
  e.root().querySelector('[data-gdkind="planted"]').click(); await tick();
  assert.strictEqual(e.root().querySelector('[data-gdkind="planted"]').getAttribute("aria-pressed"), "true");
  // Back keeps what was typed
  R("gdback").click(); await tick();
  assert.strictEqual(R("gd_name").value, "living room  20");
  R("gdnext").click(); await tick(); R("gdnext").click(); await tick();
  assert.ok(/How Big Is It\?/.test(R("ov").textContent) && /Step 3 Of 3/.test(R("ov").textContent));
  assert.deepStrictEqual(titleCaseBad(e.root()), [], "step 3 Title Case");
  assert.strictEqual(e.root().querySelector('[data-gdwc="7"]').getAttribute("aria-pressed"), "true", "weekly suggested for planted");
  e.root().querySelector('[data-gdvol="20"]').click(); await tick();
  assert.strictEqual(R("gd_vol").value, "20");
  R("gdnext").click(); await tick(300);
  assert.ok(/✅ Saved Living Room 20/.test(e.toast()) || /✅ Saved living room/.test(e.toast()), e.toast());
  let t = e.recs("tanks");
  assert.strictEqual(t.length, 1);
  let d = t[0].d;
  assert.strictEqual(t[0].summary, "living room 20", "spaces tidied, the name as typed");
  assert.strictEqual(d.group, "Fish"); assert.strictEqual(d.waterPreset, "planted"); assert.strictEqual(d.wcDays, 7);
  assert.strictEqual(d.volume, 20); assert.strictEqual(d.volumeUnit, "gal"); assert.strictEqual(d.size, "20 gal");
  assert.deepStrictEqual(d.waterParams, [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }, { k: "nh3", lo: 0, hi: 0 }, { k: "no2", lo: 0, hi: 0 }, { k: "no3", lo: 0, hi: 20 }, { k: "gh", lo: 3, hi: 10 }, { k: "kh", lo: 2, hi: 6 }], "the planted preset's targets");
  assert.ok(d.id && d.updated && d.v === 1 && d.added, "stamped, with its added date");
  assert.strictEqual(e.recs("log").length, 0, "no made-up entries");
  // the Ready screen
  assert.ok(/living room 20 Is Ready/.test(R("ov").textContent), R("ov").textContent);
  assert.ok(/Planted \(CO2\)/.test(R("ov").textContent) && /Every 7 Days/.test(R("ov").textContent) && /20 gal/.test(R("ov").textContent));
  assert.deepStrictEqual(titleCaseBad(e.root(), ["living", "room"]), [], "ready Title Case");
  for (const id of ["gddone", "gdanother", "gdfinish"]) assert.ok(R(id), `#${id}`);
  // the model: the tank shows its targets and a schedule counting from today
  const m = c._model().tanks[0];
  const in7 = new Date(); in7.setDate(in7.getDate() + 7);
  assert.strictEqual(m.nextWc, `${in7.getFullYear()}-${String(in7.getMonth() + 1).padStart(2, "0")}-${String(in7.getDate()).padStart(2, "0")}`, "first water change due in 7 days");
  assert.ok(m.status === "ok", "not due on day one");
  // Add Another Tank: all skipped. A default name, no targets, no size, no reminders
  R("gdanother").click(); await tick();
  assert.ok(R("gd_name") && R("gd_name").value === "", "a fresh form");
  R("gdskip").click(); await tick(); R("gdskip").click(); await tick();
  assert.ok(/Skip And Create/.test(R("gdskip").textContent));
  R("gdskip").click(); await tick(300);
  t = e.recs("tanks"); assert.strictEqual(t.length, 2);
  d = t[1].d;
  assert.strictEqual(t[1].summary, "My Tank");
  assert.strictEqual(d.wcDays, 0, "skipped: no reminders"); assert.ok(!d.waterPreset && !d.waterParams, "skipped: no targets");
  assert.ok(d.volume == null && !d.size, "skipped: no size"); assert.strictEqual(d.group, "Fish");
  assert.ok(/My Tank Is Ready/.test(R("ov").textContent));
  assert.ok(/None/.test(R("ov").textContent) && /No Reminders/.test(R("ov").textContent) && /Not Set/.test(R("ov").textContent));
  // a name from what lives in it: Shrimp, gallons, every 2 weeks (suggested for shrimp); and a name taken is refused
  R("gdanother").click(); await tick();
  R("gdnext").click(); await tick();
  e.root().querySelector('[data-gdkind="shrimp"]').click(); await tick(); R("gdnext").click(); await tick();
  assert.strictEqual(e.root().querySelector('[data-gdwc="14"]').getAttribute("aria-pressed"), "true", "every 2 weeks suggested for shrimp");
  R("gd_vol").value = "38"; R("gd_vol").dispatchEvent(new e.w.Event("input"));
  // US units only (Stephen, 24 Dec 2026): gallons, no liters
  assert.deepStrictEqual([...R("gd_unit").options].map((o) => o.value), ["gal"], "the size is in gallons only");
  assert.strictEqual(R("gd_vol").value, "38");
  R("gdnext").click(); await tick(300);
  t = e.recs("tanks"); d = t[2].d;
  assert.strictEqual(t[2].summary, "Shrimp 38"); assert.strictEqual(d.group, "Shrimp"); assert.strictEqual(d.waterPreset, "neo");
  assert.strictEqual(d.volume, 38); assert.strictEqual(d.volumeUnit, "gal"); assert.strictEqual(d.wcDays, 14);
  assert.ok(d.waterParams.some((p) => p.k === "tds" && p.lo === 150 && p.hi === 300), "neo targets with TDS");
  // the species guide: pick Neon Tetra and Cherry Shrimp, no kind. Targets from what they share, rows linked, not counted
  e.w.SiphonPro.active = true;
  R("gdanother").click(); await tick();
  R("gd_name").value = "Nano"; R("gd_name").dispatchEvent(new e.w.Event("input")); R("gdnext").click(); await tick();
  assert.ok(R("gd_spq"), "the species picker on step 2");
  assert.deepStrictEqual(titleCaseBad(R("ov")), [], "picker Title Case");
  R("gd_spq").value = "neon tetra"; R("gd_spq").dispatchEvent(new e.w.Event("input")); await tick();
  e.root().querySelector('[data-gdsp="neon-tetra"]').click(); await tick();
  R("gd_spq").value = "cherry shrimp"; R("gd_spq").dispatchEvent(new e.w.Event("input")); await tick();
  const ch1 = e.root().querySelector("#gd_spres [data-gdsp]"); assert.ok(ch1, "cherry shrimp found"); const chId = ch1.dataset.gdsp; ch1.click(); await tick();
  assert.strictEqual(e.root().querySelectorAll("[data-gdspx]").length, 2, "two picked");
  const sug = c.suggestTargets(["neon-tetra", chId]);
  R("gdnext").click(); await tick(); R("gdnext").click(); await tick(300);
  d = e.recs("tanks").find((x) => x.summary === "Nano").d;
  assert.strictEqual(d.group, "Fish"); assert.strictEqual(d.waterPreset, "custom");
  for (const p of sug.waterParams) assert.deepStrictEqual(d.waterParams.find((x) => x.k === p.k), { k: p.k, lo: p.lo, hi: p.hi }, `target ${p.k} from the species`);
  assert.ok(d.waterParams.some((x) => x.k === "no3" && x.hi === 20) && d.waterParams.some((x) => x.k === "nh3"), "and the usual nitrogen targets");
  assert.deepStrictEqual(d.livestock.map((x) => [x.name, x.count, x.species]), [["Neon Tetra", null, "neon-tetra"], [c.speciesInfo(chId).n, null, chId]].map(([a, b, s]) => [a.replace(/(^|\s)(\p{Ll})/gu, (m, x, y) => x + y.toUpperCase()), b, s]), "rows linked, not counted");
  assert.ok(/From Your 2 Species/.test(R("ov").textContent), R("ov").textContent);
  // a kind and a species: the kind's group and preset, the species' ranges
  R("gdanother").click(); await tick(); R("gdskip").click(); await tick();
  e.root().querySelector('[data-gdkind="betta"]').click(); await tick();
  R("gd_spq").value = "betta"; R("gd_spq").dispatchEvent(new e.w.Event("input")); await tick();
  const bt = e.root().querySelector("#gd_spres [data-gdsp]"); bt.click(); await tick();
  R("gdnext").click(); await tick(); R("gdnext").click(); await tick(300);
  const bd = e.recs("tanks").slice(-1)[0];
  assert.ok(/^Betta/.test(bd.summary), bd.summary); assert.strictEqual(bd.d.waterPreset, "tropical");
  const bs = c.suggestTargets([bt.dataset.gdsp]).waterParams.find((x) => x.k === "temp");
  assert.deepStrictEqual(bd.d.waterParams.find((x) => x.k === "temp"), { k: "temp", lo: bs.lo, hi: bs.hi }, "the species' temperature");
  // (two more tanks with Pro: back to Free for the limit check)
  for (const n of [bd.summary, "Nano"]) assert.ok((await e.send("fish_tank_update", { tank: n, changes: { archived: true } })).ok);
  await tick(80); e.w.SiphonPro.active = false; await e.render();
  // Free: three tanks is the limit; Add Another opens the Siphon Pro box, nothing saved
  R("gdanother").click(); await tick();
  assert.ok(/Siphon Pro/.test(R("ov").textContent) && !R("gd_name"), "limit reached: the Pro box");
  assert.strictEqual(e.recs("tanks").length, 5);
  c._state.modal = null; await e.render();
  // Pro: a duplicate name is refused, back on step 1; a bad size is refused, nothing saved
  e.w.SiphonPro.active = true;
  c._onbGuideOpen(); await tick();
  R("gd_name").value = "MY TANK"; R("gd_name").dispatchEvent(new e.w.Event("input"));
  R("gdnext").click(); await tick(); R("gdnext").click(); await tick();
  R("gd_vol").value = "-3"; R("gd_vol").dispatchEvent(new e.w.Event("input"));
  R("gdnext").click(); await tick(200);
  assert.ok(/⚠️/.test(e.toast()), "bad size refused: " + e.toast());
  R("gd_vol").value = "0"; R("gd_vol").dispatchEvent(new e.w.Event("input")); R("gdnext").click(); await tick(200);
  assert.ok(/More Than 0/.test(e.toast()), e.toast());
  R("gd_vol").value = ""; R("gd_vol").dispatchEvent(new e.w.Event("input")); R("gdnext").click(); await tick(200);
  assert.ok(/Already Have A Tank Called MY TANK/.test(e.toast()), e.toast());
  assert.ok(R("gd_name"), "back on the name step");
  assert.strictEqual(e.recs("tanks").length, 5, "nothing saved");
  // ✕ closes without saving; an outside tap does not close it
  R("ov").click(); await tick();
  assert.ok(R("gd_name"), "an outside tap keeps the steps");
  R("close").click(); await tick();
  assert.ok(R("gd_name") && /Tap ✕ again to close/.test(e.toast()), "a half-done setup: ✕ asks once " + e.toast());
  R("close").click(); await tick();
  assert.ok(!R("ov"), "✕ again closes"); assert.ok(/Nothing Was Saved/.test(e.toast()), e.toast());
  assert.strictEqual(e.recs("tanks").length, 5);
  // nothing typed yet: ✕ closes at once; on step 3 a picked size hides Skip And Create (Create Tank keeps what's picked)
  c._onbGuideOpen(); await tick(); R("close").click(); await tick();
  assert.ok(!R("ov"), "untouched: closes at once");
  c._onbGuideOpen(); await tick(); R("gdskip").click(); await tick(); R("gdskip").click(); await tick();
  assert.ok(R("gdskip"), "nothing picked: Skip And Create");
  e.root().querySelector('[data-gdvol="10"]').click(); await tick();
  assert.ok(!R("gdskip"), "a size picked: no Skip");
  c._state.modal = null; await e.render();
  // the dashboard keeps its plain welcome
  const src = require("./onb-boot").read("cards/animal-room-cards.js");
  assert.ok(/if \(!this\._onbOn\(\)\) return `<div class="first"><div class="big">Welcome To \$\{title\}<\/div>/.test(src));
  console.log("test300 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test300", err); process.exit(1); });
