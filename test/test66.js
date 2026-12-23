// Try Sample Tanks: button only on the empty welcome screen in the app; samples written with sample:true; banner; Clear keeps real data; free limit ignores samples.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot(files) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  return { w, files, $: (id) => w.document.getElementById(id), card: () => w.document.querySelector("fish-room-card"), root: () => w.document.querySelector("fish-room-card").shadowRoot };
}
const list = (files, n) => P(files[`fishroom/${n}.json`] || "[]");
const recs = (files, n) => list(files, n).map((x) => ({ ...x, d: P(x.description || "{}") }));

(async () => {
  // the dashboard (no samples config) never shows the button
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window;
    for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
    w.customElements.define("ha-card", class extends w.HTMLElement {});
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card" }); w.document.body.appendChild(c);
    c.hass = { connection: { subscribeMessage: (cb) => { cb({ items: [] }); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({}) }, callService: async () => ({}), services: {}, states: {}, user: {}, language: "en", locale: { language: "en" }, themes: {}, config: {} };
    await tick();
    assert.ok(c.shadowRoot.getElementById("firsttank"), "dashboard welcome screen has the add button");
    assert.ok(!c.shadowRoot.getElementById("trysamples"), "dashboard never shows Try Sample Tanks");
  }

  let { w, files, $, root } = await boot({});
  w.SiphonPro.active = false; // free limits: samples must not count
  // (since test300-309 the app's welcome offers one sample tank instead; the three sample tanks stay behind their event)
  assert.ok(root().getElementById("sampletank"), "app welcome screen offers a sample");
  assert.ok(!root().getElementById("clearsamples"), "no banner yet");
  w.document.dispatchEvent(new w.CustomEvent("siphon-samples")); await tick(400);
  assert.ok(/✅ Sample tanks added\. Clear them any time from the banner\./.test($("toasttext").textContent), $("toasttext").textContent);
  let tanks = recs(files, "tanks"), logs = recs(files, "log");
  assert.strictEqual(tanks.length, 3);
  assert.ok(tanks.every((t) => t.d.sample === true && /^Sample: /.test(t.summary)), "every tank is a sample");
  assert.ok(logs.length > 10 && logs.every((l) => l.d.sample === true), "every log entry is a sample");
  assert.ok(logs.every((l) => l.d.id && l.d.updated && l.d.v === 1), "sync contract fields");
  assert.ok(logs.some((l) => l.d.type === "sale" && l.d.price === 25 && l.d.count === 10), "a sale of 10 for $25");
  assert.ok(logs.some((l) => l.d.type === "expense" && l.d.price === 30), "a purchase of $30");
  assert.ok(logs.filter((l) => l.d.type === "test").length === 3, "3 water tests");
  assert.ok(logs.some((l) => l.d.type === "added" && l.d.fx && l.d.fx.made), "added entries carry fx");
  const shrimp = tanks.find((t) => /Shrimp Rack/.test(t.summary)).d;
  assert.deepStrictEqual(shrimp.livestock.map((x) => [x.name, x.count]), [["Blue Dream Neocaridina", 35]], "45 counted, 10 sold");
  const card = w.document.querySelector("fish-room-card");
  const model = card._model().tanks, by = (n) => model.find((t) => t.name === n);
  assert.strictEqual(by("Sample: Planted 29").status, "due", "Planted: WC due today");
  assert.strictEqual(by("Sample: Betta 5").status, "late", "Betta: overdue");
  assert.ok(root().getElementById("clearsamples") && /You're looking at sample tanks\./.test(root().textContent), "banner shown");
  assert.ok(!root().getElementById("sampletank"), "welcome button gone");
  assert.ok(/\$25/.test(root().textContent) || /In/.test(root().textContent), "Money shows something");
  assert.ok(card._model().money.year > 0 || card._model().sales.length, "a sale is in Money");
  // free limit: 3 samples + 5 real tanks is fine
  assert.strictEqual(card._activeTankCount(), 0, "samples do not count");
  assert.ok(!card._atTankLimit());

  // refused when tanks exist
  const before = list(files, "tanks").length;
  w.document.dispatchEvent(new w.CustomEvent("siphon-samples")); await tick(100);
  assert.ok(/Already Has Tanks/.test($("toasttext").textContent), $("toasttext").textContent);
  assert.strictEqual(list(files, "tanks").length, before);

  // a real tank, then Clear: only samples go, markers stay
  const r = await card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service: "fish_tank_update", service_data: { add: true, tank: "Real Tank", changes: { group: "Fish", wcDays: 7 } } });
  assert.ok(r.response.ok); await tick(100);
  assert.strictEqual(card._activeTankCount(), 1, "a real tank counts");
  const sampleLogIds = logs.map((l) => l.d.id), sampleTankIds = tanks.map((t) => t.d.id);
  // one tap only arms it; the second (a moment later) clears
  root().getElementById("clearsamples").click(); await tick(50);
  assert.strictEqual(root().getElementById("clearsamples").textContent, "Tap Again To Clear");
  assert.strictEqual(recs(files, "tanks").length, 4, "nothing cleared on one tap");
  await tick(600); root().getElementById("clearsamples").click(); await tick(400);
  assert.ok(/✅ Samples Cleared/.test($("toasttext").textContent), $("toasttext").textContent);
  tanks = recs(files, "tanks"); logs = recs(files, "log");
  assert.deepStrictEqual(tanks.map((t) => t.summary), ["Real Tank"]);
  assert.strictEqual(logs.length, 0);
  const del = recs(files, "deleted").map((x) => x.d);
  for (const id of sampleLogIds) assert.ok(del.some((m) => m.id === id && m.list === "log"), `marker for ${id}`);
  for (const id of sampleTankIds) assert.ok(del.some((m) => m.id === id && m.list === "tanks"), `marker for tank ${id}`);
  assert.ok(!root().getElementById("clearsamples"), "banner gone");

  // linked to Home Assistant (owner mode): refused, nothing written
  ({ w, files, $, root } = await boot({ "fishroom/owner.json": J({ unlocked: true }) }));
  w.document.dispatchEvent(new w.CustomEvent("siphon-samples")); await tick(100);
  assert.ok(/Linked To Home Assistant/.test($("toasttext").textContent), $("toasttext").textContent);
  assert.strictEqual(list(files, "tanks").length, 0);
  // a sample tank the user has used (logged on, or renamed) is kept and stops being a sample
  {
    let { w, files, $, root } = await boot({});
    w.document.dispatchEvent(new w.CustomEvent("siphon-samples")); await tick(400);
    const card = root().host;
    const send = (service, data) => card._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data });
    const betta = recs(files, "tanks").find((t) => /Betta/.test(t.summary)), shrimp = recs(files, "tanks").find((t) => /Shrimp/.test(t.summary));
    assert.ok((await send("fish_log", { tank: betta.d.id, type: "wc", pct: 30 })).response.ok);
    assert.ok((await send("fish_tank_update", { tank: shrimp.d.id, changes: { name: "My Rack" } })).response.ok);
    await tick(100);
    root().getElementById("clearsamples").click(); await tick(650); root().getElementById("clearsamples").click(); await tick(400);
    assert.ok(/Kept .*\(Only Your Own Entries Kept\)/.test($("toasttext").textContent), $("toasttext").textContent);
    const left = recs(files, "tanks");
    assert.deepStrictEqual(left.map((t) => t.summary).sort(), ["My Rack", betta.summary.replace(/^Sample: /, "")].sort());
    assert.ok(left.every((t) => t.d.sample !== true), "kept tanks are no longer samples");
    assert.ok(recs(files, "log").every((l) => l.d.sample !== true && [betta.d.id, shrimp.d.id].includes(l.d.tankId)), "their entries are kept as real ones; the other sample's entries are gone");
    assert.strictEqual(recs(files, "log").length, 1, "only the water change the user logged stays: the made-up sample entries go");
  }
  console.log("test66 ok");
  process.exit(0);
})().catch((e) => { console.error("FAIL test66", e); process.exit(1); });
