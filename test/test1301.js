// Corkbark Care Guide screens in a fake browser: the home shows Your Animals (linked species with the animal names)
// and Recently Viewed (this phone, corkbark/guide.recent, last 10, newest first) above the search; a species page has
// "Can Share An Enclosure?" from ReptileGuide.share; Compare → search → both species side by side, every row marked
// "≠ Differs" or "= Same" in words (plus the diff class), ranges with their overlap or "No Overlap"; Pick Another.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { boot, sleep } = require("./reptile-app-rig.js");
const WWW = path.join(__dirname, "../apps/reptile/www");
const RG = require("../apps/reptile/www/rguide.js");
(async () => {
  const T = await boot({}, undefined, (w) => { w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); }; });
  const { w, $, $$, click, fill, toast } = T;
  const D = w.document;
  const type = async (id, v) => { fill(id, v); D.getElementById(id).dispatchEvent(new w.Event("input", { bubbles: true })); await sleep(30); };
  const main = () => $("main").textContent, sheet = () => $("#sheethost").textContent;
  const addFromGuide = async (name, q) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); await type("a_species", q); await click('#a_sugg [data-act="guse"]'); await click('[data-act="save"]'); assert.strictEqual(toast(), `✅ Added ${name}`); };
  await addFromGuide("Noodle", "ball python");
  await addFromGuide("Pretzel", "ball python");
  await addFromGuide("Kernel", "corn snake");
  // the guide home
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:guide"]'); await sleep(30);
  const heads = () => $$("main [role=heading]").map((h) => h.textContent);
  assert.deepStrictEqual(heads().slice(0, 2), ["Your Animals", "All Species"], heads().join("|"));
  assert.ok(!heads().includes("Recently Viewed"), "nothing viewed yet");
  const yours = $$("main .list")[0];
  assert.ok(/Ball Python\s*Noodle, Pretzel/.test(yours.textContent) && /Corn Snake\s*Kernel/.test(yours.textContent), yours.textContent);
  assert.ok($("#g_q") && $$("main [data-act=ggroup]").length > 5, "search and group chips still there");
  // a species page: Can Share An Enclosure?
  await click('main .list [data-act="gshow"][data-id="ball-python"]'); await sleep(30);
  const sh = $("#sheethost .gshare"); assert.ok(sh, "share block");
  assert.strictEqual(sh.querySelector("h3").textContent, "Can Share An Enclosure?");
  const exp = RG.share(RG.byId("ball-python"));
  assert.ok(sh.textContent.includes(exp.title) && sh.textContent.includes(exp.reason), sh.textContent);
  assert.ok(sh.classList.contains("ks-alone"));
  assert.deepStrictEqual(JSON.parse(w.localStorage.getItem("corkbark/guide.recent")), ["ball-python"]);
  // a group species shows its own words
  const grp = RG.data().find((e) => RG.share(e).kind === "group");
  await click('[data-act="close"]');
  assert.ok(heads().includes("Recently Viewed"), "Recently Viewed appears: " + heads().join("|"));
  // view 11 more species: the last 10, newest first
  const ids = RG.data().slice(0, 11).map((e) => e.id);
  for (const id of ids) { await click(`main [data-act="gshow"][data-id="${id}"]`); await sleep(20); await click('[data-act="close"]'); }
  const rec = JSON.parse(w.localStorage.getItem("corkbark/guide.recent"));
  assert.deepStrictEqual(rec, ids.slice().reverse().slice(0, 10));
  const rl = $$("main .list")[1];
  assert.strictEqual(rl.querySelectorAll("[data-act=gshow]").length, 10);
  assert.strictEqual(rl.querySelector("[data-act=gshow]").dataset.id, ids[10], "newest first");
  // re-viewing moves it to the top without a repeat
  await click(`main [data-act="gshow"][data-id="${ids[3]}"]`); await sleep(20); await click('[data-act="close"]');
  const rec2 = JSON.parse(w.localStorage.getItem("corkbark/guide.recent"));
  assert.strictEqual(rec2[0], ids[3]); assert.strictEqual(rec2.length, 10); assert.strictEqual(new Set(rec2).size, 10);
  // group species page
  await type("g_q", grp.n); await click(`#glist [data-act="gshow"][data-id="${grp.id}"]`); await sleep(20);
  assert.ok($("#sheethost .gshare.ks-group") && sheet().includes(RG.share(grp).reason), "group species: " + sheet());
  await click('[data-act="close"]'); await type("g_q", "");
  // Compare 2 Species
  await click('main [data-act="gshow"][data-id="ball-python"]'); await sleep(20);
  await click('#sheethost [data-act="gcompare"]');
  assert.ok(/Compare Ball Python With…/.test($("#shtitle").textContent));
  assert.ok($("#gc_res [data-act=gcmp]"), "same-group list first");
  assert.ok(!$('#gc_res [data-id="ball-python"]'), "not itself");
  D.getElementById("gc_q").focus(); await type("gc_q", "corn snake");
  assert.strictEqual($("#gc_res [data-act=gcmp]").dataset.id, "corn-snake");
  assert.strictEqual(D.activeElement && D.activeElement.id, "gc_q", "search box keeps focus");
  await click('#gc_res [data-act="gcmp"][data-id="corn-snake"]');
  assert.strictEqual($("#shtitle").textContent, "Ball Python Vs Corn Snake");
  const rows = $$("#sheethost .cmp-row"), want = RG.compare(RG.byId("ball-python"), RG.byId("corn-snake"));
  assert.strictEqual(rows.length, want.length);
  want.forEach((r, i) => {
    const el = rows[i];
    assert.ok(el.textContent.includes(r.label) && el.textContent.includes(r.a) && el.textContent.includes(r.b), el.textContent);
    assert.strictEqual(el.classList.contains("diff"), r.differs, r.label);
    assert.ok(el.querySelector(".cmp-mark").textContent === (r.differs ? "≠ Differs" : "= Same"), "text marker, not color alone");
    if (r.overlap) assert.strictEqual(el.querySelector(".cmp-o").textContent, r.overlap);
  });
  assert.ok(sheet().includes(`${want.filter((r) => r.differs).length} of ${want.length} rows differ`));
  await click('#sheethost [data-act="gcmpre"]');
  assert.ok($("#gc_q"), "Pick Another goes back to the search");
  await click('#sheethost .acts [data-act="gshow"]'); await sleep(20);
  assert.strictEqual($("#shtitle").textContent, "Ball Python", "back to the species page");
  await click('[data-act="close"]');
  console.log("test1301 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
