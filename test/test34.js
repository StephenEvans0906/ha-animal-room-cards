// App step 2: phone database (app/www/store.js) and the import screen (app/www/index.html + app.js).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const FS = require("../app/www/store.js");
const J = JSON.stringify;

const rec = (summary, d, status) => ({ summary, status: status || "needs_action", description: J(d) });
const backup = (over = {}) => J({
  format: "fish-room-backup", version: 1, exported: "2026-12-15T15:00:00.000Z",
  lists: {
    tanks: [rec("Blue Dreams", { id: "blue-dreams", name: "Blue Dreams", size: "10g (rack)", order: 2 }), rec("Murder Bowl 75g", { id: "mb", name: "Murder Bowl 75g", size: "75g", order: 1 }), rec("Guppery", { id: "gup", name: "Guppery", archived: true }, "completed")],
    log: [rec("wc", { id: "a", type: "wc" }), rec("sale", { id: "b", type: "sale" }), rec("dup", { id: "b", type: "note" }), { summary: "old", description: "not json" }],
    supplies: [rec("Prime", { id: "sup-1", qty: 1 })],
    notes: [rec("Page Settings", { id: "x" })],
    deleted: [rec("zz", { id: "zz", list: "log", deleted: 1 })],
    ...over,
  },
});

(async () => {
  // ---- parseBackup ----
  let p = FS.parseBackup(backup());
  assert.ok(p.ok, "valid backup parses");
  assert.strictEqual(J(p.counts), J({ tanks: 3, activeTanks: 2, archivedTanks: 1, log: 2, supplies: 1, deleted: 1 }), "counts: " + J(p.counts));
  assert.strictEqual(p.skipped.length, 2, "duplicate id and unreadable record skipped: " + J(p.skipped));
  assert.strictEqual(p.lists.tanks[2].status, "completed", "status kept");
  assert.ok(p.lists.tanks.every((x) => x.uid && x.uid.startsWith("local-")), "local uids assigned");
  assert.ok(!("notes" in p.lists), "HA-only notes are not imported");
  for (const [bad, msg] of [["", "not readable"], ["{}", "isn't a Fish Room backup"], [J({ format: "fish-room-backup", version: 2, lists: {} }), "newer version"], [J({ format: "fish-room-backup", version: 1 }), "no data"], [J({ format: "fish-room-backup", version: 1, lists: { log: {} } }), "log list is damaged"]]) {
    const r = FS.parseBackup(bad);
    assert.ok(!r.ok && r.error.includes(msg), `refuses ${J(bad).slice(0, 40)}: ${r.error}`);
  }

  // ---- store: import, read back, survive a damaged main file ----
  const files = {};
  const st = new FS.Store(FS.memoryBackend(files));
  await st.load();
  assert.ok(st.isEmpty(), "starts empty");
  const c = await st.importBackup(p);
  assert.strictEqual(c.log, 2, "import returns stored counts");
  assert.ok(files["log.json"] && files["log.json.new"] && files["meta.json"], "writes main + spare copy + meta");
  const st2 = await new FS.Store(FS.memoryBackend(files)).load();
  assert.strictEqual(J(st2.counts()), J(p.counts), "reloads the same data");
  assert.strictEqual(st2.meta.backupExported, "2026-12-15T15:00:00.000Z", "meta remembers the backup date");
  files["log.json"] = '[{"broken'; // crash mid-write
  const st3 = await new FS.Store(FS.memoryBackend(files)).load();
  assert.strictEqual(st3.counts().log, 2, "falls back to the spare copy");
  assert.ok(st3.problems.some((x) => x.includes("log.json")), "reports the damaged file");
  assert.strictEqual(st3.records("tanks")[0].data.name, "Blue Dreams", "records() parses descriptions");
  // a backend that loses writes is caught by the read-back check
  const lossy = FS.memoryBackend({}); lossy.write = async () => {};
  await assert.rejects(new FS.Store(lossy).importBackup(p), /didn't match/, "read-back check catches lost writes");

  // ---- the screen ----
  const html = fs.readFileSync(path.join(__dirname, "../app/www/index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async () => ({ json: async () => ({ number: 7, commit: "abcdef1234", date: "2026-12-15" }) });
  w.Element.prototype.scrollIntoView = () => {};
  w.scrollTo = () => {};
  w.eval(fs.readFileSync(path.join(__dirname, "../app/www/store.js"), "utf8"));
  w.eval(fs.readFileSync(path.join(__dirname, "../app/www/app.js"), "utf8"));
  const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => w.document.getElementById(id);
  const t = (id) => $(id).textContent.replace(/\s+/g, " ").trim();
  await tick();
  assert.ok(t("c_detail").includes("Nothing here yet"), "empty state");
  assert.ok(t("storage").includes("browser storage"), "preview shows it isn't phone storage");
  assert.strictEqual(t("build"), "Build 7 · abcdef1 · 2026-12-15", "build line");
  // paste: empty, bad, then good
  $("pasteopen").click(); $("pastego").click();
  assert.ok(t("msg").includes("Paste the backup first"), "empty paste refused");
  $("pastetext").value = '{"format":"something"}'; $("pastego").click();
  assert.ok($("msg").classList.contains("bad") && t("msg").includes("isn't a Fish Room backup"), "wrong file refused");
  $("pastetext").value = backup(); $("pastego").click();
  assert.ok(!$("preview").classList.contains("hidden"), "preview shown");
  assert.strictEqual([t("p_tanks"), t("p_log"), t("p_sup")].join(","), "3,2,1", "preview counts");
  assert.ok(t("p_detail").includes("2 records skipped"), "preview mentions skipped: " + t("p_detail"));
  assert.strictEqual(t("pgo"), "Import", "first import button");
  // cancel changes nothing
  $("pcancel").click();
  assert.ok(t("msg").includes("Nothing changed") && t("c_tanks") === "0", "cancel");
  $("pastego").click(); $("pgo").click(); await tick();
  assert.ok($("msg").classList.contains("ok") && t("msg") === "✅ Imported 3 tanks, 2 log entries and 1 supply.", "success message: " + t("msg"));
  assert.strictEqual([t("c_tanks"), t("c_log"), t("c_sup")].join(","), "3,2,1", "on-phone counts");
  assert.ok(t("c_detail").includes("2 active, 1 archived") && t("c_detail").includes("1 deletion marker"), "detail: " + t("c_detail"));
  assert.strictEqual([...w.document.querySelectorAll("#tanklist li")].map((li) => li.firstChild.textContent).join("|"), "Murder Bowl 75g|Blue Dreams", "active tanks listed in order");
  assert.ok($("pastebox").classList.contains("hidden"), "paste box closed after import");
  // second import says it replaces
  $("pasteopen").click(); $("pastetext").value = backup({ supplies: [] }); $("pastego").click();
  assert.strictEqual(t("pgo"), "Replace Phone Data", "replace wording when data exists");
  assert.ok(t("p_detail").includes("replaces what's on the phone"), "replace warning");
  $("pgo").click(); await tick();
  assert.strictEqual(t("c_sup"), "0", "replaced");
  // escaping: a tank name with HTML is shown as text
  $("pasteopen").click(); $("pastetext").value = backup({ tanks: [rec("x", { id: "x", name: "<img src=x onerror=alert(1)>" })] }); $("pastego").click(); $("pgo").click(); await tick();
  assert.ok(!w.document.querySelector("#tanklist img") && t("tanklist").includes("<img"), "tank names escaped");
  // data survives reopening the app
  const ls = w.localStorage;
  const again = await new FS.Store(FS.localStorageBackend(ls)).load();
  assert.strictEqual(again.counts().tanks, 1, "persisted in storage");
  console.log("test34 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
