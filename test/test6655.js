// Duet E9 #2 (test6655): Siphon Pro lapsed with tanks paused. A restore (here Replace Everything from a pasted backup made
// before Pro ended) on that phone pauses the tanks past the free limit, as Pro's end did, instead of archiving them, and
// says so ("Were Paused … They Come Back With Siphon Pro"). A phone that never had Pro still archives them. When Pro comes
// back, paused tanks AND tanks archived past the free limit (archivedWhy "limit") are active again; a tank the keeper
// archived themselves stays archived.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
async function boot(files, build, ls = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async (u) => { if (String(u) === "build.json" && build) return { json: async () => build }; throw new Error("x"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, files, $: (id) => w.document.getElementById(id) };
}
const six = (pausedFrom) => [1, 2, 3, 4, 5, 6].map((n) => rec(`Tank ${n}`, { id: `t${n}`, name: `Tank ${n}`, group: "Fish", ...(pausedFrom && n >= pausedFrom ? { paused: true, pausedWhy: "pro" } : {}) }));
const backup = () => J({ format: "fish-room-backup", version: 1, lists: { tanks: six(0), log: [], supplies: [], deleted: [] } });
const FREE = { number: 5, commit: "abcdef1", date: "2026-12-19", store: "play", proForAll: false };
const state = (files) => P(files["fishroom/tanks.json"]).map((t) => P(t.description)).map((d) => (d.archived ? `archived${d.archivedWhy ? `(${d.archivedWhy})` : ""}` : d.paused ? "paused" : "active"));
(async () => {
  // a lapsed phone (3 active, 3 paused): the restore pauses the 3 past the limit
  {
    const files = { "fishroom/tanks.json": J(six(4)) };
    const { $, w } = await boot(files, FREE, { "fishroom/pro.had": "1" });
    assert.strictEqual(w.SiphonPro.active, false);
    $("pasteopen").click(); $("pastetext").value = backup(); $("pastego").click(); await tick();
    assert.ok(/3 Tanks Past The Free Limit Of 3 Will Be Paused/.test($("p_detail").textContent), $("p_detail").textContent);
    $("pgo").click(); await tick(250);
    const st = state(files);
    assert.strictEqual(st.filter((x) => x === "active").length, 3, J(st)); assert.strictEqual(st.filter((x) => x === "paused").length, 3, J(st));
    assert.ok(!st.some((x) => /archived/.test(x)), "none archived");
    assert.ok(/3 tanks Past The Free Limit Of 3 Were Paused \(Nothing Deleted\): They Come Back With Siphon Pro/i.test($("msg").textContent), $("msg").textContent);
  }
  // a phone that never had Pro: archived, as before
  {
    const files = {};
    const { $ } = await boot(files, FREE);
    $("pasteopen").click(); $("pastetext").value = backup(); $("pastego").click(); await tick();
    assert.ok(/Will Be Archived/.test($("p_detail").textContent), $("p_detail").textContent);
    $("pgo").click(); await tick(250);
    assert.strictEqual(state(files).filter((x) => x === "archived(limit)").length, 3, J(state(files)));
  }
  // Pro back: paused and limit-archived tanks come back; the keeper's own archive stays
  {
    const t = six(5); t[2] = rec("Tank 3", { id: "t3", name: "Tank 3", group: "Fish", archived: true, archivedWhy: "limit" }); t[3] = rec("Tank 4", { id: "t4", name: "Tank 4", group: "Fish", archived: true });
    const files = { "fishroom/tanks.json": J(t) };
    const { w } = await boot(files, { number: 1 });
    const card = w.document.querySelector("fish-room-card");
    await card._proBack(); await tick(150);
    assert.deepStrictEqual(state(files), ["active", "active", "active", "archived", "active", "active"]);
  }
  console.log("test6655 ok"); process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
