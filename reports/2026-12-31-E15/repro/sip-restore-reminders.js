// E15 (Rule 0 for E12 #1, which the owner made a release blocker for Corkbark): Siphon's E1 #2 fix now brings Phone
// Reminders back with a restore. On a new phone whose notifications were never allowed (checkPermissions "prompt"), does
// the restore ask for permission, or tell the keeper, or say "On" and stay silent? Old (9be7746: reminders not restored)
// against new. REPO=<checkout> node sip-restore-reminders.js
const path = require("path"), fs = require("fs"), REPO = process.env.REPO || "/root/w/e15w";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
async function boot({ files = {}, perm = "granted" } = {}) {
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
    LocalNotifications: { async checkPermissions() { return { display: perm }; }, async requestPermissions() { asked.push(Date.now()); return { display: perm }; }, async cancel() {}, async schedule() { return {}; }, async getPending() { return { notifications: [] }; }, async registerActionTypes() {}, addListener() { return { remove() {} }; }, async createChannel() {} },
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
  const old = await boot({});
  await old.send("fish_tank_update", { add: true, tank: "Reef", changes: { group: "Fish", wcDays: 7, size: "20 gal" } }); await tick(100);
  old.w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: "07:30" }));
  const bk = old.card()._exportData("backup").text;
  const out = [`${REPO}: backup has remind: ${J(JSON.parse(bk).remind || null)}`];
  const neu = await boot({ perm: "prompt" });
  // every toast the app shows from now on
  const seen = []; const te = neu.$("toasttext"); if (te) new neu.w.MutationObserver(() => { const t = te.textContent.trim(); if (t && seen[seen.length - 1] !== t) seen.push(t); }).observe(te, { childList: true, characterData: true, subtree: true });
  const ok = await neu.restore(bk);
  await tick(400);
  neu.w.dispatchEvent(new neu.w.Event("focus")); await tick(300); // (the app coming back to the front, as after the restore's file picker)
  const rem = JSON.parse(neu.w.localStorage.getItem("fishroom/pref.reminders") || "null");
  out.push(`new phone (notifications never allowed): restored ${ok}; reminders saved: ${J(rem)}; permission asked ${neu.asked.length} time(s); plans handed to the phone: ${neu.plans.length}`);
  out.push(`toasts after the restore: ${J(seen)}`);
  out.push(`Phone Reminders status line: "${(neu.$("remstatus") || {}).textContent || ""}"`);
  console.log(out.join("\n"));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
