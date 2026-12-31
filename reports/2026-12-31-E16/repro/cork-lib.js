// E16 Corkbark boot: the repo's own rig (test/reptile-app-rig.js: every <script> of apps/reptile/www/index.html and the kit),
// a LocalNotifications mock (E12's: permissions that start "prompt" on a new phone), a per-phone RoomBackup plugin on the
// shared pretend cloud (cloud-lib.js), and optionally a store build with a NativePurchases plugin of a store account.
//   REPO=<checkout> (default /root/w/e16w)
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e16w");
process.env.TZ = process.env.TZ || "America/Phoenix";
const { boot } = require(path.join(REPO, "test/reptile-app-rig.js"));
function mkLN(perm = "granted", answer = "granted") {
  const ln = { pending: new Map(), perm, asked: 0, scheduled: 0 };
  ln.checkPermissions = async () => ({ display: ln.perm });
  ln.requestPermissions = async () => { ln.asked++; if (ln.perm === "prompt") ln.perm = answer; return { display: ln.perm }; };
  ln.registerActionTypes = async () => {};
  ln.getPending = async () => ({ notifications: [...ln.pending.values()] });
  ln.cancel = async ({ notifications }) => { for (const n of notifications) ln.pending.delete(n.id); };
  ln.schedule = async ({ notifications }) => { for (const n of JSON.parse(JSON.stringify(notifications))) { ln.pending.set(n.id, n); ln.scheduled++; } };
  ln.addListener = () => ({ remove() {} });
  ln.createChannel = async () => {};
  return ln;
}
// o: { plugin (RoomBackup), perm, np (NativePurchases), store: "play" (a store build), ls (localStorage) }
async function cork(nowIso, o = {}) {
  const ln = mkLN(o.perm || "granted");
  const t = await boot(o.ls || {}, new Date(nowIso).getTime(), (w) => {
    w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { LocalNotifications: ln, ...(o.plugin ? { RoomBackup: o.plugin } : {}), ...(o.np ? { NativePurchases: o.np } : {}) } };
    if (o.store) w.fetch = async (u) => (String(u).includes("build.json") ? { ok: true, json: async () => ({ number: 9, commit: "abc", store: o.store }) } : { ok: false });
  });
  t.ln = ln;
  t.toastAll = [];
  const tm = t.w.document.getElementById("toastmsg");
  if (tm) new t.w.MutationObserver(() => { const m = tm.textContent; if (m && t.toastAll[t.toastAll.length - 1] !== m) t.toastAll.push(m); }).observe(tm, { childList: true, characterData: true, subtree: true });
  t.recs = (l) => t.R.db.lists[l].map((it) => ({ uid: it.uid, s: it.summary, d: JSON.parse(it.description || "{}") }));
  t.animals = () => t.recs("animals").filter((x) => !x.d.sample).map((x) => x.d.name + (x.d.archived ? " (archived)" : "")).sort();
  t.more = async (k) => { await t.click('[data-act="tab"][data-t="more"]'); if (!t.$(`[data-act="more:${k}"]`)) { t.R.ui.more = null; t.R.ui.animal = null; t.R.render(); await t.sleep(20); } await t.click(`[data-act="more:${k}"]`); await t.sleep(40); };
  t.cb = async (k, ms = 300) => { const el = t.$(`[data-cb="${k}"]`); if (!el) throw new Error(`no [data-cb=${k}]: ${t.$$("[data-cb]").map((b) => b.dataset.cb).join(",")}`); el.click(); await t.sleep(ms); };
  t.cardText = () => { const c = t.$("#cbk"); return c ? c.textContent.replace(/\s+/g, " ").trim() : "(no card)"; };
  t.sheetText = () => { const s = t.$("#sheethost .sheet") || t.$(".sheet"); return s ? s.textContent.replace(/\s+/g, " ").trim() : "(no sheet)"; };
  return t;
}
module.exports = { cork, mkLN, REPO, boot };
