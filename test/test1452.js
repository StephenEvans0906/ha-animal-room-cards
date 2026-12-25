// Pet Sitter Sheet in Siphon, the app (jsdom, Siphon Free: no Pro gate): More → Pet Sitter Sheet opens the screen with
// every tank picked; a tank page's ⋮ → Pet Sitter Sheet opens it with only that tank; Android Back closes it first (the
// tank page stays); Save Details writes sitter.json and toasts; Share PDF goes to the share sheet (a real PDF file);
// Copy As Text copies the sheet; the saved contacts go into the Full Backup export, the weekly automatic backup and come
// back with a restore (Replace Everything), an old backup without them still imports (and keeps the phone's); the
// dashboard's export (no app hook) has no sitter part.
const assert = require("assert");
const { boot, seed, tick } = require("./app-boot");

(async () => {
  let copied = null, shared = 0;
  const h = await boot({ pro: false, extra: ["cards/journal.js", "app/www/sitter.js", "app/www/sitter-siphon.js"], before: (w) => {
    w.Capacitor.Plugins.Share.share = async () => { shared++; };
    w.Capacitor.Plugins.Clipboard = { async write({ string }) { copied = string; } };
  } });
  await seed(h);
  const { w, $, R, card, files } = h, D = w.document;
  const wait = async (fn, what, ms = 3000) => { for (let i = 0; i < ms / 20; i++) { if (fn()) return; await tick(20); } throw new Error(`waited for ${what}`); };
  const ov = () => D.getElementById("sitterov");
  const picked = () => [...D.querySelectorAll("[data-stpick]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);
  const typeIn = (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new w.Event("change")); };

  // 1. More → Pet Sitter Sheet: every tank picked; Back closes it, back on More
  await h.tap($("nav_more"));
  const row = $("morehome").querySelector('[data-more="sitter"]');
  assert.ok(row && /Pet Sitter Sheet/.test(row.textContent), "the More row");
  assert.ok(!/PRO/.test(row.textContent), "free: no Pro mark");
  row.click(); await wait(ov, "the screen");
  assert.strictEqual(D.getElementById("sttitle").textContent, "Pet Sitter Sheet");
  assert.strictEqual(JSON.stringify(picked().sort()), JSON.stringify(["Black Rose", "Lotl Lounge", "Murder Bowl"]));
  assert.ok(/Fish Store Or Vet/.test(ov().textContent), "Siphon's vet label");
  assert.strictEqual(ov().style.getPropertyValue("--st-accent"), "#5fe0d0", "Siphon's colors");
  await wait(() => D.querySelector("#stprev svg"), "the preview");
  // Save Details: sitter.json, a toast
  typeIn("st_on", "Sam"); typeIn("st_op", "555-0100"); typeIn("st_vn", "Aqua World"); typeIn("st_vp", "555-0199");
  D.getElementById("stsave").click(); await wait(() => files["fishroom/sitter.json"], "saved");
  await wait(() => h.toast() === "✅ Sitter Details Saved", `the save toast (${h.toast()})`);
  const saved = JSON.parse(files["fishroom/sitter.json"]);
  assert.strictEqual(saved.owner.phone, "555-0100"); assert.strictEqual(saved.vet.name, "Aqua World");
  // Share PDF: a PDF file to the share sheet
  D.getElementById("stpdf").click();
  await wait(() => shared === 1, "shared");
  const pdfName = Object.keys(files).find((k) => /^share\/siphon-sitter-sheet-.*\.pdf$/.test(k));
  assert.ok(pdfName, Object.keys(files).join(","));
  const bin = Buffer.from(files[pdfName], "base64").toString("latin1");
  assert.ok(bin.startsWith("%PDF-") && /\/Creator \(Siphon\)/.test(bin), "a Siphon PDF");
  await wait(() => /^✅ Shared Pet Sitter Sheet/.test(h.toast()), `the PDF toast (${h.toast()})`);
  // Copy As Text
  D.getElementById("sttext").click(); await wait(() => copied, "copied");
  assert.ok(copied.startsWith("Pet Sitter Sheet: ") && copied.includes("Me: Sam, 555-0100") && copied.includes("Fish Store Or Vet: Aqua World, 555-0199") && copied.includes("== Black Rose"), copied.slice(0, 300));
  await wait(() => h.toast() === "✅ Copied: Paste It Into A Message", "the copy toast");
  assert.ok(await h.back(), "Back: handled"); await wait(() => !ov(), "closed");
  assert.ok(!$("dataview").classList.contains("hidden") && $("datatitle").textContent === "More", "back on More");

  // 2. a tank page's ⋮ → Pet Sitter Sheet: only that tank; Back closes the sheet and the tank page stays
  await h.tap($("nav_tanks"));
  const rose = card()._model().tanks.find((t) => t.name === "Black Rose");
  await h.tap(R(`[data-open="${rose.uid}"]`));
  await h.tap("#tpmenu");
  const item = R(`.amenu [data-sitter="${rose.id}"]`);
  assert.ok(item && item.getAttribute("role") === "menuitem" && /Pet Sitter Sheet/.test(item.textContent), "the ⋮ item");
  await h.tap(item); await wait(ov, "the screen from ⋮");
  assert.strictEqual(JSON.stringify(picked()), JSON.stringify(["Black Rose"]), "only that tank picked");
  assert.strictEqual(D.getElementById("st_on").value, "Sam", "the saved contacts are filled in");
  assert.ok(!R(".amenu"), "the menu closed");
  assert.ok(await h.back(), "Back: handled"); await wait(() => !ov(), "closed");
  assert.strictEqual(card()._state.open, rose.uid, "the tank page is still there");

  // 3. backups: the Full Backup export, the automatic backup
  const json = card()._exportData("json").text, doc = JSON.parse(json);
  assert.ok(doc.sitter && doc.sitter.owner.name === "Sam" && doc.sitter.vet.phone === "555-0199", "in the Full Backup");
  const hook = w.ARC.fishBackupExtra; delete w.ARC.fishBackupExtra;
  assert.ok(!("sitter" in JSON.parse(card()._exportData("json").text)), "the dashboard (no app hook): no sitter part");
  w.ARC.fishBackupExtra = hook;
  await w.SiphonAutoBackup(); await wait(() => files["fishroom/auto-backup.json"], "the automatic backup");
  assert.strictEqual(JSON.parse(files["fishroom/auto-backup.json"]).sitter.owner.phone, "555-0100", "in the automatic backup");
  // the parsed backup carries it (Cloud Backup and the restores read it through parseBackup)
  assert.strictEqual(w.FishStore.parseBackup(json).sitter.owner.name, "Sam");
  assert.strictEqual(w.FishStore.parseBackup(JSON.stringify({ ...doc, sitter: undefined })).sitter, null);

  // 4. restore: change the contacts, import the backup (Replace Everything): the contacts come back
  const restore = async (text) => {
    await h.tap($("nav_more")); w.document.querySelector('[data-more="backup"]').click(); await tick(60);
    $("pasteopen").click(); $("pastetext").value = text; $("pastego").click(); await tick(80);
    assert.ok(!$("preview").classList.contains("hidden"), `the preview (${$("msg").textContent})`);
    $("pgo").click(); await wait(() => /Imported/.test($("msg").textContent), `imported (${$("msg").textContent})`);
  };
  await h.tap($("nav_more")); $("morehome").querySelector('[data-more="sitter"]').click(); await wait(ov, "the screen");
  typeIn("st_on", "Someone Else"); typeIn("st_op", ""); D.getElementById("stsave").click();
  await wait(() => JSON.parse(files["fishroom/sitter.json"]).owner.name === "Someone Else", "changed");
  assert.ok(await h.back()); await wait(() => !ov(), "closed");
  await restore(json);
  assert.strictEqual(JSON.parse(files["fishroom/sitter.json"]).owner.name, "Sam", "the backup's contacts are back");
  assert.strictEqual(JSON.parse(files["fishroom/sitter.json"]).owner.phone, "555-0100");
  await h.tap($("nav_more")); $("morehome").querySelector('[data-more="sitter"]').click(); await wait(ov, "the screen");
  assert.strictEqual(D.getElementById("st_on").value, "Sam", "the screen shows the restored contacts");
  assert.ok(await h.back()); await wait(() => !ov(), "closed");
  // an old backup (no sitter part) still imports, and the phone's contacts stay
  const old = { ...doc }; delete old.sitter;
  await restore(JSON.stringify(old));
  assert.ok(/Imported 3 tanks/.test($("msg").textContent), $("msg").textContent);
  assert.strictEqual(JSON.parse(files["fishroom/sitter.json"]).owner.name, "Sam", "kept");
  console.log("test1452 ok: Siphon's Pet Sitter Sheet (More, tank ⋮, Back, save, PDF, copy, backups and restore)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
// (the sheet sits over everything: while it is open Siphon's toast is lifted above it)
{
  const css = require("fs").readFileSync(require("path").join(__dirname, "..", "app/www/index.html"), "utf8");
  const z = +(/html\.sitter-open \.toast \{ z-index: (\d+)/.exec(css) || [])[1], core = require("fs").readFileSync(require("path").join(__dirname, "..", "app/www/sitter.js"), "utf8");
  const zs = +/#sitterov\{position:fixed;top:0;right:0;bottom:0;left:0;z-index:(\d+)/.exec(core)[1];
  if (!(z > zs) || !/classList\.add\("sitter-open"\)/.test(core) || !/classList\.remove\("sitter-open"\)/.test(core)) throw new Error("test1452: the toast must show above the open Pet Sitter Sheet");
  console.log("ok - the toast shows above the open sheet");
}
