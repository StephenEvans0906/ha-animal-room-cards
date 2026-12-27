// Corkbark's Pet Sitter Sheet in the app (jsdom): More → Pet Sitter Sheet opens the shared screen with every active
// animal picked; an animal page's Pet Sitter Sheet button opens it with only that animal; Android Back (the app's back())
// closes the sheet first and leaves the screen under it as it was; Save Details toasts and keeps the contacts in
// Corkbark's own settings (local: in the backup file, restored from it; an old backup without them restores clean);
// Share PDF (Creator Corkbark, never Siphon) and Copy As Text toast; the preview draws; and a store build of Corkbark
// with the sheet passes scripts/roomapp-store.js.
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { boot, sleep } = require("./reptile-app-rig.js");
const ROOT = path.join(__dirname, "..");
const WWW = path.join(ROOT, "apps/reptile/www");
const it = (summary, d) => ({ uid: "u-" + summary, summary, status: "needs_action", description: JSON.stringify(d) });
let k = 0;
const log = (d) => it("x" + (++k), { sortKey: Date.parse(d.date) + k, ts: Date.parse(d.date) + k, ...d });
const store = () => ({
  "reptileroom/animals.json": JSON.stringify([
    it("Noodle", { id: "noodle", species: "Ball Python", feedDays: 7, prey: "Small Mouse" }),
    it("Fern", { id: "fern", species: "Crested Gecko", feedMode: "log", care: { mist: 2 } }),
    it("Old Timer", { id: "old", species: "Corn Snake", archived: true }),
  ]),
  "reptileroom/log.json": JSON.stringify([log({ type: "feed", animalId: "noodle", date: "2026-12-19", prey: "Small Mouse", count: 1 }), log({ type: "care", animalId: "fern", care: "mist", date: "2026-12-24" })]),
  "reptileroom/settings.json": JSON.stringify({ feedDay: 6 }),
});
const setup = (w) => {
  w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
  w.__noLinkFile = true;
};
const NOW = new Date(2026, 11, 24, 10, 0).getTime();

