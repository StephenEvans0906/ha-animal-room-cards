// Store updates and What's New (app/www/appupdate.js) on a page: the banner once per new version (and a dismissed one
// stays dismissed), never while busy; Update Required below min, after a backup, with Export My Data; offline, an error,
// bad JSON, a missing entry or a timeout never block; a test build is never checked; at most one fetch per 6 h; What's
// New: none on a fresh install, once on an upgrade, the newest notes after skipped versions, never again.
const assert = require("assert");
const { JSDOM } = require("jsdom");
const AU = require("../app/www/appupdate.js");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const FILE = { siphon: { play: { latest: "1.0.10", min: "1.0.5" }, ios: { latest: "1.0.1", min: "1.0", id: "6851736963" }, reason: "" } };
const NOTES = { notes: [{ play: "1.0.9", ios: "1.0.1", lines: ["Maintenance Days line", "Away Dates line", "Top Off line"] }, { play: "1.0.10", lines: ["Ten line"] }] };

function make(o = {}) {
  const dom = o.dom || new JSDOM("<!DOCTYPE html><html><head></head><body></body></html>", { url: "https://localhost/" });
  const w = dom.window, toasts = [], opened = [], fetched = [], backups = [], exports = [];
  let clock = o.now || 1e12;
  const u = AU.create({
    app: "siphon", name: "Siphon", doc: w.document, storage: w.localStorage, now: () => clock,
    store: () => (o.store === undefined ? "play" : o.store),
    version: async () => (o.version || "1.0.9"),
    ids: () => ({ package: "app.siphon.tanks", iosId: "6851736963" }),
    http: o.http === null ? null : async (url, ms) => { fetched.push({ url, ms }); if (o.http) return o.http(url); return { status: 200, data: JSON.stringify(o.file || FILE) }; },
    notes: async () => o.notes || NOTES,
    toast: (m) => toasts.push(m), open: async (url) => opened.push(url),
    busy: () => !!(o.busy && o.busy()), hasData: () => o.hasData !== false,
    backup: async () => { backups.push(1); }, exportData: async () => { exports.push(1); return "Exported siphon-backup.json"; },
  });
  return { w, dom, u, toasts, opened, fetched, backups, exports, $: (s) => w.document.querySelector(s), later: (ms) => { clock += ms; }, opts: o };
}

