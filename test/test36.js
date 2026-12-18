// App step 4: the real Fish Room card runs in the app on the phone's data, through app/www/localhass.js.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");

const rec = (summary, d, status) => ({ summary, status: status || "needs_action", description: J(d) });
const backup = (tanks) => J({
  format: "fish-room-backup", version: 1, exported: "2026-12-15T15:00:00.000Z",
  lists: {
    tanks: tanks || [
      rec("Blue Dreams", { id: "blue-dreams", name: "Blue Dreams", group: "Shrimp", size: "10g", wcDays: 14, order: 2, livestock: [{ name: "Blue Dream Shrimp", count: 30 }], updated: 1, v: 1 }),
      rec("Murder Bowl 75g", { id: "mb", name: "Murder Bowl 75g", group: "Fish", size: "75g", wcDays: 7, order: 1, updated: 1, v: 1 }),
      rec("Guppery", { id: "gup", name: "Guppery", archived: true, updated: 1, v: 1 }),
    ],
    log: [rec("2026-12-01 · Blue Dreams · Water Change · 30%", { id: "ha-1", tankId: "blue-dreams", type: "wc", pct: 30, date: "2026-12-01", sortKey: 1, updated: 1, v: 1 })],
    supplies: [], deleted: [],
  },
});

function boot(storage, { native } = {}) {
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = async () => { throw new Error("no build.json"); };
  w.Element.prototype.scrollIntoView = () => {};
  w.scrollTo = () => {};
  if (storage) for (const [k, v] of Object.entries(storage)) w.localStorage.setItem(k, v);
  const shared = [];
  if (native) {
    w.Capacitor = {
      isNativePlatform: () => true,
      Plugins: {
        Filesystem: (() => { const files = { ...(storage || {}) }; return { files, async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data, directory }) { files[p] = data; return { uri: `file:///${directory}/${p}` }; } }; })(),
        Share: { async share(o) { shared.push(o); if (native.cancel) throw new Error("Share canceled"); return {}; } },
      },
    };
  }
  // same order as index.html
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/app.js"]) w.eval(read(f));
  return { w, shared, $: (id) => w.document.getElementById(id) };
}
const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const hidden = (el) => el.classList.contains("hidden");
const dump = (w) => Object.fromEntries(Object.keys(w.localStorage).map((k) => [k, w.localStorage.getItem(k)]));
const listOf = (w, name) => JSON.parse(w.localStorage.getItem(`fishroom/${name}.json`) || "[]");

