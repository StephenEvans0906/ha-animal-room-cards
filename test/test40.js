// App fixes batch: save journal, old deletion records pruned, restore before last sync, update check,
// encrypted sign-in (with migration), Pages client_id fallback, toast tap-to-dismiss, native Copy.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const FS = require("../app/www/store.js");
const Sync = require("../app/www/sync.js");
const HAAuth = require("../app/www/haauth.js");

const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });

(async () => {
  // ---- journal: a save of several lists that's cut off is finished at the next start ----
  {
    const files = {};
    const st = await new FS.Store(FS.memoryBackend(files)).load();
    await st.applyOps([
      { op: "add", list: "tanks", summary: "A", description: J({ id: "a", name: "A", updated: 1, v: 1 }) },
      { op: "add", list: "log", summary: "L", description: J({ id: "l", tankId: "a", updated: 1, v: 1 }) },
    ]);
    assert.strictEqual(files[FS.JOURNAL], "", "journal cleared after a normal save");
    // crash between writing the journal and the lists
    const next = { tanks: [...st.lists.tanks, rec("B", { id: "b", updated: 2, v: 1 })], log: [...st.lists.log, rec("M", { id: "m", updated: 2, v: 1 })] };
    files[FS.JOURNAL] = J({ at: 3, lists: next }); // (written after the records it holds were stamped)
    const again = await new FS.Store(FS.memoryBackend(files)).load();
    assert.deepStrictEqual(again.recovered.sort(), ["log", "tanks"]);
    assert.strictEqual(again.counts().tanks, 2); assert.strictEqual(again.counts().log, 2);
    assert.strictEqual(files[FS.JOURNAL], "", "journal cleared after recovery");
    assert.strictEqual(JSON.parse(files["tanks.json"]).length, 2, "recovered lists saved");
    // a damaged journal is ignored
    files[FS.JOURNAL] = J({ at: 1, lists: { nope: [] } });
    const third = await new FS.Store(FS.memoryBackend(files)).load();
    assert.ok(!third.recovered && third.counts().tanks === 2, "damaged journal ignored");
    // restoreLists is all or nothing
    await assert.rejects(third.restoreLists({ tanks: [] }), /damaged/);
    assert.strictEqual(third.counts().tanks, 2, "nothing changed by a bad restore");
  }

  // ---- old deletion records, gone everywhere, are dropped on both sides ----
  {
    const now = Date.UTC(2026, 11, 15), day = 864e5;
    const mark = (list, id, deleted) => rec(id, { id, list, deleted, summary: id, v: 1 });
    const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
    const phone = { ...empty(), deleted: [mark("log", "old", now - 200 * day), mark("log", "new", now - 10 * day), mark("log", "kept", now - 200 * day)] };
    const ha = { ...empty(), log: [rec("Kept", { id: "kept", updated: now - 300 * day, v: 1 })], deleted: [mark("log", "old", now - 200 * day), mark("log", "new", now - 10 * day)] };
    const p = Sync.planSync({ phone, ha, now });
    assert.strictEqual(p.counts.pruned, 1, "only the old one with no record anywhere");
    assert.ok(p.phoneOps.some((o) => o.op === "remove" && o.list === "deleted" && o.uid === "u-old"), "pruned on the phone");
    assert.ok(p.haOps.some((o) => o.op === "remove" && o.list === "deleted" && o.uid === "u-old"), "pruned in HA");
    assert.ok(!p.haOps.concat(p.phoneOps).some((o) => o.uid === "u-new"), "recent marker untouched");
    assert.ok(p.haOps.some((o) => o.op === "remove" && o.list === "log" && o.uid === "u-kept"), "an old marker still deletes a record that exists");
  }

  // ---- Pages client_id when it's up, raw one otherwise ----
  {
    const page = `<link rel="redirect_uri" href="${HAAuth.REDIRECT_URI}">`;
    assert.strictEqual(await HAAuth.pickClientId(async () => ({ status: 200, data: page })), HAAuth.PAGES_CLIENT_ID);
    assert.strictEqual(await HAAuth.pickClientId(async () => ({ status: 404, data: "" })), HAAuth.CLIENT_ID);
    assert.strictEqual(await HAAuth.pickClientId(async () => ({ status: 200, data: "<html>other</html>" })), HAAuth.CLIENT_ID);
    assert.strictEqual(await HAAuth.pickClientId(async () => { throw new Error("offline"); }), HAAuth.CLIENT_ID);
    assert.ok(HAAuth.authorizeUrl("https://x.ui.nabu.casa", "s", HAAuth.PAGES_CLIENT_ID).includes(encodeURIComponent(HAAuth.PAGES_CLIENT_ID)));
    const site = read("site/app/index.html");
    assert.ok(site.includes(`<link rel="redirect_uri" href="${HAAuth.REDIRECT_URI}">`), "Pages page lists the redirect");
  }

  // ---- the app ----
  const files = {};
  files["fishroom/tanks.json"] = J([rec("Blue Dreams", { id: "bd", name: "Blue Dreams", size: "10g", wcDays: 7, updated: 1, v: 1 })]);
  for (const n of ["log", "supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  files["fishroom/sync-state.json"] = J({ base: { lists: {} }, lastSync: 1 });
  files["fishroom/before-last-sync.json"] = J({ at: Date.UTC(2026, 11, 14, 12), phone: { tanks: [rec("Old Tank", { id: "ot", name: "Old Tank", updated: 1, v: 1 }), rec("Two", { id: "two", name: "Two", updated: 1, v: 1 })], log: [], supplies: [], deleted: [] }, ha: {} });
  const oldAuth = { base: "https://x.ui.nabu.casa", clientId: HAAuth.CLIENT_ID, access: "a", refresh: "r", expires: Date.now() + 3600e3 };
  files["fishroom/ha-auth.json"] = J(oldAuth);
  const secure = {}, clip = [], opened = [];
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async (u) => { if (u === "build.json") return { json: async () => ({ number: 5, commit: "abcdef1234", date: "2026-12-15" }) }; throw new Error("no"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.WebSocket = class { constructor() { setTimeout(() => { this.onerror && this.onerror(); this.onclose && this.onclose(); }, 1); } send() {} close() {} };
  const listeners = {}; let releaseBody = "Test build 7 from abc1234 (2026-12-15).";
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
      Share: {}, Browser: { async open({ url }) { opened.push(url); }, async close() {} },
      App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {}, async minimizeApp() {} },
      CapacitorHttp: { async request({ url }) {
        if (url.includes("api.github.com")) return { status: 200, data: { body: releaseBody, assets: [{ name: "fish-room.apk" }] } };
        throw new Error("offline");
      } },
      Clipboard: { async write({ string }) { clip.push(string); } },
      SecureStoragePlugin: {
        async get({ key }) { if (!(key in secure)) throw new Error("Item with given key does not exist"); return { value: secure[key] }; },
        async set({ key, value }) { secure[key] = value; return { value: true }; },
        async remove({ key }) { delete secure[key]; return { value: true }; },
      },
    },
  };
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  const $ = (id) => w.document.getElementById(id), t = (id) => $(id).textContent, shown = (id) => !$(id).classList.contains("hidden");
  const card = w.document.querySelector("fish-room-card");

  // encrypted sign-in: the old plain file moved into secure storage, then blanked
  assert.strictEqual(JSON.parse(secure["ha-auth"]).refresh, "r", "sign-in moved to secure storage");
  assert.strictEqual(files["fishroom/ha-auth.json"], "", "plain file blanked");
  assert.ok(shown("ha_in"), "still signed in");

  // popups end above the toast
  assert.strictEqual(card.style.getPropertyValue("--arc-overlay-bottom"), "96px");

  // update check: build 7 on GitHub, this is build 5
  assert.ok(shown("update") && t("update") === "⬆️ Update Available: Build 7 (Tap To Install)", t("update"));
  $("update").click(); await tick();
  assert.ok(opened.includes("https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/app-latest/fish-room.apk"), "opens the APK");
  assert.ok(shown("toast") && t("toasttext").includes("Downloading The Update"), "says what's happening");

  // toast: tapping it closes it; tapping its action runs the action
  $("toasttext").click();
  assert.ok(!shown("toast"), "tap closes the toast");
  let undone = 0;
  w.document.dispatchEvent(new w.CustomEvent("hass-notification", { detail: { message: "Saved", action: { text: "Undo", action: () => undone++ } } }));
  assert.ok(shown("toast") && shown("toastact"));
  $("toastact").click();
  assert.strictEqual(undone, 1); assert.ok(!shown("toast"));

  // Copy in the card goes to Android's clipboard
  assert.strictEqual(typeof w.ARC.copyText, "function");
  await w.ARC.copyText("hello"); assert.deepStrictEqual(clip, ["hello"]);

  // restore before last sync: needs a second tap, then the phone is put back and the sync memory forgotten
  $("dataopen").click();
  assert.ok(shown("restore") && t("restore_hint").includes("Copy saved"), "restore offered: " + t("restore_hint"));
  $("restore").click(); await tick();
  assert.strictEqual(t("restore"), "Tap Again To Restore");
  assert.strictEqual(JSON.parse(files["fishroom/tanks.json"]).length, 1, "first tap changes nothing");
  await tick(600); $("restore").click(); await tick(150);
  assert.deepStrictEqual(JSON.parse(files["fishroom/tanks.json"]).map((x) => x.summary), ["Old Tank", "Two"], "phone restored");
  assert.strictEqual(files["fishroom/sync-state.json"], "", "next sync starts fresh (asks first)");
  assert.ok($("msg").classList.contains("ok") && t("msg").startsWith("✅ Phone restored to before the last sync: 2 tanks"), t("msg"));
  assert.strictEqual(t("c_tanks"), "2");
  assert.ok(card.shadowRoot.textContent.includes("Old Tank"), "card shows the restored tanks");
  assert.ok(!$("tanklist"), "no separate tank list");

  // no newer build: no banner (checked at most every 6 hours, so a fresh app here)
  releaseBody = "Test build 5 from abc1234";
  // signing out removes the encrypted copy
  $("ha_signout").click(); await tick(600); $("ha_signout").click(); await tick(100);
  assert.ok(!("ha-auth" in secure), "signed out: secure copy removed");
  assert.ok(shown("ha_out"));
  console.log("test40 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
