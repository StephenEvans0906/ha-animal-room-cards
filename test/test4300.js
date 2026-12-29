// Corkbark on the dashboard (test4300; docs/design/applook/rep.md): dist/ha-animal-room-cards.js, then build/applook-rep.json
// put together as dist/app-look.js will hold it, and a stand-in Home Assistant holding Corkbark's review collection in the
// five todo lists. A Reptile Room card with layout: "app" draws Corkbark's own screens from those lists; logging a feeding
// sends exactly the new records to Home Assistant (todo.add_item with the record's JSON); a save Home Assistant refuses
// says Not Saved and leaves nothing claimed; phone-only parts are not there; without the option (or without the add-on)
// the card draws exactly as before; loading the add-on twice is harmless and the dashboard's own ReptileLogic is untouched.
const assert = require("assert");
const { JSDOM, VirtualConsole } = require("jsdom");
const R = require("./applook-rep-rig");
const NOW = Date.parse("2026-12-24T17:00:00Z"); // (Thu Dec 24 2026, 10:00 Arizona)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const P = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };
const DIST = R.read("dist/ha-animal-room-cards.js");
// (minified the way build/build.js minifies the main bundle, as the coordinator may build dist/app-look.js: it must work the same)
const LOOK = require("esbuild").transformSync(R.bundle(), { minifyWhitespace: true, minifySyntax: true, target: "esnext", charset: "utf8", legalComments: "none" }).code;
const BASE = "file://" + R.ROOT + "/apps/reptile/www/";

function page({ addon = true, twice = false } = {}) {
  const errors = [], vc = new VirtualConsole();
  // (jsdom has no scrolling: the app's scrollTo on a tab change is all it reports, and that isn't an error here)
  vc.on("jsdomError", (e) => { if (!/Not implemented: window\.scrollTo/.test(e.message)) errors.push(e.message); });
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "http://localhost/lovelace/reptiles", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.Date.now = () => NOW;
  w.addEventListener("error", (e) => errors.push(e.message));
  w.eval(DIST);
  const logic = w.ReptileLogic;
  if (addon) w.eval(LOOK);
  if (twice) w.eval(LOOK);
  return { dom, w, errors, logic };
}
async function card(pg, data, config) {
  const H = R.fakeHass(data);
  const c = pg.w.document.createElement("reptile-room-card");
  c.setConfig({ type: "custom:reptile-room-card", ...config });
  pg.w.document.body.appendChild(c);
  c.hass = H.hass;
  await sleep(500);
  return { H, c };
}

