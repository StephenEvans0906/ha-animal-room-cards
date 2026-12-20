// ZR findings 7, 14, 15, 17, 18: a stale Undo can't act after the data is replaced; an import past the free limit keeps
// the 5 most used tanks active and warns first; the archived tanks say why (and a toast does); the limit message is in
// Title Case; Archive on an unreadable tank says so plainly and the header doesn't count it.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const FS = require("../app/www/store.js");
const { Store, memoryBackend } = FS;
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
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

async function bootCard(lists, cfg = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true; w.SiphonPro = { active: false };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...cfg });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  Object.assign(h, { card, $: (id) => card.shadowRoot.getElementById(id), last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : "") });
  return h;
}

(async () => {
  // 14, 15, 17: the preview warns before Import; the 5 most used stay active; Title Case message; a toast; the reason is kept
  {
    const files = {};
    const { $, w } = await bootApp(files, FREE);
    $("pasteopen").click(); $("pastetext").value = backup(); $("pastego").click(); await tick();
    assert.ok(/3 Tanks Past The Free Limit Of 5 Will Be Archived/.test($("p_detail").textContent), $("p_detail").textContent);
    $("pgo").click(); await tick(250);
    const tanks = P(files["fishroom/tanks.json"]).map((t) => P(t.description));
    assert.strictEqual(tanks.length, 8, "nothing deleted");
    assert.deepStrictEqual(tanks.filter((t) => !t.archived).map((t) => t.id).sort(), ["t1", "t2", "t6", "t7", "t8"], "most entries, then the most recent entry");
    assert.deepStrictEqual(tanks.filter((t) => t.archived).map((t) => t.archivedWhy), ["limit", "limit", "limit"], "the reason is kept on the tank");
    assert.ok($("msg").textContent.includes("3 Tanks Past The Free Limit Of 5 Were Archived (Nothing Deleted): Unarchive Them With Siphon Pro."), $("msg").textContent);
    assert.ok(!$("toast").classList.contains("hidden") && /3 Tanks Past The Free Limit Of 5 Were Archived/.test($("toasttext").textContent), `toast: ${$("toasttext").textContent}`);
    assert.ok(w.SiphonPro.active === false);
  }
  // a tie on entry count: the more recent entry stays (t2's 2026-12 beats t1's 2026-01) when only one slot is left
  {
    const files = {};
    const log = [];
    for (const t of ["t3", "t4", "t5", "t6"]) for (let i = 0; i < 2; i++) log.push(entry(`${t}-${i}`, t, "2026-06-01"));
    log.push(entry("t1-0", "t1", "2026-01-01"), entry("t2-0", "t2", "2026-12-01"));
    const b = J({ format: "fish-room-backup", version: 1, lists: { tanks: [1, 2, 3, 4, 5, 6].map((n) => rec(`Tank ${n}`, { id: `t${n}`, name: `Tank ${n}` })), log, supplies: [], deleted: [] } });
    const { $ } = await bootApp(files, FREE);
    $("pasteopen").click(); $("pastetext").value = b; $("pastego").click(); await tick();
    assert.ok(/1 Tank Past The Free Limit Of 5 Will Be Archived/.test($("p_detail").textContent), $("p_detail").textContent);
    $("pgo").click(); await tick(250);
    const off = P(files["fishroom/tanks.json"]).map((t) => P(t.description)).filter((t) => t.archived).map((t) => t.id);
    assert.deepStrictEqual(off, ["t1"]);
    assert.ok($("msg").textContent.includes("1 Tank Past The Free Limit Of 5 Was Archived (Nothing Deleted): Unarchive It With Siphon Pro."), $("msg").textContent);
  }
  // Pro: no warning in the preview
  {
    const { $ } = await bootApp({}, { ...FREE, proForAll: true });
    $("pasteopen").click(); $("pastetext").value = backup(); $("pastego").click(); await tick();
    assert.ok(!/Free Limit/.test($("p_detail").textContent), $("p_detail").textContent);
  }

  // 7: an Undo offered before Replace Everything goes away with it, and the card ignores it if tapped anyway
  {
    const files = {};
    const { $, w } = await bootApp(files, FREE);
    const card = w.document.querySelector("fish-room-card");
    assert.ok(card && card._dropUndos, "the app has the card");
    let undone = 0; card._undo = async () => { undone++; return true; };
    card._toastUndo("✅ Logged: Something", "todo.fish_log", "l1");
    await tick();
    assert.ok(!$("toastact").classList.contains("hidden"), "Undo offered");
    const stale = $("toastact").onclick;
    $("pasteopen").click(); $("pastetext").value = backup(); $("pastego").click(); await tick();
    $("pgo").click(); await tick(250);
    assert.ok($("toastact").classList.contains("hidden") && !$("toastact").onclick, "no Undo left after Replace Everything");
    stale(); await tick();
    assert.strictEqual(undone, 0, "the old Undo did nothing");
    assert.ok(/Out Of Date/.test($("toasttext").textContent), $("toasttext").textContent);
    assert.ok(/dropUndo\(\);[\s\S]{0,40}try \{[\s\S]{0,200}restoreLists/.test(read("app/www/app.js")), "Undo Last Import / Undo Last Sync drop it too");
  }
  // 7: an Undo already waiting for its entry stops when the data is replaced, so it can't remove a restored entry
  {
    const h = await bootCard({ tanks: [rec("A", { id: "a", name: "A" })], log: [] });
    const p = h.card._undoQuiet("todo.fish_log", "m1");
    await tick(100);
    h.card._dropUndos();
    // the restore brings an entry with that id back
    h.st.lists.log.push(entry("m1", "a", "2026-12-01")); await h.st.saveList("log"); h.card._data["todo.fish_log"] = h.st.lists.log.map((x) => ({ ...x }));
    const u = await p;
    assert.ok(/Data Was Replaced/.test(u.error) && !u.undone.length, J(u));
    assert.ok(h.st.lists.log.some((x) => P(x.description).id === "m1"), "the restored entry is kept");
  }

  // 15: an archived-by-limit tank says why; Unarchive (Pro) clears the reason
  {
    const h = await bootCard({ tanks: [rec("Lim", { id: "lim", name: "Lim", archived: true, archivedWhy: "limit" }), rec("Old", { id: "old", name: "Old", archived: true })] }, { pro_gate: true, free_tanks: 5 });
    h.card._state.open = "u-lim"; h.card._render(); await tick();
    assert.ok(/Archived: Past The Free Limit Of 5 Tanks/.test(h.card.shadowRoot.textContent), "reason shown");
    h.card._state.open = "u-old"; h.card._render(); await tick();
    assert.ok(!/Past The Free Limit/.test(h.card.shadowRoot.textContent), "not on a tank archived by hand");
    h.card._state.open = "u-lim"; h.card._render(); await tick();
    h.$("archbtn").click(); await tick(150);
    const d = P(h.st.lists.tanks.find((x) => x.uid === "u-lim").description);
    assert.ok(!d.archived && !d.archivedWhy, J(d));
    assert.ok(/Unarchived Lim/.test(h.last()), h.last());
  }

  // 18: Archive on an unreadable tank: a clear message, nothing saved; the header doesn't count it
  {
    const h = await bootCard({ tanks: [{ uid: "bad", summary: "", status: "needs_action", description: "{not json" }, rec("T1", { id: "t1", name: "T1" })] });
    const sub = h.card.shadowRoot.querySelector(".head .muted").textContent;
    assert.ok(/^1 tank\. Tap one/.test(sub), sub);
    const before = J(h.st.lists.tanks);
    h.card._state.open = "bad"; h.card._render(); await tick();
    h.$("archbtn").click(); await tick(150);
    assert.ok(/Can't Archive This Tank: Its Saved Record Can't Be Read\. Nothing Changed\./.test(h.last()), h.last());
    assert.ok(!/No tank matches/.test(h.toasts.map((t) => t.message).join("|")));
    assert.strictEqual(J(h.st.lists.tanks), before, "nothing saved");
  }

  console.log("test100 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test100", e); process.exit(1); });
