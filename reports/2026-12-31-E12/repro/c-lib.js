// E12 Corkbark boot: the repo's own rig (test/reptile-app-rig.js, every <script> of apps/reptile/www/index.html, the shared
// kit) with a LocalNotifications mock that keeps what is pending, registers action types, lists listeners and can hand a
// tap to the listener as the plugin does (a warm tap, or a cold start: the plugin keeps the press until a listener is added).
const path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e12w");
const { boot } = require(path.join(REPO, "test/reptile-app-rig.js"));
function mkLN(o = {}) {
  const ln = { pending: new Map(), listeners: [], perm: o.perm || "granted", asked: 0, scheduled: 0, cold: o.cold || null, types: null };
  ln.checkPermissions = async () => ({ display: ln.perm });
  ln.requestPermissions = async () => { ln.asked++; return { display: ln.perm === "prompt" ? (o.answer || "granted") : ln.perm }; };
  ln.registerActionTypes = async (t) => { ln.types = t; };
  ln.getPending = async () => ({ notifications: [...ln.pending.values()] });
  ln.cancel = async ({ notifications }) => { notifications.forEach((n) => ln.pending.delete(n.id)); };
  ln.schedule = async ({ notifications }) => { if (ln.perm !== "granted") { ln.blocked = (ln.blocked || 0) + 1; } for (const n of JSON.parse(JSON.stringify(notifications))) { ln.pending.set(n.id, n); ln.scheduled++; } };
  ln.addListener = (ev, fn) => { ln.listeners.push([ev, fn]); if (ev === "localNotificationActionPerformed" && ln.cold) { const e = ln.cold; ln.cold = null; setTimeout(() => fn(e), 0); } return { remove() {} }; };
  ln.tap = async (n, actionId = "tap") => { for (const [ev, fn] of ln.listeners) if (ev === "localNotificationActionPerformed") await fn({ actionId, notification: n }); };
  ln.list = () => [...ln.pending.values()].filter((n) => n.extra && n.extra.rem === "cb").sort((a, b) => (a.extra.wall < b.extra.wall ? -1 : a.extra.wall > b.extra.wall ? 1 : a.id - b.id));
  return ln;
}
async function cork(nowIso, o = {}) {
  const ln = o.ln || mkLN(o);
  const t = await boot(o.store || {}, new Date(nowIso).getTime(), (w) => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => o.platform || "android", Plugins: { LocalNotifications: ln, ...(o.plugins || {}) } }; if (o.setup) o.setup(w); });
  t.ln = ln;
  t.pend = () => ln.list().map((n) => `${n.extra.wall.replace("T", " ")} [${n.id}] ${n.title} | ${n.body}${n.actionTypeId ? ` [${n.actionTypeId}]` : ""}${n.extra.animal ? ` animal=${n.extra.animal}` : ""}${n.groupSummary ? " (summary)" : ""}`);
  t.ui = () => t.R.ui;
  return t;
}
module.exports = { cork, mkLN, REPO };
