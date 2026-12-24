// Android's own backup and the 25 MB limit (app/android/app/src/main/res/xml): Google's cloud backup stops at 25 MB per
// app and then backs up NOTHING, so the photos (IndexedDB under app_webview, and the photo files) must stay out of it,
// while the tanks and log stay in. A phone with realistic data is built in memory: 26 tanks, 2 years of log (about 10,800
// entries, saved by the real Store), the weekly automatic backup, 86 photos at a phone camera's size after Siphon's
// shrinking (~500,000 characters each), their files, the widget's copies and Cloud Backup's staged copy.
//  1. the rules: cloud backup (Android 12+) and backup_rules.xml (Android 11 and older) keep photos out; phone-to-phone
//     transfer (no 25 MB limit) keeps them in; the lists themselves are never excluded
//  2. with the rules applied, what Google's cloud backup gets is well under 25 MB (and under 12 MB); without the new
//     rules the same phone was over 25 MB (the bug: nothing would have been backed up)
const assert = require("assert");
const { read } = require("./photo-rig.js");
const { Store, memoryBackend } = require("../app/www/store.js");

const MB = 1048576;
const rules = read("app/android/app/src/main/res/xml/data_extraction_rules.xml"), old = read("app/android/app/src/main/res/xml/backup_rules.xml");
const section = (x, tag) => { const m = x.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`)); return m ? m[1] : ""; };
const excl = (x) => [...x.replace(/<!--[\s\S]*?-->/g, "").matchAll(/<exclude domain="(\w+)" path="([^"]+)" \/>/g)].map((m) => ({ domain: m[1], path: m[2] }));
const cloud = excl(section(rules, "cloud-backup")), d2d = excl(section(rules, "device-transfer")), legacy = excl(old);
const has = (l, domain, p) => l.some((e) => e.domain === domain && e.path === p);

// 1. the rules
for (const [name, l] of [["cloud-backup", cloud], ["backup_rules.xml", legacy]]) {
  assert.ok(has(l, "root", "app_webview/Default/IndexedDB") && has(l, "root", "app_webview/IndexedDB"), `${name}: the page's photo storage stays out`);
  assert.ok(has(l, "file", "photos"), `${name}: the photo files stay out`);
  assert.ok(has(l, "file", "widget"), `${name}: the widget's photo copies stay out`);
}
assert.ok(!has(d2d, "file", "photos") && !d2d.some((e) => e.domain === "root"), "phone-to-phone transfer brings the photos (files and page storage)");
for (const l of [cloud, d2d, legacy]) for (const n of ["tanks", "log", "supplies", "deleted", "meta"]) {
  assert.ok(!l.some((e) => e.domain === "file" && (e.path === "fishroom" || e.path === `fishroom/${n}.json`)), `${n} is always backed up`);
}
assert.ok(!l0("fishroom/auto-backup.json"), "the latest weekly copy is kept");
function l0(p) { return cloud.some((e) => e.domain === "file" && e.path === p); }

