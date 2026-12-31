// Rule 0 for Duet E4 #14 (test6455): Siphon's import preview and Leaflitter's Restore sheet say what this phone has that the
// backup doesn't ("2 log entries on this phone aren't in this file and would be lost"), as Corkbark's does (test6452), and
// nothing when the file has it all.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
async function bootApp(files, build) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {} } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, files, $: (id) => w.document.getElementById(id) };
}
const FREE = { number: 5, commit: "abcdef1", date: "2026-12-19", store: "play", proForAll: false };
const entry = (id, tankId, date) => rec(`Fed ${tankId}`, { id, tankId, type: "feed", date });
// 8 tanks; tanks 6–8 are the most used, 1 and 2 have one entry each (2's newer), 3–5 none
const backup = () => {
  const log = [];
  for (const [t, n] of [["t8", 5], ["t7", 4], ["t6", 3]]) for (let i = 0; i < n; i++) log.push(entry(`${t}-${i}`, t, "2026-11-01"));
  log.push(entry("t1-0", "t1", "2026-01-01"), entry("t2-0", "t2", "2026-12-01"));
  return J({ format: "fish-room-backup", version: 1, lists: { tanks: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => rec(`Tank ${n}`, { id: `t${n}`, name: `Tank ${n}`, group: "Fish" })), log, supplies: [], deleted: [] } });
};


(async () => {
  // ---- Siphon: a phone with a tank and two feeds; a backup with the tank and one of them
  const tank = rec("Tank 1", { id: "t1", name: "Tank 1", group: "Fish" });
  const f1 = rec("Fed", { id: "e1", tankId: "t1", type: "feed", date: "2026-12-01" }), f2 = rec("Fed", { id: "e2", tankId: "t1", type: "feed", date: "2026-12-02" }), f3 = rec("Fed", { id: "e3", tankId: "t1", type: "feed", date: "2026-12-03" });
  const files = { "fishroom/tanks.json": J([tank]), "fishroom/log.json": J([f1, f2, f3]) };
  const { $ } = await bootApp(files, null);
  const bk = (log) => J({ format: "fish-room-backup", version: 1, lists: { tanks: [tank], log, supplies: [], deleted: [] } });
  $("pasteopen").click(); $("pastetext").value = bk([f1]); $("pastego").click(); await tick();
  assert.ok(/⚠️ 2 log entries on this phone aren't in this file and would be lost/.test($("p_detail").textContent), $("p_detail").textContent);
  $("pastetext").value = bk([f1, f2, f3]); $("pastego").click(); await tick();
  assert.ok(!/would be lost/.test($("p_detail").textContent), $("p_detail").textContent);

  // ---- Leaflitter: the Restore sheet
  const { boot } = require("./iso-boot.js");
  const t = await boot({ freeColonies: 50 });
  const A = t.w.IsoApp;
  const bin = (n, id) => ({ summary: n, status: "needs_action", description: J({ id, added: "2026-12-01", count: 10 }) });
  const mk = (bins) => J({ format: "isopod-backup", v: 1, made: "2026-12-24T09:00:00Z", lists: { bins, log: [], supplies: [], deleted: [] } });
  await A.restore(mk([bin("Dairy Cow", "bin-a"), bin("Zebra", "bin-b")])); await tick(40);
  t.w.document.getElementById("rgo").click(); await tick(150);
  const n0 = t.bins().length;
  assert.ok(n0 >= 2, "restored: " + n0);
  await A.restore(mk([bin("Dairy Cow", "bin-a")])); await tick(40);
  const sheet = t.w.document.body.textContent;
  assert.ok(/1 colony on this phone isn't in this backup and would be lost\./.test(sheet), sheet.slice(0, 800));
  t.w.document.getElementById("rno").click(); await tick(20);
  await A.restore(mk([bin("Dairy Cow", "bin-a"), bin("Zebra", "bin-b")])); await tick(40);
  assert.ok(!/would be lost/.test(t.w.document.body.textContent), "the same file: nothing to lose");
  console.log("test6455: all passed");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