(async () => {
  // ---- empty phone: Phone Data screen first, no card ----
  let a = boot();
  await tick();
  // a new user lands on the card with a welcome and one obvious next step
  assert.ok(!hidden(a.$("cardview")) && hidden(a.$("dataview")), "empty phone opens Fish Room");
  { const R0 = a.w.document.querySelector("fish-room-card").shadowRoot;
    assert.ok(/Welcome To Siphon/.test(R0.textContent)); R0.getElementById("firsttank").click(); await tick();
    assert.ok(R0.getElementById("ed_name"), "Add Your First Tank opens the tank form"); R0.getElementById("edcancel").click(); await tick(); }
  a.$("dataopen").click(); await tick();
  assert.ok(!hidden(a.$("dataview")), "Phone Data opens from the card");
  assert.ok(hidden(a.$("hacard")), "no Home Assistant section for a new user");
  // import, then open the card
  a.$("pasteopen").click(); a.$("pastetext").value = backup(); a.$("pastego").click(); a.$("pgo").click(); await tick();
  assert.ok(txt(a.$("msg")).startsWith("✅ Imported 3 tanks"), txt(a.$("msg")));
  assert.ok(!hidden(a.$("back")), "Open Fish Room offered after import");
  a.$("back").click(); await tick();
  assert.ok(!hidden(a.$("cardview")) && hidden(a.$("dataview")), "card view shown");

  // ---- reopening with data goes straight to the card ----
  const saved = dump(a.w);
  let b = boot(saved);
  await tick(80);
  assert.ok(!hidden(b.$("cardview")), "opens on the card when there is data");
  const card = b.w.document.querySelector("fish-room-card");
  assert.ok(card && card.shadowRoot, "fish card is running");
  const R = card.shadowRoot;
  const tiles = [...R.querySelectorAll(".tile .tname")].map(txt);
  assert.deepStrictEqual(tiles.filter((x) => x !== "").slice(0, 2), ["Murder Bowl 75g", "Blue Dreams"], "tanks from the phone data: " + J(tiles));
  assert.ok(!R.getElementById("asktext"), "no Ask box in the app");
  assert.ok(txt(R).includes("Guppery"), "archived tank listed");
  assert.ok(R.querySelector("ha-card") instanceof b.w.customElements.get("ha-card"), "app's ha-card element used");

  // ---- log a water change: script runs on the phone, toast with Undo, saved, card updates ----
  R.querySelector(`.tile[data-open]`).click(); await tick();
  const wc = card.shadowRoot.querySelector('[data-wc="50"]');
  assert.ok(wc, "water change buttons in the tank popup");
  wc.click(); await tick(80);
  assert.ok(!hidden(b.$("toast")), "toast shown");
  assert.ok(/^✅ Logged: \w{3}, \w{3} \d+ · Murder Bowl 75g · Water Change · 50%$/.test(txt(b.$("toasttext"))), txt(b.$("toasttext")));
  assert.strictEqual(txt(b.$("toastact")), "Undo");
  let log = listOf(b.w, "log");
  assert.strictEqual(log.length, 2, "saved on the phone");
  const entry = JSON.parse(log[1].description);
  assert.strictEqual(entry.tankId, "mb"); assert.strictEqual(entry.source, "app"); assert.ok(entry.updated && entry.v === 1);
  assert.ok(txt(card.shadowRoot).includes("Water Change · 50%"), "card shows the new entry");
  assert.strictEqual(txt(b.$("c_log")), "2", "Phone Data counts follow");
  // Undo removes it and leaves a deletion marker
  b.$("toastact").click(); await tick(80);
  assert.strictEqual(listOf(b.w, "log").length, 1, "undone");
  const del = listOf(b.w, "deleted");
  assert.strictEqual(del.length, 1); assert.strictEqual(JSON.parse(del[0].description).id, entry.id);
  assert.ok(/^↩️ Undone/.test(txt(b.$("toasttext"))), txt(b.$("toasttext")));

  // ---- archive a tank: fish_tank_update on the phone ----
  const tankUid = listOf(b.w, "tanks").find((x) => JSON.parse(x.description).id === "blue-dreams").uid;
  card.shadowRoot.querySelector(`[data-open="${tankUid}"]`).click(); await tick();
  card.shadowRoot.getElementById("archbtn").click(); await tick();
  card.shadowRoot.getElementById("archbtn").click(); await tick(80);
  const bd = JSON.parse(listOf(b.w, "tanks").find((x) => x.uid === tankUid).description);
  assert.strictEqual(bd.archived, true, "archived");
  assert.strictEqual(bd.livestock[0].count, 30, "other fields kept");
  assert.ok(bd.updated > 1, "stamped");

  // ---- the stand-in itself ----
  const st = new b.w.FishStore.Store(b.w.FishStore.localStorageBackend(b.w.localStorage)); await st.load();
  const L = b.w.LocalHass.createLocalHass(st, b.w.FishLogic);
  const seen = [];
  const unsub = await L.hass.connection.subscribeMessage((m) => seen.push(m.items.length), { type: "todo/item/subscribe", entity_id: "todo.fish_supplies" });
  await tick();
  assert.deepStrictEqual(seen, [0], "subscriber gets the list at once");
  await L.hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: "Prime", description: J({ id: "s1", qty: 1 }) });
  assert.deepStrictEqual(seen, [0, 1], "and after each change");
  await L.hass.callService("todo", "update_item", { entity_id: "todo.fish_supplies", item: "Prime", rename: "Seachem Prime", description: J({ id: "s1", qty: 2 }) });
  assert.strictEqual(st.lists.supplies[0].summary, "Seachem Prime");
  await assert.rejects(L.hass.callService("todo", "update_item", { entity_id: "todo.fish_supplies", item: "nope" }), /wasn't found/);
  await assert.rejects(L.hass.callService("todo", "add_item", { entity_id: "todo.fish_notes", item: "x" }), /isn't kept in the app/);
  await assert.rejects(L.hass.callService("light", "turn_on", {}), /isn't available in the app/);
  await assert.rejects(L.hass.connection.sendMessagePromise({ type: "history/stream" }), /doesn't support/);
  assert.deepStrictEqual((await L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_assistant", service_data: {} })).response.ok, false);
  await L.hass.callService("todo", "remove_item", { entity_id: "todo.fish_supplies", item: st.lists.supplies[0].uid });
  assert.strictEqual(st.lists.supplies.length, 0);
  // writes run one at a time: two log calls at once both land
  await Promise.all([
    L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "mb", type: "note", note: "one" } }),
    L.hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_log", service_data: { tank: "mb", type: "note", note: "two" } }),
  ]);
  assert.strictEqual(st.lists.log.filter((x) => /"note":"(one|two)"/.test(x.description)).length, 2, "both saved");
  assert.strictEqual(seen.length, 4, "log writes don't refresh the supplies list");
  (await unsub)();
  await L.hass.callService("todo", "add_item", { entity_id: "todo.fish_supplies", item: "Food", description: "{}" });
  assert.strictEqual(seen.length, 4, "no updates after unsubscribe");
  L.notify(); // an import refreshes every list

  // ---- Phone Data and back ----
  b.$("dataopen").click();
  assert.ok(hidden(b.$("cardview")) && !hidden(b.$("dataview")) && !hidden(b.$("back")), "Phone Data screen with a way back");
  // importing again while the card is running updates the card
  b.$("pasteopen").click(); b.$("pastetext").value = backup([rec("New Tank", { id: "nt", name: "New Tank" })]); b.$("pastego").click(); b.$("pgo").click(); await tick(80);
  b.$("back").click(); await tick();
  assert.ok(txt(card.shadowRoot).includes("New Tank") && !txt(card.shadowRoot).includes("Murder Bowl"), "card shows the imported data");

  // ---- Export: browser preview downloads; the phone app shares ----
  card.shadowRoot.getElementById("exportopen").click(); await tick();
  assert.strictEqual(txt(card.shadowRoot.getElementById("ex_json")), "Download", "preview keeps Download");
  const c = boot(dump(b.w), { native: {} });
  await tick(80);
  const card2 = c.w.document.querySelector("fish-room-card");
  assert.ok(c.$("storage").textContent.includes("private storage"), "native storage used");
  card2.shadowRoot.getElementById("exportopen").click(); await tick();
  assert.strictEqual(txt(card2.shadowRoot.getElementById("ex_json")), "Share", "app says Share");
  assert.ok(!txt(card2.shadowRoot).includes("Home Assistant app, tap Copy"), "HA-app download tip hidden");
  card2.shadowRoot.getElementById("ex_json").click(); await tick(80);
  assert.strictEqual(c.shared.length, 1, "share sheet opened");
  assert.ok(/^file:\/\/\/CACHE\/exports\/siphon-backup-\d{4}-\d\d-\d\d\.json$/.test(c.shared[0].files[0]), c.shared[0].files[0]);
  const file = JSON.parse(c.w.Capacitor.Plugins.Filesystem.files[c.shared[0].files[0].replace("file:///CACHE/", "")]);
  assert.strictEqual(file.format, "fish-room-backup"); assert.strictEqual(file.lists.tanks.length, 1);
  assert.ok(/^✅ Shared siphon-backup-/.test(txt(c.$("toasttext"))), txt(c.$("toasttext")));
  const d = boot(dump(b.w), { native: { cancel: true } });
  await tick(80);
  const card3 = d.w.document.querySelector("fish-room-card");
  card3.shadowRoot.getElementById("exportopen").click(); await tick();
  card3.shadowRoot.getElementById("ex_log").click(); await tick(80);
  assert.ok(/^⚠️ Couldn't share siphon-log-.*: the share screen was closed\. Try Copy\.$/.test(txt(d.$("toasttext"))), txt(d.$("toasttext")));
  console.log("test36 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });

