// Corkbark app: Share Animal (📸 on the animal page: preview, Square / Story, colors, Hide Weight / Age, the picture's
// file and toast, choices kept) and the Growth tab (weight and length charts, tap a point for its date and value, ‹ ›
// steps, sheds, feedings a month, the gentle long-gap note only with 4+ feedings), plus the Hatched and Length fields.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
(async () => {
  const t = await boot();
  await t.addAnimal("Noodle", { a_species: "Ball Python", a_morph: "Piebald", a_hatch: "2024-06-10", a_acq: "2024-08-01", a_enc: "4×2×2 ft PVC" });
  await t.click('[data-act="animal"]');
  assert.strictEqual(t.$("h1").textContent, "Noodle");
  const logVia = async (btn, date, fields = {}) => { await t.click(btn); t.fill("f_date", date); for (const [k, v] of Object.entries(fields)) t.fill(k, v); await t.click('[data-act="save"]'); assert.ok(/^✅?\s?Logged/.test(t.toast()) || /Logged/.test(t.toast()), "logged: " + t.toast()); };
  await logVia('.qgrid [data-kind="weight"]', "2026-03-01", { f_g: "900", f_len: "40" });
  await logVia('.qgrid [data-kind="weight"]', "2026-09-01", { f_g: "1100", f_len: "44.5" });
  await logVia('.qgrid [data-kind="weight"]', "2026-12-01", { f_g: "1240" });
  // (the quick Shed logs today at once, corktrust #21: a dated shed goes through the form under More)
  for (const d of ["2026-05-01", "2026-06-10"]) { await t.click('.qgrid [data-kind="more"]'); await t.click('[data-act="pickk"][data-v="shed"]'); await logVia('#sheethost [data-act="pickk"][data-v="shed"]', d); }
  // three feedings so far: no note, however long ago
  for (const d of ["2026-10-01", "2026-10-08", "2026-10-15"]) await logVia('.qgrid [data-kind="more"]', d);
  // Details: Hatched
  await t.click('[data-act="atab"][data-t="details"]');
  assert.ok(/HatchedJun 10, 2024/.test(t.$(".kv").textContent), "Details shows Hatched");
  // Growth
  await t.click('[data-act="atab"][data-t="growth"]');
  const sects = t.$$(".sect").map((e) => e.textContent);
  assert.deepStrictEqual(sects, ["Weight", "Length", "Sheds", "Feedings A Month"]);
  assert.ok(!t.$(".gnote"), "3 feedings: no Longer Than Usual note");
  const gread = (i) => t.$$(".gval")[i].textContent;
  assert.ok(/^Now 1240 g \(43\.7 oz\)/.test(gread(0)), gread(0));
  assert.strictEqual(gread(1), "Now 44.5 in · Sep 1, 2026", "length: the newest");
  assert.ok(t.$$(".gchart")[0].querySelector(".gshed"), "sheds marked on the weight chart");
  // tap a point: the nearest to the tap (here the left edge) shows its date and value
  t.w.__chartFrac = 0; await t.click(t.$$(".gchart")[0]); delete t.w.__chartFrac;
  assert.strictEqual(gread(0), "900 g (31.7 oz) · Mar 1, 2026");
  await t.click(t.$$('[data-act="gstep"][data-c="w"]')[1]);
  assert.strictEqual(gread(0), "1100 g (38.8 oz) · Sep 1, 2026", "› steps to the next point");
  await t.click(t.$$('[data-act="gstep"][data-c="w"]')[1]); await t.click(t.$$('[data-act="gstep"][data-c="w"]')[1]);
  assert.strictEqual(gread(0), "1240 g (43.7 oz) · Dec 1, 2026", "stops at the last point");
  // sheds and feedings
  const shed = t.$$(".card")[2].textContent;
  assert.ok(/2 Sheds Logged/.test(shed) && /Every ~40 Days On Average/.test(shed) && /Last Shed/.test(shed), shed);
  assert.ok(/3 In The Last 12 Months/.test(gread(2)), gread(2));
  t.w.__chartFrac = 0.85; await t.click(t.$$(".gchart")[2]); delete t.w.__chartFrac;
  assert.strictEqual(gread(2), "0 Feedings · Nov 2026");
  // a 4th feeding, then a long wait: the gentle note (the animal's own rhythm: every 7 days)
  await logVia('.qgrid [data-kind="more"]', "2026-10-22");
  await t.click('[data-act="atab"][data-t="growth"]');
  const note = t.$(".gnote"); assert.ok(note, "the note with 4 feedings and 63 days since");
  assert.strictEqual(note.textContent, "🍽️ Longer Than Usual Since Last Meal63 days since the last meal on Oct 22. Noodle usually eats about every 7 days.");
  // the Weight card on Overview links here
  await t.click('[data-act="atab"][data-t="overview"]'); assert.ok(t.$('.link[data-act="atab"][data-t="growth"]'));

  // Share Animal
  await t.click('.appbar [data-act="sharea"]');
  assert.strictEqual(t.$(".sheet h2").textContent, "Share Noodle");
  const prev = () => t.$(".sprev svg").outerHTML;
  assert.ok(/viewBox="0 0 1080 1080"/.test(prev()), "Square first");
  for (const s of ["Noodle", "Ball Python", "Piebald", "2 Years 6 Months", "1,240 g (43.7 oz)", "4×2×2 ft PVC", "Fed 4 Times", "2 Sheds", "Made With Corkbark"]) assert.ok(prev().includes(s), "preview shows " + s);
  assert.ok(/No photo yet/.test(t.$(".sheet").textContent));
  const chip = (act, v) => t.$(`[data-act="${act}"][data-v="${v}"]`);
  assert.strictEqual(chip("shtog", "weight").getAttribute("aria-pressed"), "true");
  await t.click(chip("shtog", "weight")); await t.click(chip("shtog", "age"));
  assert.ok(!prev().includes("1,240 g") && !prev().includes("2 Years 6 Months") && !prev().includes("Owned Since"), "weight and age hidden");
  assert.strictEqual(chip("shtog", "weight").getAttribute("aria-pressed"), "false");
  await t.click(chip("shlay", "story")); assert.ok(/viewBox="0 0 1080 1920"/.test(prev()), "Story");
  await t.click(chip("shtheme", "sand")); assert.ok(prev().includes("#f7efe2"), "Sand colors");
  await t.click('[data-act="shgo"]'); await t.sleep(20);
  assert.strictEqual(t.toast(), "✅ Picture Saved");
  assert.strictEqual(t.w.__lastShare.name, "corkbark-noodle-story-2026-12-24.png");
  assert.strictEqual(JSON.stringify(t.w.__lastShare.facts.tiles.map((x) => x.label)), "[\"Enclosure\"]");
  // choices are kept for next time
  await t.click('[data-act="close"]'); await t.click('.appbar [data-act="sharea"]');
  assert.ok(/viewBox="0 0 1080 1920"/.test(prev()) && chip("shtog", "weight").getAttribute("aria-pressed") === "false", "kept");
  await t.click(chip("shtog", "weight")); await t.click(chip("shtog", "age")); await t.click(chip("shlay", "square"));
  // every button in the sheet is a 48px target (CSS) and Title Case
  t.$$(".sheet button").forEach((b) => { const txt = b.textContent.trim(); if (txt && !/^[✕‹›]/.test(txt)) assert.ok(/^[^a-z]/.test(txt), "Title Case: " + txt); });
  await t.click('[data-act="close"]');

  // a photo: drawn whole on the picture
  const store = t.dump();
  const t2 = await boot(store);
  const id = t2.R.model.active[0].id;
  await t2.R.db.setPhoto(id, "data:image/png;base64,iVBORw0KGgo=");
  const t3 = await boot(t2.dump());
  await t3.click('[data-act="animal"]'); await t3.click('.appbar [data-act="sharea"]');
  const p3 = t3.$(".sprev svg").outerHTML;
  assert.ok(/class="whole"[^>]*preserveAspectRatio="xMidYMid meet"/.test(p3), "the photo whole");
  assert.ok(!/No photo yet/.test(t3.$(".sheet").textContent));
  // the animal's record keeps Hatched; a weight entry keeps its length
  assert.ok(t.R.model.active[0].hatched === "2024-06-10", "hatched saved");
  assert.strictEqual(JSON.stringify(t.R.model.active[0].logs.filter((l) => l.d.lengthIn).map((l) => l.d.lengthIn)), "[40,44.5]");
  console.log("test1341 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
