// App shell fixes from the test campaign: backup preview, empty / partial backups, failed import, notices, toast height.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (summary, d) => ({ summary, status: "needs_action", description: J(d) });
const backup = (lists) => J({ format: "fish-room-backup", version: 1, exported: "2026-12-15T15:00:00.000Z", lists });
const full = { tanks: [rec("A", { id: "a", name: "A" })], log: [rec("wc", { id: "l1", type: "wc", date: "2026-12-01", tankId: "a" })], supplies: [rec("Prime", { id: "s1", qty: 1 })], deleted: [] };

async function boot(files, failWrites) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const st = { fail: failWrites || (() => false) };
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: {
    async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
    async writeFile({ path: p, data }) { if (st.fail(p)) throw new Error("disk full"); files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() {} } } };
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  const $ = (id) => w.document.getElementById(id);
  return { w, st, $, t: (id) => $(id).textContent.replace(/\s+/g, " ").trim(), hidden: (id) => $(id).classList.contains("hidden") };
}
const paste = async (a, text) => { a.$("pasteopen").click(); a.$("pastetext").value = text; a.$("pastego").click(); await tick(); };

(async () => {
  // an empty backup is refused; nothing to tap
  let files = {}, a = await boot(files);
  a.$("dataopen").click();
  await paste(a, backup({ tanks: [], log: [], supplies: [], deleted: [] }));
  assert.ok(a.hidden("preview") && /nothing in it/.test(a.t("msg")), "empty backup refused: " + a.t("msg"));

  // a backup looked at earlier is gone after going back to the card
  await paste(a, backup(full));
  assert.ok(!a.hidden("preview") && a.t("pgo") === "Import");
  a.$("back").click(); a.$("dataopen").click();
  assert.ok(a.hidden("preview") && a.hidden("pastebox") && a.$("pastetext").value === "", "preview dropped when leaving Phone Data");
  a.$("pgo").click(); await tick();
  assert.strictEqual(a.t("c_tanks"), "0", "the old preview can't be imported");

  // a backup with a list missing says what would be emptied
  await paste(a, backup(full)); a.$("pgo").click(); await tick(80);
  assert.strictEqual([a.t("c_tanks"), a.t("c_log"), a.t("c_sup")].join(), "1,1,1");
  assert.ok(!/deletion/.test(a.t("c_detail")), "no sync jargon for a normal user: " + a.t("c_detail"));
  await paste(a, backup({ tanks: full.tanks }));
  assert.ok(/no log entries or supplies/.test(a.t("p_detail")) && /emptied/.test(a.t("p_detail")) && a.t("pgo") === "Replace Everything", "partial backup warning: " + a.t("p_detail"));
  a.$("pcancel").click();

  // an import that fails part-way: the screen shows what is really saved, and says so
  await paste(a, backup({ tanks: [rec("B", { id: "b", name: "B" }), rec("C", { id: "c", name: "C" })], log: [], supplies: [], deleted: [] }));
  a.st.fail = (p) => /log\.json\.new$/.test(p);
  a.$("pgo").click(); await tick(120);
  a.st.fail = () => false;
  assert.ok(a.$("msg").classList.contains("bad") && /didn't finish/.test(a.t("msg")), "failure reported: " + a.t("msg"));
  assert.strictEqual(a.t("c_tanks"), String(JSON.parse(files["fishroom/tanks.json"]).length), "counts match what is on disk after a failed import");
  const names = () => [...a.$("cardhost").querySelector("fish-room-card").shadowRoot.querySelectorAll(".tile .tname, .tile b")].map((x) => x.textContent).join("|");
  const disk = JSON.parse(files["fishroom/tanks.json"]).map((x) => x.summary);
  a.$("back").click(); await tick();
  for (const n of disk) assert.ok(a.$("cardhost").querySelector("fish-room-card").shadowRoot.textContent.includes(n), `the card shows ${n} (what is saved): ${names()}`);

  // damaged data is announced on the main screen, and still there when Phone Data is opened
  files = { "fishroom/tanks.json": '[{"broken', "fishroom/tanks.json.new": J(full.tanks) };
  a = await boot(files);
  assert.ok(!a.hidden("toast") && /damaged/.test(a.t("toasttext")), "notice shown over the card: " + a.t("toasttext"));
  a.$("dataopen").click();
  assert.ok(a.$("msg").classList.contains("warn") && /damaged/.test(a.t("msg")), "and kept on Phone Data");
  a.$("back").click(); a.$("dataopen").click();
  assert.ok(a.hidden("msg") || !/damaged/.test(a.t("msg")), "shown once");

  // popups end above the toast: never less than the usual gap
  const card = a.$("cardhost").querySelector("fish-room-card");
  assert.ok(parseInt(card.style.getPropertyValue("--arc-overlay-bottom"), 10) >= 96, "popup gap set");
  console.log("test49 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
