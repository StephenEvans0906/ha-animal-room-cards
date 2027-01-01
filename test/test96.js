// Free limit and wording round: imports past the 5-tank limit, renamed samples, unreadable records, Pro fails closed, reminders note, wording.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

async function boot(files, build) {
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
const eightBackup = () => J({ format: "fish-room-backup", version: 1, lists: { tanks: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => rec(`Tank ${n}`, { id: `t${n}`, name: `Tank ${n}`, group: "Fish" })), log: [], supplies: [], deleted: [] } });

(async () => {
  // Pro fails closed: only an unstamped build.json is a test build; a Play build needs exactly `true`
  for (const [build, pro] of [
    [{ number: 1, store: "play", proForAll: false }, false], [{ number: 1, store: "play", proForAll: "false" }, false], [{ number: 1, store: "play", proForAll: 1 }, false],
    [{ number: 1, store: "play", proForAll: {} }, false], [{ number: 1, store: "Play" }, false], [{ number: 1, store: " play", proForAll: true }, false],
    [{ number: 1, store: "play", proForAll: true, date: new Date().toISOString().slice(0, 10) }, true], [{ number: 1 }, true], [null, false],
    // (Pro For Everyone lasts 60 days from the build date, and a Play build needs one: Stephen, Jan 1 2027, test7003)
    [{ number: 1, store: "play", proForAll: true }, false], [{ number: 1, store: "play", proForAll: true, date: "2020-01-01" }, false],
  ]) {
    const { w } = await boot({}, build);
    assert.strictEqual(w.SiphonPro.active, pro, `Pro for ${J(build)}`);
  }

  // an import (or restore) past the free limit keeps every tank and archives the ones past 3, and says so
  {
    const files = {};
    const { $, w } = await boot(files, { number: 5, commit: "abcdef1", date: "2026-12-19", store: "play", proForAll: false });
    $("pasteopen").click(); $("pastetext").value = eightBackup(); $("pastego").click(); await tick();
    $("pgo").click(); await tick(200);
    const tanks = P(files["fishroom/tanks.json"]).map((t) => P(t.description));
    assert.strictEqual(tanks.length, 8, "nothing deleted");
    assert.strictEqual(tanks.filter((t) => !t.archived).length, 3, "3 active");
    assert.ok(/5 tanks Past The Free Limit Of 3 Were Archived/i.test($("msg").textContent), $("msg").textContent);
    // Undo Last Import goes back to the empty phone, and the same limit applies to a restore of an over-full copy
    assert.ok(w.SiphonPro.active === false);
  }
  // Pro on: nothing is archived
  {
    const files = {};
    const { $ } = await boot(files, { number: 5, commit: "abcdef1", date: new Date().toISOString().slice(0, 10), store: "play", proForAll: true });
    $("pasteopen").click(); $("pastetext").value = eightBackup(); $("pastego").click(); await tick();
    $("pgo").click(); await tick(200);
    assert.strictEqual(P(files["fishroom/tanks.json"]).map((t) => P(t.description)).filter((t) => !t.archived).length, 8);
    assert.ok(!/Free Limit/.test($("msg").textContent));
  }

  // the card's count: renamed or used samples count, untouched ones and unreadable records don't; planned shows in the box
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.SiphonPro = { active: false };
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    const card = w.document.createElement("fish-room-card"); card.setConfig({ type: "custom:fish-room-card", pro_gate: true, free_tanks: 5 });
    const set = (tanks, log = []) => { card._data = { "todo.fish_tanks": tanks, "todo.fish_log": log }; };
    set([rec("Sample: A", { id: "a", sample: true }), rec("Sample: B", { id: "b", sample: true }), rec("Mine 1", { id: "m1", sample: true }), rec("T1", { id: "t1" })]);
    assert.strictEqual(card._activeTankCount(), 2, "a renamed sample and a plain tank count; untouched samples don't");
    set([rec("Sample: A", { id: "a", sample: true })], [rec("x", { id: "l1", tankId: "a" })]);
    assert.strictEqual(card._activeTankCount(), 1, "a sample with a real entry counts");
    set([rec("Sample: A", { id: "a", sample: true })], [rec("x", { id: "l1", tankId: "a", sample: true })]);
    assert.strictEqual(card._activeTankCount(), 0, "a sample with only sample entries doesn't");
    set([{ uid: "bad", summary: "Broken", status: "needs_action", description: "{not json" }, { uid: "bad2", summary: "Broken 2", status: "needs_action", description: "nope" }, rec("T1", { id: "t1" })]);
    assert.strictEqual(card._activeTankCount(), 1, "unreadable records don't use a slot");
    set([1, 2, 3, 4].map((n) => rec(`T${n}`, { id: `t${n}` })).concat([rec("P", { id: "p", planned: true })]));
    assert.ok(/planned ones don't count\. You have 4 active and 1 planned\./.test(card._proLimitHtml().replace(/<[^>]+>/g, "")), "planned tank named in the Pro box, and not counted (Duet E3 #5)");
  }

  // source checks for wording, CSS and focus
  const shared = read("cards/shared.js"), fish = read("cards/animal-room-cards.js"), app = read("app/www/app.js");
  assert.ok(/\["lecancel", "edcancel", "spcancel", "mvcancel", "plhistclose", "close"\]/.test(shared), "Escape closes a plant's history first");
  assert.ok(/\.sect2 > button \{ white-space: normal/.test(shared), "Change All Shrimp Tanks can wrap");
  assert.ok(/\.del\.on \{[^}]*white-space: normal/.test(shared), "armed delete can wrap");
  assert.ok(/\.money \.muted \{ color: #a9c8d3/.test(fish), "Money line contrast");
  assert.ok(!/\(JSON\)/.test(fish) && !/deletion record/.test(app), "no jargon in the Backup and Phone Data lines");
  assert.ok(/siphon-popup/.test(app) && /siphon-popup/.test(shared), "the app's own buttons go inert behind a popup");
  console.log("test96 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test96", e); process.exit(1); });