// 2. sizes
(async () => {
  let n = 0; const uid = () => `local-${(++n).toString(36)}-x1y2z3`;
  const lists = { tanks: [], log: [], supplies: [], deleted: [] };
  const names = ["Neon Tetra", "Corydoras Panda", "Amano Shrimp", "Otocinclus", "Nerite Snail", "Harlequin Rasbora"];
  for (let t = 0; t < 26; t++) {
    const d = { id: `t${t}`, name: `Tank ${t + 1}`, group: "Fish", size: "40 gal", volume: 40, volumeUnit: "gal", started: "2025-01-01", wcDays: 7, feedDays: 1, food: "Micro Pellets",
      livestock: names.map((x, i) => ({ id: `r${i}`, name: x, count: 6 + i, added: "2025-03-01" })), plants: Array.from({ length: 8 }, (_, i) => ({ id: `p${i}`, name: `Java Fern ${i}`, added: "2025-03-01" })),
      equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }, { name: "Heater", kind: "heater" }], waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }], notes: "Planted community tank, lights on 8 hours a day.", updated: 1, v: 1 };
    lists.tanks.push({ uid: uid(), summary: d.name, status: "needs_action", description: JSON.stringify(d) });
    for (let wk = 0; wk < 104; wk++) {
      const date = new Date(Date.UTC(2025, 0, 1) + wk * 7 * 86400000).toISOString().slice(0, 10);
      for (const e of [{ type: "wc", pct: 30 }, { type: "dose", what: "All-In-One Fertilizer", extra: { amount: 2, unit: "mL" } }, { type: "test", extra: { p_temp: 77, p_ph: 6.8, p_nh3: 0, p_no2: 0, p_no3: 10, p_gh: 6, p_kh: 4 } }, { type: "feed", what: "Micro Pellets" }]) {
        const r = { id: `e${n}`, date, tankId: d.id, ...e, sortKey: n, updated: 1, v: 1 };
        lists.log.push({ uid: uid(), summary: `${date} · ${d.name}`, status: "needs_action", description: JSON.stringify(r) });
      }
    }
  }
  for (let i = 0; i < 40; i++) lists.supplies.push({ uid: uid(), summary: `Supply ${i}`, status: "needs_action", description: JSON.stringify({ id: `s${i}`, name: `Supply ${i}`, qty: 2, price: 12.99 }) });
  const files = {}, st = await new Store(memoryBackend(files)).load();
  for (const k of Object.keys(lists)) { st.lists[k] = lists[k]; await st.saveList(k); }
  await st.saveMeta();
  assert.ok(lists.log.length > 10000);
  // the weekly automatic backup (app.js autoDoc: pretty-printed), its spare and its older copy
  const auto = JSON.stringify({ format: "fish-room-backup", version: 3, exported: new Date().toISOString(), lists: { ...lists, notes: [] } }, null, 2);
  const tree = {}; // path under the app's data folder → size
  for (const [k, v] of Object.entries(files)) tree[`files/fishroom/${k}`] = String(v).length;
  for (const k of ["auto-backup.json", "auto-backup.json.new", "auto-backup.prev.json"]) tree[`files/fishroom/${k}`] = auto.length;
  tree["files/fishroom/sync-state.json"] = 2 * auto.length; // (signed in to Home Assistant: the last synced lists)
  const PHOTOS = 86, PH = 500000;
  tree["app_webview/Default/IndexedDB/https_localhost_0.indexeddb.leveldb/000003.log"] = PHOTOS * PH;
  tree["app_webview/Default/Local Storage/leveldb/000003.log"] = 20000;
  for (let i = 0; i < PHOTOS; i++) tree[`files/photos/p_tank=3At${i}_17660000${i}.json`] = PH + 60;
  for (let i = 0; i < 26; i++) tree[`files/widget/photo_t${i}.jpg`] = 130000;
  tree["files/widget/widget.json"] = 8000;
  tree["files/folder-backup/latest.json"] = auto.length; tree["files/folder-backup/photos.json"] = PHOTOS * PH;
  const out = (l) => (p) => l.some((e) => { const base = e.domain === "file" ? `files/${e.path}` : e.domain === "root" ? e.path : `shared_prefs/${e.path}`; return p === base || p.startsWith(`${base}/`); });
  const total = (l) => Object.entries(tree).filter(([p]) => !out(l)(p)).reduce((s, [, v]) => s + v, 0);
  const now = total(cloud), legacyNow = total(legacy), transfer = total(d2d);
  // the rules before this change: the same lists without the photo / widget / spare-copy lines
  const NEW = (e) => e.path.startsWith("app_webview") || ["photos", "widget", "fishroom/auto-backup.prev.json", "fishroom/auto-backup.json.new"].includes(e.path);
  // (and without the photo files, which Android didn't have before)
  const before = total(cloud.filter((e) => !NEW(e)).concat([{ domain: "file", path: "photos" }]));
  console.log(`  cloud backup now ${(now / MB).toFixed(1)} MB (Android 11 and older ${(legacyNow / MB).toFixed(1)} MB), before ${(before / MB).toFixed(1)} MB; phone-to-phone ${(transfer / MB).toFixed(1)} MB`);
  assert.ok(now < 12 * MB, `cloud backup ${now} bytes: well under 25 MB`);
  assert.ok(legacyNow < 12 * MB, "Android 11 and older: the same");
  assert.ok(before > 25 * MB, "before: over 25 MB, so Google backed up nothing at all");
  assert.ok(transfer > 2 * PHOTOS * PH, "phone-to-phone: the photos come along");
  console.log("test771 ok");
})().catch((e) => { console.error(e); process.exit(1); });
