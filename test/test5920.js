// Reptile Room card with layout: "app" taken off the page and put back (test5920; Stephen's phone, Dec 30 2026: a blank
// Reptiles dashboard and "Cannot read properties of undefined (reading 'todo.reptiles')" in Home Assistant's log). The
// browser calls the connected/disconnected callbacks a custom element had when it was defined, so dist/app-look.js's later
// ones never ran: the card's own subscriptions started with no _data, and Corkbark's frame, reloaded by the move, was never
// mounted again. In every load order of the two bundles (and with the add-on arriving after the card had hass), the card
// put back shows Corkbark again with no error and no usual subscriptions; a card without layout: "app" still subscribes.
const assert = require("assert");
const { JSDOM, VirtualConsole } = require("jsdom");
const R = require("./applook-rep-rig");
const NOW = Date.parse("2026-12-24T17:00:00Z");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DIST = R.read("dist/ha-animal-room-cards.js"), LOOK = R.read("dist/app-look.js");
const BASE = "file://" + R.ROOT + "/apps/reptile/www/";

function page() {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented: window\.scrollTo/.test(e.message)) errors.push(e.message); });
  const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "http://localhost/reptile-room/animals", pretendToBeVisual: true, virtualConsole: vc });
  dom.window.Date.now = () => NOW;
  dom.window.addEventListener("error", (e) => errors.push(e.message));
  return { dom, w: dom.window, errors };
}
const mk = (w, H, config) => { const c = w.document.createElement("reptile-room-card"); c.setConfig({ type: "custom:reptile-room-card", ...config }); w.document.body.appendChild(c); c.hass = H.hass; return c; };
const alive = (c) => { const f = c.querySelector("iframe[data-corkbark]"); return !!(f && f.isConnected && f.contentWindow && f.contentWindow.__corkbarkDash); };

(async () => {
  const data = await R.fixtures(NOW);
  const APP = { layout: "app", host: "dashboard", title: "Corkbark", app_base: BASE };
  const orders = {
    "bundle, then app-look": async (w, H) => { w.eval(DIST); w.eval(LOOK); await sleep(0); return mk(w, H, APP); },
    "app-look, then bundle": async (w, H) => { w.eval(LOOK); w.eval(DIST); await sleep(0); return mk(w, H, APP); },
    "card has hass, then app-look": async (w, H) => { w.eval(DIST); const c = mk(w, H, APP); await sleep(300); w.eval(LOOK); await sleep(0); return c; },
  };
  for (const [name, run] of Object.entries(orders)) {
    const pg = page(), H = R.fakeHass(data);
    const c = await run(pg.w, H);
    await sleep(800);
    assert.ok(alive(c), `${name}: Corkbark on the card`);
    // Home Assistant takes the card off the page and puts it back
    c.remove(); await sleep(50); pg.w.document.body.appendChild(c); await sleep(800);
    H.push("todo.reptiles"); H.push("todo.reptile_log"); c.hass = { ...H.hass }; await sleep(500);
    assert.deepStrictEqual(pg.errors, [], `${name}: no errors`);
    assert.ok(alive(c), `${name}: Corkbark again after the card was put back`);
    assert.ok(!c._subs, `${name}: none of the usual card's subscriptions beside the app's`);
    assert.ok(c.__corkbark.subs, `${name}: the app's own subscriptions are on`);
    // off the page: the app's subscriptions stop
    c.remove(); await sleep(50);
    assert.ok(!c.__corkbark.subs && !c._subs, `${name}: off the page, nothing subscribed`);
    pg.dom.window.close();
    console.log(`ok - ${name}: put back, Corkbark shows again with no error`);
  }
  // the usual card (no layout: "app"), with the add-on loaded: put back, it subscribes again and draws
  {
    const pg = page(), H = R.fakeHass(data);
    pg.w.eval(DIST); pg.w.eval(LOOK); await sleep(0);
    const c = mk(pg.w, H, { title: "Reptiles" }); await sleep(500);
    c.remove(); await sleep(50);
    assert.ok(!c._subs, "the usual card off the page: unsubscribed");
    pg.w.document.body.appendChild(c); await sleep(300);
    assert.ok(c._subs && c._data && c._data["todo.reptiles"], "the usual card put back: subscribed again, lists in");
    assert.ok(!c.querySelector("iframe[data-corkbark]") && c.shadowRoot.innerHTML.length > 1000, "the usual card draws as before");
    assert.deepStrictEqual(pg.errors, [], "the usual card: no errors");
    pg.dom.window.close();
    console.log("ok - the usual card put back subscribes again and draws as before");
  }
  console.log("test5920 passed");
  process.exit(0);
})().catch((e) => { console.log("FAIL", e && e.stack || e); process.exit(1); });
