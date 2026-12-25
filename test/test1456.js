// Leaflitter's Pet Sitter Sheet, the screens (test1456): More → Pet Sitter Sheet opens the shared screen with every
// colony picked; a colony popup's 🧾 Sitter Sheet opens it with only that colony; Android Back closes the sheet first (the
// popup under it stays); toasts show above it; Share PDF goes through the share sheet as base64 (%PDF); Copy As Text;
// saved details are in sitter.json and the backup file, a restore brings them back, an old backup without them restores
// and keeps the phone's, Undo Restore puts them back; an empty grove says to add a colony first; a store build carries
// the sheet, passes scripts/roomapp-store.js, and the adapter's strings have no store-forbidden words.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { boot, tick, check, done, read, ROOT } = require("./iso-boot.js");
const R = require("../scripts/roomapp-store.js");

async function seed(a, names) {
  const run = (s, d) => a.w.IsoScripts.runScript(a.w.IsoApp.store, s, d);
  await a.w.IsoApp.local.run(async () => { for (const n of names) { const r = await run("isopod_add", { species: n, count: "30" }); if (!r.ok) throw new Error(r.error); } });
  a.w.IsoApp.local.notify(); await tick(120);
}

(async () => {
  // ---- an empty grove ----
  const e = await boot();
  await e.tab("more");
  check(!!e.$('[data-app="sitter"]'), "More has a Pet Sitter Sheet row");
  await e.click('[data-app="sitter"]', 200);
  check(!e.w.document.getElementById("sitterov") && /Add A Colony First/.test(e.toast()), `an empty grove: no sheet, a toast says to add a colony first ("${e.toast()}")`);
  e.w.close();

  const a = await boot();
  const D = a.w.document, ov = () => D.getElementById("sitterov");
  await seed(a, ["Dairy Cow", "Rubber Ducky"]);
  // ---- More → Pet Sitter Sheet ----
  await a.tab("more");
  const row = a.$('[data-app="sitter"]');
  check(row && /Pet Sitter Sheet/.test(row.textContent) && row.tagName === "BUTTON", "the More row is a button named Pet Sitter Sheet");
  await a.click(row, 500);
  check(!!ov() && D.documentElement.classList.contains("sitter-open"), "the More row opens the full-screen sheet");
  const pressed = () => [...D.querySelectorAll("[data-stpick]")].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.textContent);
  check(pressed().length === 2, `from More every colony is picked (${pressed()})`);
  check(D.getElementById("sttitle").textContent === "Pet Sitter Sheet" && /Breeder Or Shop/.test(ov().textContent) && /your colonies/.test(ov().textContent), "the screen: title, Breeder Or Shop contact, \"your colonies\"");
  check(ov().style.getPropertyValue("--st-bg") === "#140b06" && ov().style.getPropertyValue("--st-accent") === "#b9eaa0", "the screen uses Leaflitter's earthy colors");
  await tick(400);
  check(/<svg/.test(D.getElementById("stprev").innerHTML), "the preview draws page 1");
  // a toast while it's open is above it
  const css = read("apps/isopod/src/index.html");
  check(/html\.sitter-open #toast \{ z-index: 2147483001; \}/.test(css), "while the sheet is open the toast sits above it");
  // ---- details typed and saved ----
  a.type(D.getElementById("st_on"), "Sam Keeper"); a.type(D.getElementById("st_op"), "555-0100"); a.type(D.getElementById("st_vn"), "Bug Barn"); a.type(D.getElementById("st_notes"), "Veggies are in the fridge drawer.");
  D.getElementById("stsave").click(); await tick(120);
  check(a.toast() === "✅ Sitter Details Saved", `Save Details toasts ("${a.toast()}")`);
  const fileKey = Object.keys(a.files).find((k) => /sitter\.json$/.test(k));
  const saved = fileKey ? JSON.parse(a.files[fileKey]) : {};
  check(saved.owner && saved.owner.name === "Sam Keeper" && saved.vet.name === "Bug Barn" && saved.v === 1, "saved to sitter.json on the phone, in the sheet's saved-settings shape");
  check(!a.lists().tanks.some((x) => /Sam Keeper/.test(x.description || "")) && !a.lists().log.some((x) => /Sam Keeper/.test(x.description || "")), "the details are not in the colony or log lists (which sync)");
  // ---- Share PDF ----
  a.shared.length = 0;
  D.getElementById("stpdf").click(); await tick(500);
  const pdf = a.shared.find((x) => x.name && /\.pdf$/.test(x.name));
  check(pdf && /^JVBER/.test(pdf.data) && Buffer.from(pdf.data, "base64").toString("latin1").startsWith("%PDF") && /\/Creator \(Leaflitter\)/.test(Buffer.from(pdf.data, "base64").toString("latin1")), "Share PDF writes base64 (%PDF, Creator Leaflitter) to the cache");
  check(a.shared.some((x) => x.share && x.share.files && /\.pdf$/.test(x.share.files[0])) && /^✅ Ready To Save: leaflitter-sitter-sheet-.*\.pdf$/.test(a.toast()), `…opens the share sheet and toasts ("${a.toast()}")`);
  // ---- Copy As Text ----
  let copied = ""; Object.defineProperty(a.w.navigator, "clipboard", { configurable: true, value: { writeText: async (t) => { copied = t; } } });
  D.getElementById("sttext").click(); await tick(300);
  check(/Dairy Cow/.test(copied) && copied.includes("Me: Sam Keeper, 555-0100") && copied.includes("Veggies are in the fridge drawer.") && a.toast() === "✅ Copied: Paste It Into A Message", "Copy As Text copies the sheet and toasts");
  // ---- Back closes it ----
  await a.back();
  check(!ov() && !D.documentElement.classList.contains("sitter-open") && a.left.n === 0, "Android Back closes the sheet (and doesn't leave the app)");

  // ---- a colony's popup: 🧾 Sitter Sheet ----
  await a.tab("colonies");
  await a.click('[data-open="Rubber Ducky"]', 120);
  const bs = a.$("#binsitter");
  check(bs && bs.closest(".foot") && bs.textContent === "🧾 Sitter Sheet" && bs.getAttribute("aria-label") === "Pet Sitter Sheet: Rubber Ducky", "a colony popup's footer has 🧾 Sitter Sheet");
  await a.click(bs, 500);
  check(!!ov() && JSON.stringify(pressed()) === JSON.stringify(["Rubber Ducky"]), `from a colony only that colony is picked (${pressed()})`);
  check(D.getElementById("st_on").value === "Sam Keeper", "the saved details come back when it opens again");
  await a.back();
  check(!ov() && a.card._state.open === "Rubber Ducky", "Back closes the sheet first; the colony popup under it stays");
  await a.back();
  check(!a.card._state.open, "a second Back closes the popup");

  // ---- backups ----
  const doc = await a.w.IsoApp.backupFile();
  check(doc.format === "isopod-backup" && doc.sitter && doc.sitter.owner.name === "Sam Keeper", "the backup file carries the sitter details");
  const text = JSON.stringify(doc);
  await a.w.IsoApp.sitterSave({ owner: { name: "Someone Else" } });
  await a.w.IsoApp.restore(text); await tick(60);
  check(/Pet Sitter Sheet details/.test(D.getElementById("sheetbody").textContent), "Restore This Backup? mentions the sitter details");
  D.getElementById("rgo").click(); await tick(300);
  check(a.w.IsoApp.sitterLoad().owner.name === "Sam Keeper" && /^✅ Restored/.test(a.toast()), "a restore brings the sitter details back");
  // Undo Restore puts back what was there before (Someone Else)
  await a.w.IsoApp.action("undorestore"); await tick(300);
  check(a.w.IsoApp.sitterLoad().owner.name === "Someone Else", "Undo Restore puts the earlier sitter details back");
  // an old backup (before the sheet): it restores, and the phone's details are kept
  const old = JSON.parse(text); delete old.sitter;
  await a.w.IsoApp.restore(JSON.stringify(old)); await tick(60);
  check(!/Pet Sitter Sheet details/.test(D.getElementById("sheetbody").textContent), "an old backup's restore sheet says nothing about sitter details");
  D.getElementById("rgo").click(); await tick(300);
  check(/^✅ Restored: 2 Colonies/.test(a.toast()) && a.w.IsoApp.sitterLoad().owner.name === "Someone Else", "an old backup without them restores, and the phone's details are kept");
  // damaged details in a backup come back clean
  const bad = JSON.parse(text); bad.sitter = { owner: { name: 7, phone: ["x"] }, from: "soon", skip: "all" };
  const rb = a.w.IsoApp.readBackup(JSON.stringify(bad));
  check(rb.ok && rb.sitter && rb.sitter.owner.name === "7" && rb.sitter.owner.phone === "" && rb.sitter.from === "" && Array.isArray(rb.sitter.skip), "damaged sitter details in a backup are cleaned, the backup still reads");
  // a fresh start reads them from the phone
  const b2 = await boot({ files: { ...a.files } });
  check(b2.w.IsoApp.sitterLoad().owner.name === "Someone Else", "the details are read back from the phone when the app starts");
  b2.w.close(); a.w.close();

  // ---- store build ----
  const bad2 = R.literals(read("apps/isopod/src/isositter.js")).filter((w) => R.FORBIDDEN.some(([re]) => re.test(w)));
  check(!bad2.length, `isositter.js: no store-forbidden words${bad2.length ? `: ${bad2.join(" | ")}` : ""}`);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "leaf-sitter-"));
  try {
    const leaf = path.join(tmp, "www");
    const b = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { cwd: ROOT, encoding: "utf8", env: { ...process.env, ISO_WWW: leaf, ISO_RELEASE: "1" } });
    check(b.status === 0 && ["lib/sitter.js", "lib/journal.js", "isositter.js"].every((f) => fs.existsSync(path.join(leaf, f))), "a Leaflitter store build has lib/sitter.js, lib/journal.js and isositter.js");
    const cfg = JSON.parse(read("apps/isopod/app.config.json"));
    const rl = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), leaf, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
    check(rl.status === 0, "the store build passes scripts/roomapp-store.js" + (rl.status ? `: ${rl.stderr}${rl.stdout}` : ""));
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  done("test1456");
})().catch((e) => { console.log("FAIL -", e && e.stack || e); process.exit(1); });