(async () => {
  // ---- banner: once, Update opens the store, ✕ remembers ----
  let a = make({ hasData: true });
  {
    const r = await a.u.check(false);
    assert.strictEqual(r.kind, "banner");
    const ban = a.$("#au_banner");
    assert.ok(ban, "a newer version: the banner shows");
    assert.ok(/Siphon 1\.0\.10 Is Available/.test(ban.textContent), "Siphon 1.0.10 Is Available");
    const upd = ban.querySelector('[data-au="update"]');
    assert.strictEqual(upd.textContent, "Update");
    upd.click(); await tick();
    assert.deepStrictEqual(a.opened, ["https://play.google.com/store/apps/details?id=app.siphon.tanks"], "Update opens Google Play");
    assert.ok(a.toasts.includes("Opening Google Play…"), "and says so");
    ban.querySelector('[data-au="later"]').click(); await tick();
    assert.ok(!a.$("#au_banner"), "✕ closes it");
    assert.ok(a.toasts.some((t) => /Got It/.test(t)), "with a toast");
    assert.strictEqual(a.w.localStorage.getItem("siphon/update.dismissed"), "1.0.10", "the dismissed version is remembered per phone");
    a.later(7 * 3600000);
    const again = make({ dom: a.dom, now: 1e12 + 7 * 3600000 });
    assert.strictEqual((await again.u.check(false)).kind, "none", "dismissed stays dismissed after the next fetch");
    assert.ok(!again.$("#au_banner"));
    const newer = make({ dom: a.dom, now: 1e12 + 14 * 3600000, file: { siphon: { play: { latest: "1.0.11", min: "1.0.5" } } } });
    assert.strictEqual((await newer.u.check(false)).kind, "banner", "a newer version than the dismissed one is told");
  }
  // shown once, even if not dismissed (at most once per new version)
  a = make();
  await a.u.check(false); assert.ok(a.$("#au_banner"));
  a.$("#au_banner").remove();
  const b2 = make({ dom: a.dom, now: 1e12 + 7 * 3600000 });
  assert.strictEqual((await b2.u.check(false)).kind, "none", "a banner already shown for 1.0.10 doesn't come back");

  // ---- never while busy (onboarding, a sheet): it waits ----
  let busy = true;
  a = make({ busy: () => busy });
  await a.u.check(false);
  assert.ok(!a.$("#au_banner"), "busy (onboarding or a sheet): no banner yet");
  busy = false; await tick(5200);
  assert.ok(a.$("#au_banner"), "it shows once the sheet is closed");

  // ---- Update Required: a backup first, then the screen with Update and Export My Data ----
  a = make({ version: "1.0.4", file: { siphon: { play: { latest: "1.0.10", min: "1.0.5" }, reason: "This version can lose a log entry when it saves." } } });
  const r = await a.u.check(false);
  assert.strictEqual(r.kind, "block");
  assert.strictEqual(a.backups.length, 1, "a backup is made before the screen");
  const blk = a.$("#au_block");
  assert.ok(blk, "below the minimum: Update Required");
  assert.strictEqual(blk.querySelector("h2").textContent, "Update Required");
  assert.ok(/lose a log entry/.test(blk.textContent), "with the reason from the file");
  assert.ok(!a.$("#au_banner"), "no banner beside it");
  blk.querySelector('[data-au="export"]').click(); await tick();
  assert.strictEqual(a.exports.length, 1, "Export My Data exports");
  assert.ok(a.toasts.includes("✅ Exported siphon-backup.json"), "and says so");
  assert.strictEqual(blk.querySelector(".au_msg").textContent, "✅ Exported siphon-backup.json", "on the screen too");
  blk.querySelector('[data-au="update"]').click(); await tick();
  assert.deepStrictEqual(a.opened, ["https://play.google.com/store/apps/details?id=app.siphon.tanks"], "Update opens the store");
  assert.ok(a.u.isBlocked());
  await a.u.whatsNew();
  assert.ok(!a.$("#au_card"), "no What's New over Update Required");
  assert.strictEqual(a.u.back(), false, "Back never closes Update Required");
  // a default reason when the file has none
  a = make({ version: "1.0.4" });
  await a.u.check(false);
  assert.ok(/needs an update/.test(a.$("#au_block").textContent));

  // ---- offline, errors, bad JSON, a missing entry, a timeout: never blocked ----
  const cases = {
    offline: { http: async () => { throw new Error("offline"); } },
    status500: { http: async () => ({ status: 500, data: "" }) },
    badJson: { http: async () => ({ status: 200, data: "{not json" }) },
    array: { http: async () => ({ status: 200, data: "[]" }) },
    noEntry: { file: { corkbark: { play: { min: "9.0" } } } },
    timeout: { http: () => new Promise(() => {}) },
  };
  for (const [name, c] of Object.entries(cases)) {
    a = make({ version: "0.0.1", ...c });
    const t0 = Date.now();
    const res = await a.u.start();
    assert.strictEqual(res.kind, "none", `${name}: the app just opens`);
    assert.ok(!a.$("#au_block") && !a.$("#au_banner"), `${name}: no screen`);
    if (name === "timeout") assert.ok(Date.now() - t0 < 6000, "a timeout gives up after about 4 s");
    if (name === "offline") { assert.strictEqual(a.w.localStorage.getItem("siphon/update.checked"), "", "a failed fetch is tried again next time"); }
  }
  // a 4 s timeout is asked of the native request too
  a = make(); await a.u.check(false);
  assert.strictEqual(a.fetched[0].ms, 4000); assert.strictEqual(a.fetched[0].url, AU.URL);
  assert.strictEqual(AU.URL, "https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json");

  // ---- a test build (sideloaded): never fetched, never blocked ----
  a = make({ store: null, version: "0.0.1" });
  assert.strictEqual((await a.u.start()).kind, "none");
  assert.strictEqual(a.fetched.length, 0, "a test build doesn't fetch the version file");
  assert.ok(!a.$("#au_block") && !a.$("#au_card"), "nor blocks, nor shows the card");

  // ---- at most once per 6 h ----
  a = make();
  await a.u.check(false); await a.u.check(false);
  assert.strictEqual(a.fetched.length, 1, "a resume within 6 h reads the kept file");
  a.later(6 * 3600000 + 1); await a.u.check(false);
  assert.strictEqual(a.fetched.length, 2, "after 6 h it fetches again");

  // ---- What's New ----
  // fresh install: no card, the version stored silently
  a = make({ hasData: false, file: { siphon: {} } });
  await a.u.start();
  assert.ok(!a.$("#au_card"), "a fresh install sees no card");
  assert.strictEqual(a.w.localStorage.getItem("siphon/update.seenVersion"), "1.0.9");
  // an upgrade from a version before this feature (data on the phone, nothing stored): the card once
  a = make({ hasData: true, file: { siphon: {} } });
  await a.u.start();
  const card = a.$("#au_card");
  assert.ok(card, "an upgrade: What's New shows");
  assert.strictEqual(card.querySelector("h2").textContent, "What's New In 1.0.9");
  assert.strictEqual(card.querySelectorAll("li").length, 3, "up to 3 lines");
  const got = card.querySelector('[data-au="gotit"]');
  assert.strictEqual(got.textContent, "Got It");
  got.click(); await tick();
  assert.ok(!a.$("#au_card") && a.toasts.length, "Got It closes it, with a toast");
  const again2 = make({ dom: a.dom, hasData: true, file: { siphon: {} } });
  await again2.u.whatsNew();
  assert.ok(!again2.$("#au_card"), "never again for that version");
  // an upgrade from a version this feature knew (seenVersion stored)
  a = make({ version: "1.0.9", file: { siphon: {} } });
  a.w.localStorage.setItem("siphon/update.seenVersion", "1.0.8");
  await a.u.start();
  assert.ok(a.$("#au_card"), "1.0.8 → 1.0.9: the card");
  // skipped versions: the newest notes only
  a = make({ version: "1.0.10", file: { siphon: {} } });
  a.w.localStorage.setItem("siphon/update.seenVersion", "1.0.7");
  await a.u.start();
  assert.strictEqual(a.$("#au_card h2").textContent, "What's New In 1.0.10");
  assert.ok(/Ten line/.test(a.$("#au_card").textContent) && !/Maintenance/.test(a.$("#au_card").textContent), "1.0.7 → 1.0.10: only 1.0.10's notes");
  // a version with no notes: nothing, and it's stored
  a = make({ version: "1.0.11", file: { siphon: {} }, notes: { notes: [] } });
  a.w.localStorage.setItem("siphon/update.seenVersion", "1.0.10");
  await a.u.start();
  assert.ok(!a.$("#au_card"), "no notes: no card");
  assert.strictEqual(a.w.localStorage.getItem("siphon/update.seenVersion"), "1.0.11");
  // Back closes the card
  a = make({ file: { siphon: {} } });
  await a.u.start();
  assert.ok(a.$("#au_card")); assert.strictEqual(a.u.back(), true); assert.ok(!a.$("#au_card"), "Back closes What's New");
  // a test build: no card (its version names aren't store versions), More → What's New still lists the notes
  a = make({ store: null });
  await a.u.start();
  assert.ok(!a.$("#au_card"));
  const list = await a.u.openList();
  assert.deepStrictEqual(list.map((n) => n.version), ["1.0.10", "1.0.9"], "More → What's New lists recent versions, newest first");
  const box = a.$("#au_list");
  assert.ok(box && box.querySelector("h2").textContent === "What's New");
  assert.ok(/Version 1\.0\.9/.test(box.textContent) && /Away Dates line/.test(box.textContent));
  box.querySelector('[data-au="close"]').click(); await tick();
  assert.ok(!a.$("#au_list") && a.toasts.includes("Closed What's New"), "Close closes it, with a toast");
  // tap targets: every button is at least 48px tall in the injected style
  const css = a.w.document.getElementById("au_style").textContent;
  assert.ok(/\.au button\{min-height:48px;min-width:48px/.test(css), "48px tap targets");
  console.log("test3131 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