(async () => {
  const t = await boot(store(), NOW, setup);
  const { w, $, $$, click } = t;
  const pressed = () => $$("[data-stpick]").filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.dataset.stpick);
  // 1. More → Pet Sitter Sheet: every active animal picked, the archived one offered but not picked
  await click('[data-act="tab"][data-t="more"]');
  const row = $('[data-act="more:sitter"]');
  assert.ok(row && /Pet Sitter Sheet/.test(row.textContent), "a More row");
  assert.ok(!$('[data-act="more:sitter"]').closest(".studio"), "in the app's own list");
  await click(row); await sleep(60);
  assert.ok(w.SitterSheet.isOpen() && $("#sitterov"), "the sheet's screen opens");
  assert.strictEqual($("#sttitle").textContent, "Pet Sitter Sheet");
  assert.deepStrictEqual(pressed(), ["noodle", "fern"]);
  assert.ok(/Old Timer \(Archived\)/.test($("#sitterov").textContent));
  assert.strictEqual($("#sitterov").style.getPropertyValue("--st-accent"), "#f0a344", "Corkbark's theme");
  assert.ok(/Emergency Vet/.test($("#sitterov").textContent));
  assert.ok($$("#sitterov button").every((b) => /stx|stchip|stbtn/.test(b.className)), "only the sheet's own buttons (48 px targets)");
  // the preview draws page 1
  await sleep(400);
  assert.ok($("#stprev svg"), "a preview: " + $("#stprev").textContent);
  assert.ok(/Page 1 Of/.test($("#stpgn").textContent));
  // 2. Back closes the sheet first; the More screen is still there
  assert.strictEqual(w.__reptileBack(), true);
  await sleep(30);
  assert.ok(!w.SitterSheet.isOpen() && !$("#sitterov"), "Back closed the sheet");
  assert.strictEqual(t.R.ui.tab, "more"); assert.ok($('[data-act="more:sitter"]'), "still on More");
  // 3. an animal's page: Details → Pet Sitter Sheet picks only that animal
  await click('[data-act="tab"][data-t="animals"]');
  await click('[data-act="animal"][data-id="fern"]');
  await click('[data-act="atab"][data-t="details"]');
  const btn = $('[data-act="sitter"][data-id="fern"]');
  assert.ok(btn && /📋 Pet Sitter Sheet/.test(btn.textContent), "an action on the animal's page");
  await click(btn); await sleep(60);
  assert.deepStrictEqual(pressed(), ["fern"], "only that animal");
  // 4. contacts: Save Details toasts and lands in Corkbark's settings (saved to the phone)
  const fill = (id, v) => { const el = w.document.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("change")); };
  fill("st_on", "Sam Keeper"); fill("st_op", "555-0100"); fill("st_vn", "Desert Exotics Vet"); fill("st_vp", "555-0199"); fill("st_notes", "Mice are in the garage freezer, top shelf.");
  await click("#stsave"); await sleep(40);
  assert.strictEqual(t.toast(), "✅ Sitter Details Saved");
  assert.strictEqual(t.R.db.settings.sitter.owner.name, "Sam Keeper");
  assert.strictEqual(JSON.parse(w.localStorage.getItem("reptileroom/settings.json")).sitter.vet.phone, "555-0199", "on the phone");
  assert.strictEqual(t.R.db.settings.feedDay, 6, "the other settings are kept");
  await click("#stsave"); await sleep(20);
  assert.strictEqual(t.toast(), "✅ Sitter Details Already Saved");
  // 5. Share PDF and Copy As Text toast; the PDF is Corkbark's
  await click("#stall"); await sleep(20);
  assert.deepStrictEqual(pressed(), ["noodle", "fern", "old"]);
  await click('[data-stpick="old"]'); await sleep(20);
  assert.strictEqual(t.toast(), "Left Out Old Timer (Archived)");
  await click("#stpdf"); await sleep(300);
  assert.strictEqual(t.toast(), "✅ PDF Saved");
  const dl = w.__lastDownload, bin = Buffer.from(dl.base64, "base64").toString("latin1");
  assert.ok(/^corkbark-sitter-sheet-\d{4}-\d{2}-\d{2}\.pdf$/.test(dl.name), dl.name);
  assert.strictEqual(dl.mime, "application/pdf");
  assert.ok(bin.startsWith("%PDF-") && /\/Creator \(Corkbark\)/.test(bin) && !/Siphon/.test(bin), "Creator Corkbark, never Siphon");
  await click("#sttext"); await sleep(200);
  assert.strictEqual(t.toast(), "✅ Copied: Paste It Into A Message");
  const text = w.__lastCopy;
  assert.ok(/^Pet Sitter Sheet: December 25, 2026 – December 30, 2026 \(6 Days, Back December 31, 2026\)/.test(text), text.slice(0, 80));
  assert.ok(/Me: Sam Keeper, 555-0100/.test(text) && /Emergency Vet: Desert Exotics Vet, 555-0199/.test(text));
  assert.ok(/== Noodle \(Ball Python\) ==/.test(text) && /Feed: 1 Small Mouse On Saturday/.test(text), text);
  assert.ok(/Mist: Every 2 Days/.test(text) && !/Old Timer/.test(text) && /Made with Corkbark\./.test(text));
  // closing (✕) keeps what was typed
  fill("st_bn", "Alex"); await click("#stclose"); await sleep(40);
  assert.ok(!$("#sitterov")); assert.strictEqual(t.R.db.settings.sitter.backup.name, "Alex"); assert.strictEqual(t.toast(), "✅ Sitter Details Saved");
  // 6. the backup file carries them; restore brings them back; an old backup without them restores clean
  const file = await t.R.db.exportBackup(new Date(NOW));
  assert.strictEqual(JSON.parse(file).settings.sitter.owner.phone, "555-0100");
  const t2 = await boot({}, NOW, setup);
  t2.R.importText(file); await t2.click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(t2.R.db.settings.sitter.vet.name, "Desert Exotics Vet");
  await t2.click('[data-act="tab"][data-t="more"]'); await t2.click('[data-act="more:sitter"]'); await sleep(60);
  assert.strictEqual(t2.$("#st_on").value, "Sam Keeper", "restored contacts fill the sheet");
  t2.w.SitterSheet.close();
  const old = JSON.parse(file); delete old.settings.sitter;
  const t3 = await boot({}, NOW, setup);
  t3.R.importText(JSON.stringify(old)); await t3.click('[data-act="save"]'); await sleep(40);
  assert.strictEqual(t3.R.model.animals.length, 3); assert.ok(!("sitter" in t3.R.db.settings), "an old backup: nothing made up");
  await t3.click('[data-act="tab"][data-t="more"]'); await t3.click('[data-act="more:sitter"]'); await sleep(60);
  assert.strictEqual(t3.$("#st_on").value, ""); assert.strictEqual(t3.toast(), "✅ Restored 3 Animals And 2 Log Entries");
  t3.w.SitterSheet.close();
  // the sheet's settings never go to the Home Assistant link: the link code never names them
  assert.ok(!/sitter/i.test(fs.readFileSync(path.join(ROOT, "apps/reptile/link/rlink.js"), "utf8")), "the link doesn't sync the sitter details");

  // 7. a store build of Corkbark with the sheet passes (configure.js copies sitter.js and journal.js in)
  const R = require("../scripts/roomapp-store.js");
  for (const f of ["rsitter.js", "sitter.js", "journal.js"]) {
    const bad = R.literals(R.strip(fs.readFileSync(path.join(WWW, f), "utf8"))).filter((s) => R.FORBIDDEN.some(([re]) => re.test(s)));
    assert.deepStrictEqual(bad, [], `${f}: no store-forbidden words`);
  }
  assert.strictEqual(fs.readFileSync(path.join(WWW, "sitter.js"), "utf8"), fs.readFileSync(path.join(ROOT, "app/www/sitter.js"), "utf8"), "configure.js copied the shared core");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cork-sitter-"));
  try {
    const cork = path.join(tmp, "www");
    fs.cpSync(WWW, cork, { recursive: true }); fs.rmSync(path.join(cork, "link.js"), { force: true });
    fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
    const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
    const rc = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), cork, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
    assert.strictEqual(rc.status, 0, "Corkbark store build passes: " + rc.stderr + rc.stdout);
    assert.ok(/Pet Sitter Sheet/.test(fs.readFileSync(path.join(cork, "rapp.js"), "utf8")), "the store build keeps the sheet (free for everyone)");
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  console.log("test1454 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
