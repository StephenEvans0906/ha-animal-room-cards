// The restore sheets' "would be lost" line (Duet E15 #4 and E16 #5, Dec 31 2026; test6906): the sample tanks / animals and
// their entries never count as the keeper's data that would be lost, and supplies (Siphon, Leaflitter) and the freezer's
// feeder sizes (Corkbark) on this phone only are named with the rest.
const path = require("path"), fs = require("fs"), REPO = path.join(__dirname, "..");
const assert = require("assert");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
async function boot({ files = {}, perm = "granted", grant = false } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.fetch = async () => { throw new Error("offline"); };
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder;
  const asked = [], plans = [], toasts = [];
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async rename() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return {}; } },
    Share: { async share() { return {}; } },
    App: { addListener() { return { remove() {} }; } },
    LocalNotifications: { async checkPermissions() { return { display: perm }; }, async requestPermissions() { asked.push(Date.now()); if (grant) perm = "granted"; return { display: perm }; }, async cancel() {}, async schedule() { return {}; }, async getPending() { return { notifications: [] }; }, async registerActionTypes() {}, addListener() { return { remove() {} }; }, async createChannel() {} },
    SiphonReminders: { async set({ plan }) { plans.push(JSON.parse(plan)); return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: perm === "granted", next: 0 }; }, async openSettings() {}, async test() {}, addListener() { return { remove() {} }; } },
  } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  w.SiphonPro.active = true;
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const restore = async (text) => { $("pasteopen").click(); $("pastetext").value = text; $("pastego").click(); await tick(60); if ($("preview").classList.contains("hidden")) return false; $("pgo").click(); await tick(600); return true; };
  const toast = () => ($("toasttext") || {}).textContent || "";
  return { w, files, $, card, restore, asked, plans, toast, send: (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response) };
}
(async () => {
  const rec = (summary, d) => ({ uid: "u-" + summary, summary, status: "needs_action", description: J(d) });
  // ---- Siphon: only the samples on the phone: no loss line ----
  const bk = J({ format: "fish-room-backup", version: 1, lists: { tanks: [rec("My Reef", { id: "r1", name: "My Reef", group: "Fish" })], log: [rec("Fed", { id: "e1", tankId: "r1", type: "feed", date: "2026-12-01" })], supplies: [], deleted: [] } });
  let h = await boot({});
  h.w.document.dispatchEvent(new h.w.CustomEvent("siphon-samples")); await tick(2500);
  assert.ok(JSON.parse(h.files["fishroom/tanks.json"]).some((x) => /^Sample: /.test(x.summary)), "samples in");
  const preview = async (x) => { x.$("pasteopen").click(); x.$("pastetext").value = bk; x.$("pastego").click(); await tick(150); return x.$("p_detail").textContent.replace(/\s+/g, " "); };
  let p = await preview(h);
  assert.ok(!/would be lost/.test(p), p);
  // ---- Siphon: a real tank, its entry and a supply: named ----
  h = await boot({ files: { "fishroom/tanks.json": J([rec("Nano", { id: "n1", name: "Nano", group: "Fish" })]), "fishroom/log.json": J([rec("WC", { id: "w1", tankId: "n1", type: "wc", date: "2026-12-02" })]), "fishroom/supplies.json": J([rec("Prime", { id: "s1", name: "Prime" })]) } });
  p = await preview(h);
  assert.ok(/⚠️ 1 tank, 1 log entry and 1 supply on this phone aren't in this file and would be lost/.test(p), p);

  // ---- Corkbark ----
  const { boot: rboot, sleep } = require("./reptile-app-rig.js");
  const { seed, animal, entry } = require("./breed-rig.js");
  const doc = { format: "reptile-room-backup", version: 1, lists: { animals: [rec("Rex", { id: "rex", name: "Rex", species: "Ball Python" })], log: [], freezer: [], supplies: [], deleted: [] }, settings: {} };
  const sheetOf = async (ls, extra) => {
    const B = await rboot(ls); if (extra) await extra(B);
    B.R.importText(J(doc)); await sleep(200); return B.$("#sheethost").textContent.replace(/\s+/g, " ");
  };
  let s = await sheetOf(seed({ animals: [animal("Mango", { sample: true })], log: [entry("Fed", { id: "l1", animalId: "mango", type: "feed", date: "2026-12-01" }), entry("Fed", { id: "l2", animalId: "mango", type: "feed", date: "2026-12-02", sample: true })] }));
  assert.ok(/Restore This Backup\?/.test(s) && !/would be lost/.test(s), "samples only: " + s);
  const ls = seed({ animals: [animal("Ash")], log: [entry("Fed", { id: "l3", animalId: "ash", type: "feed", date: "2026-12-01" })] });
  ls["reptileroom/freezer.json"] = J([rec("Small Mice", { id: "fz1", name: "Small Mice", count: 20 })]);
  s = await sheetOf(ls);
  assert.ok(/1 animal, 1 log entry and 1 feeder size in the freezer on this phone aren't in this backup and would be lost \(Undo Restore brings them back\)\./.test(s), s);
  console.log("test6906 ok: the restore sheets leave the samples out of what would be lost, and name supplies and the freezer");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
