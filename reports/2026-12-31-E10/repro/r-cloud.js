// E10 (Corkbark and Leaflitter Cloud Backup restore, new since R12; Siphon's is the same kit): Restore From Backup File
// when the file picked in Google Drive is another app's backup, a backup from a newer version, cut off, empty, or holds
// script in names. What the copy row says, and whether a restore can start. A fake RoomBackup / SiphonBackup plugin
// (test/folder-rig.js fakePlugin, as test5764 uses); no network. REPO=<checkout> node r-cloud.js
const fs = require("fs"), path = require("path");
const C = require("./cork-lib.js");
const Lf = require("./leaf-boot.js");
const H = require("./hostile.js");
const { FB, fakePlugin } = require(path.join(C.REPO, "test/folder-rig.js"));
const out = []; const say = (s) => { out.push(s); console.log(s); };
const J = JSON.stringify;
const item = (summary, d, uid) => ({ uid: uid || `u-${d.id}`, summary, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const an = (id, nm) => item(nm, { id, name: nm, species: "Ball Python", group: "snake", feedDays: 7, acquired: "2026-10-01", added: "2026-10-01", archived: false });
const bn = (id, nm) => item(nm, { id, species: nm, count: "40", added: "Oct 1, 2026" });
const COR = (lists, x = {}) => J({ format: "reptile-room-backup", version: 1, exported: "2026-12-30T10:00:00.000Z", lists: { animals: [], log: [], freezer: [], supplies: [], deleted: [], ...lists }, ...x });
const ISO = (lists, x = {}) => J({ format: "isopod-backup", v: 1, made: "2026-12-30T10:00:00.000Z", lists: { bins: [], log: [], supplies: [], deleted: [], ...lists }, ...x });
const SIP = J({ format: "fish-room-backup", version: 1, exported: "2026-12-30T10:00:00.000Z", lists: { tanks: [item("Reef", { id: "t1", name: "Reef", livestock: [] })], log: [], deleted: [], supplies: [] } });
const NOW = Date.parse("2026-12-31T10:00:00");
const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
(async () => {
  const corGood = COR({ animals: [an("a1", "Pip")] }), isoGood = ISO({ bins: [bn("b1", "Dairy Cow")] });
  const files = {
    "its own backup": [corGood, isoGood],
    "a backup from a newer version": [corGood.replace('"version":1', '"version":2'), isoGood.replace('"v":1', '"v":2')],
    "cut off half way": [corGood.slice(0, 120), isoGood.slice(0, 120)],
    "Siphon's backup": [SIP, SIP],
    "the other room app's backup": [isoGood, corGood],
    "an empty file": ["", ""],
    "script in the names": [COR({ animals: [an("a1", `${H.XSS[0]} Pip`), an("a2", H.XSS[1])] }), ISO({ bins: [bn("b1", `${H.XSS[0]} Cow`), bn("b2", `${H.XSS[1]} Duck`)] })],
  };
  for (const [label, [ct, it]] of Object.entries(files)) {
    // Corkbark
    {
      const K = FB.forApp({ prefix: "corkbark", app: "Corkbark" });
      const plug = fakePlugin({ kit: K, now: () => NOW, file: ct, filePick: { uri: "content://com.google.android.apps.docs.storage/document/f1", name: `${H.XSS[0]}.json` } });
      const T = await C.boot({ now: NOW, setup: (w) => { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { RoomBackup: plug } }; } });
      T.R.db.settings.pro = true;
      await C.act(T, "tab", { t: "more" }); await C.act(T, "more:backup"); await C.sleep(100);
      const tapCb = async (k) => { const b = T.$(`#cbk [data-cb="${k}"]`); if (!b) return false; b.click(); await C.sleep(250); return true; };
      await tapCb("restore"); await tapCb("rfile"); await C.sleep(300);
      const row = text(T.$("#cbk .cbk-list")); const copy = T.$('#cbk [data-cb="copy"]');
      let after = "";
      if (copy && !copy.disabled) { copy.click(); await C.sleep(300); after = `→ ${text(T.$("#sheethost")).slice(0, 110) || T.toast()}`; }
      say(`Corkbark · ${label}: "${(row || text(T.$("#cbk"))).slice(0, 170)}"${copy && copy.disabled ? " (copy button disabled)" : ""} ${after} · toasts ${J(T.toasts.slice(-2))} · markup ${H.scan(T.w.document, label).length}`);
    }
    // Leaflitter
    {
      const K = FB.forApp({ prefix: "leaflitter", app: "Leaflitter" });
      const plug = fakePlugin({ kit: K, now: () => NOW, file: it, filePick: { uri: "content://com.google.android.apps.docs.storage/document/f2", name: `${H.XSS[1]}.json` } });
      const a = await Lf.boot({ now: "2026-12-31T10:00:00", ls: null });
      a.w.Capacitor.Plugins.RoomBackup = plug;
      await a.tab("more"); await Lf.tick(80);
      a.w.IsoApp.PRO.active = true; a.w.IsoApp.action("cloud"); await Lf.tick(250);
      const q = (k) => a.w.document.querySelector(`[data-cb="${k}"]`) || a.sr().querySelector(`[data-cb="${k}"]`);
      const tapCb = async (k) => { const b = q(k); if (!b) return false; b.click(); await Lf.tick(250); return true; };
      const r1 = await tapCb("restore"); await tapCb("rfile"); await Lf.tick(300);
      const lst = a.w.document.querySelector(".cbk-list") || a.sr().querySelector(".cbk-list");
      const copy = q("copy"); let after = "";
      if (copy && !copy.disabled) { copy.click(); await Lf.tick(300); after = `→ ${a.sheet().replace(/\s+/g, " ").slice(0, 110) || a.toast()}`; }
      say(`Leaflitter · ${label}: ${r1 ? "" : "(no Restore button found) "}"${(text(lst) || a.sheet().replace(/\s+/g, " ")).slice(0, 170)}"${copy && copy.disabled ? " (copy button disabled)" : ""} ${after} · toast "${a.toast()}" · markup ${H.scan(a.w.document, label).length}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, "../out/r-cloud.txt"), out.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error(e); fs.writeFileSync(path.join(__dirname, "../out/r-cloud.txt"), out.join("\n") + "\nCRASH " + e.stack + "\n"); process.exit(2); });