(async () => {
  const data = await R.fixtures(NOW);
  const nLog = data["todo.reptile_log"].length;

  // ---- 0. Home Assistant makes and fills the card before the add-on (1.3 MB) has loaded: the add-on takes it over at once ----
  {
    const pl = page({ addon: false });
    const { c: c0 } = await card(pl, data, { layout: "app", app_base: BASE });
    assert.ok(!c0.querySelector("iframe[data-corkbark]"), "before the add-on: the card as it is");
    pl.w.eval(LOOK); await sleep(600);
    assert.ok(c0.querySelector("iframe[data-corkbark]"), "a card filled before the add-on loaded is taken over without waiting for its next update");
    pl.dom.window.close();
  }

  // ---- 1. the screens, from Home Assistant's lists ----
  const pg = page({ twice: true });
  assert.ok(pg.w.CorkbarkDash && typeof pg.w.CorkbarkDash.source === "function" && pg.w.CorkbarkDash.css.length > 1000, "the add-on and Corkbark's styles are in the bundle");
  assert.strictEqual(pg.w.ReptileLogic, pg.logic, "the dashboard's own ReptileLogic is untouched (Corkbark's copy lives in its frame)");
  assert.ok(!pg.w.APPKIT && !pg.w.ReptileStore && !pg.w.__reptile, "none of Corkbark's globals land on the dashboard page");
  const { H, c } = await card(pg, data, { layout: "app", app_base: BASE });
  const f = c.querySelector("iframe[data-corkbark]");
  assert.ok(f && f.contentDocument, "the card holds Corkbark's frame");
  assert.ok(c.shadowRoot.querySelector("slot"), "drawn through the card's shadow root");
  const fw = f.contentWindow, d = f.contentDocument;
  const $ = (s) => d.querySelector(s), $$ = (s) => [...d.querySelectorAll(s)];
  const tap = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(60); };
  const text = () => d.getElementById("app").textContent;
  const toast = () => d.getElementById("toastmsg").textContent;
  assert.ok(fw.__reptile && fw.__reptile.db, "Corkbark started in the frame");
  assert.ok(/Corkbark/.test(text()) && /18\s*Animals/.test(text()), "Animals: the app bar and the 18 animals from todo.reptiles: " + text().slice(0, 120));
  for (const n of ["Pip", "Bowser", "Jade", "Ziggy", "White's Tree Frogs"]) assert.ok(text().includes(n), `Animals lists ${n}`);
  assert.ok($('.nav [data-act="tab"][data-t="today"]') && $('.nav [data-act="tab"][data-t="money"]'), "the bottom tabs");
  await tap('[data-act="tab"][data-t="today"]'); assert.ok(/Today/.test(text()) && /Bowser/.test(text()), "Today shows what's due (Bowser is overdue)");
  await tap('[data-act="tab"][data-t="log"]'); assert.ok(/Small Hopper/.test(text()), "Log lists the entries from todo.reptile_log");
  await tap('[data-act="tab"][data-t="money"]'); assert.ok(/Money/.test(text()) && /\$/.test(text()), "Money");
  await tap('[data-act="tab"][data-t="more"]');
  assert.ok(/Freezer/.test(text()) && /Supplies/.test(text()) && /Care Guide/.test(text()) && /Pet Sitter Sheet/.test(text()) && /Settings/.test(text()), "More: the room, guides and settings");
  // ---- 2. phone-only parts: not there ----
  for (const s of ['[data-act="more:pro"]', '[data-act="more:backup"]', '[data-act="more:feedback"]', '[data-act="more:sync"]', '[data-act="whatsnew"]', '[data-act="studio"]', '[data-act="buildline"]', ".studio"]) assert.ok(!$(s), `More has no ${s}`);
  assert.ok(!/Corkbark Pro|Backup & Restore|Send Feedback|What's New|Google Play|stays on this phone/i.test(text()), "no Pro, backups, feedback, updates or store links: " + text().slice(-300));
  await tap('[data-act="more:freezer"]'); assert.ok(/Pinkies/.test(text()), "Freezer from todo.reptile_freezer");
  await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:supplies"]'); assert.ok(/Calcium With D3/.test(text()), "Supplies from todo.reptile_supplies");
  await tap('[data-act="tab"][data-t="more"]'); await tap('[data-act="more:settings"]');
  assert.ok(/Feeding Day/.test(text()) && /Payday/.test(text()) && !/Daily Reminder/.test(text()), "Settings: feeding day and payday, no phone reminder");
  assert.ok($('[data-act="setfd"][data-v="6"][aria-pressed="true"]'), "feeds land on Saturdays, as the Reptile Room card has them");
  assert.strictEqual(fw.ReptileGate.isPro(), true, "the dashboard is never limited");
  await tap('[data-act="tab"][data-t="animals"]'); await tap('[data-act="animal"][data-id="pip"]');
  assert.ok(/Pip/.test(text()) && /Ball Python/.test(text()), "Pip's page");
  assert.ok($('[data-act="atab"][data-t="photos"]') && $('[data-act="atab"][data-t="history"]'), "the animal page has its Photos tab (Home Assistant's media folder: apps/shared/photosync.js)");
  assert.ok(!$('[data-act="samples"]'), "no sample animals");
  assert.strictEqual(H.calls.length, 0, "looking writes nothing");

  // ---- 3. log a feeding: the new records go to Home Assistant ----
  await tap(".fab");
  assert.ok($("#sheethost .sheet") || $("#sheethost").children.length, "the Log sheet opens");
  assert.ok(/Log For Pip/.test($("#sheethost").textContent), "Log For Pip");
  await tap('#sheethost [data-act="save"]'); await sleep(300);
  assert.ok(/^✅/.test(toast()), "the save says so: " + toast());
  const adds = H.calls.filter((x) => x.service === "add_item");
  assert.ok(H.calls.every((x) => x.type === "call_service" && x.domain === "todo"), "todo services only");
  assert.ok(!H.calls.some((x) => x.service === "remove_item"), "nothing removed");
  const feed = adds.find((x) => x.target.entity_id === "todo.reptile_log" && (P(x.service_data.description) || {}).type === "feed");
  assert.ok(feed, "todo.add_item on todo.reptile_log with the feeding: " + JSON.stringify(H.calls));
  const fd = P(feed.service_data.description);
  assert.strictEqual(fd.animalId, "pip"); assert.strictEqual(fd.date, "2026-12-24"); assert.ok(/^app-/.test(fd.id), "the app's own id");
  assert.ok(/Pip/.test(feed.service_data.item) && /Fed/.test(feed.service_data.item), "the item's name is the log line: " + feed.service_data.item);
  const pull = adds.find((x) => x.target.entity_id === "todo.reptile_log" && (P(x.service_data.description) || {}).type === "freezer");
  assert.ok(pull && P(pull.service_data.description).kind === "pull" && P(pull.service_data.description).item === "small_hoppers", "and the freezer pull (Take One Out Of The Freezer Count)");
  assert.strictEqual(adds.length, 2, "exactly the two new records: " + adds.map((x) => x.service_data.item).join(" | "));
  assert.strictEqual(H.lists["todo.reptile_log"].length, nLog + 2, "Home Assistant holds them");
  assert.ok(H.lists["todo.reptile_log"].some((x) => x.description === feed.service_data.description), "whole, as the app made it");
  await sleep(100);
  assert.strictEqual(fw.__reptile.db.lists.log.length, nLog + 2, "the app's copy is Home Assistant's");

  // ---- 4. Undo: the same records removed again ----
  const n0 = H.calls.length;
  await tap("#toastact"); await sleep(300);
  const rm = H.calls.slice(n0).filter((x) => x.service === "remove_item");
  assert.strictEqual(rm.length, 1, "Undo: one todo.remove_item: " + JSON.stringify(H.calls.slice(n0)));
  assert.strictEqual([].concat(rm[0].service_data.item).length, 2, "for the two records");
  assert.strictEqual(H.lists["todo.reptile_log"].length, nLog, "Home Assistant is back as it was");
  assert.ok(/Undone/.test(toast()), "Undo says so: " + toast());

  // ---- 5. a save Home Assistant refuses: Not Saved, nothing claimed ----
  H.fail.always = "Connection lost";
  const n1 = H.calls.length, before = fw.__reptile.db.lists.log.length;
  await tap(".fab"); await tap('#sheethost [data-act="save"]'); await sleep(300);
  assert.ok(/^⚠️ Not Saved/.test(toast()) && /Home Assistant Didn't Save/.test(toast()) && /Connection lost/.test(toast()), "the failure toast: " + toast());
  assert.ok(H.calls.length > n1, "it tried");
  assert.strictEqual(fw.__reptile.db.lists.log.length, before, "the app put its copy back");
  assert.strictEqual(H.lists["todo.reptile_log"].length, nLog, "Home Assistant unchanged");
  assert.ok(!/✅/.test(toast()), "no success claimed");
  H.fail.always = null;

  // ---- 6. a change made elsewhere (the card, a script, the phone's sync) shows up ----
  const it = H.lists["todo.reptiles"].find((x) => x.summary === "Pip"), pd = P(it.description);
  it.description = JSON.stringify({ ...pd, notes: "Moved to the top rack", updated: NOW + 5 }); it.summary = "Pip";
  H.lists["todo.reptiles"].push({ uid: "elsewhere-1", summary: "Noodle", status: "needs_action", description: JSON.stringify({ id: "noodle", species: "Corn Snake", feedDays: 7, updated: NOW + 6, v: 1 }) });
  H.push("todo.reptiles"); await sleep(200);
  await tap('[data-act="tab"][data-t="animals"]');
  assert.ok(text().includes("Noodle") && /19\s*Animals/.test(text()), "a new animal added elsewhere shows up");
  assert.ok(pg.errors.length === 0, "no errors: " + pg.errors.join("; "));

  // ---- 7. without layout: "app", or without the add-on: the card as before ----
  const draw = async (addon, config) => { const p = page({ addon }); const { c } = await card(p, data, config); await sleep(200); const h = c.shadowRoot.innerHTML; const fr = c.querySelector("iframe"); p.dom.window.close(); return { h, fr }; };
  const plain = await draw(false, {});
  const withAddon = await draw(true, {});
  const appNoAddon = await draw(false, { layout: "app" });
  assert.ok(plain.h.length > 5000 && /Reptile/.test(plain.h), "the card draws");
  assert.strictEqual(withAddon.h, plain.h, "with the add-on loaded, a card without layout: \"app\" draws exactly as before");
  assert.ok(!withAddon.fr, "and holds no frame");
  assert.strictEqual(appNoAddon.h, plain.h, "layout: \"app\" without the add-on: exactly as before");

  pg.dom.window.close();
  console.log("test4300 ok");
  process.exit(0);
})().catch((e) => { console.log("FAIL test4300:", e && e.stack ? e.stack : e); process.exit(1); });
