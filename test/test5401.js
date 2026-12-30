// The app-look tab bar clears the phone's system bar (test5401; Stephen, Dec 30 2026: on his Android phone in Home
// Assistant's app, the bottom tab bar sat under Android's 3-button navigation bar, its labels covered). In all three
// Home Assistant app-look pages the tab bar and + Log keep the bottom inset clear: env(safe-area-inset-bottom), Home
// Assistant's own --safe-area-inset-bottom, and on a touch screen at least 48px (Home Assistant's phone app can report
// 0 while its page draws under the bar). A computer (fine pointer) keeps the bar where it was.
//   - Fish Room: --ib on the card (the tab bar's padding, + Log's and the pages' bottoms are worked out from it)
//   - Isopod Grove: --ib / --k-ib / --k-navbar on the card (the sticky tab bar's padding, + Log), the page's foot padding
//   - Reptiles: the frame ends that far above the screen's foot (a frame's own inset is 0), so Corkbark's fixed tab bar
//     and + Log at the frame's foot are above the system bar; a height set in the card's config is used as it is
// The phone apps already pad by the inset Android / iOS report (--sab, set by each app's native code): unchanged.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM, VirtualConsole } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const INSET = "max(env(safe-area-inset-bottom, 0px), var(--safe-area-inset-bottom, 0px))";
const TOUCH = /@media \(pointer: ?coarse\) ?\{ ?:host ?\{ ?--(ib|cb-ib): ?max\(env\(safe-area-inset-bottom, ?0px\), ?var\(--safe-area-inset-bottom, ?0px\), ?48px\);? ?\} ?\}/;
const flat = (css) => css.replace(/\s+/g, " ");

(async () => {
  // ---- Fish Room ----
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://ha.local/fish-room/0" });
    const w = dom.window; w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
    w.customElements.define("ha-card", class extends w.HTMLElement { constructor() { super(); this.attachShadow({ mode: "open" }).innerHTML = "<slot></slot>"; } });
    w.eval(read("dist/ha-animal-room-cards.js"));
    for (const f of JSON.parse(read("build/applook-fish.json"))) w.eval(read(f));
    w.eval(read("dist/ha-animal-room-cards.extras.js"));
    const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", layout: "app", host: "dashboard" }); c._hass = { states: {} }; c._items = () => [];
    const css = flat(c._styleExtra());
    assert.ok(css.includes(`:host { display: block; --it: 0px; --il: 0px; --ir: 0px; --ib: ${INSET};`), "fish: --ib from the inset (env and Home Assistant's own)");
    assert.ok(TOUCH.test(css) && TOUCH.exec(css)[1] === "ib", "fish: a touch screen keeps at least 48px clear");
    assert.ok(/--k-ib: var\(--ib\)/.test(css) && /--k-navbar: calc\(var\(--navh\) \+ var\(--ib\)\)/.test(css), "fish: the kit's tab bar pads by it (its --k-ib, --k-navbar)");
    assert.ok(/\.xfab, \.k-fab, button\.k-fab, \.fab \{ right: [^}]*bottom: calc\(var\(--navh\) \+ var\(--ib\) \+ 16px/.test(css), "fish: + Log sits above the bar and the inset");
    assert.ok(/#alknav \{ position: fixed;[^}]*bottom: 0; \}/.test(css), "fish: the bar itself stays at the foot (its padding takes the inset)");
    const plain = w.document.createElement("fish-room-card"); plain.setConfig({ type: "custom:fish-room-card" }); plain._hass = { states: {} }; plain._items = () => [];
    assert.ok(!/safe-area-inset-bottom/.test(plain._styleExtra()), "fish: the classic card is unchanged");
    w.close();
  }
  // ---- Isopod Grove ----
  {
    const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
    const w = dom.window; w.scrollTo = () => {};
    w.eval(read("dist/ha-animal-room-cards.js"));
    for (const f of JSON.parse(read("build/applook-iso.json"))) w.eval(read(f));
    const css = flat(w.ARC.APPLOOK_ISO.css);
    assert.ok(css.includes(`--ib: ${INSET}; --k-ib: var(--ib); --k-navbar: calc(var(--k-navh, 64px) + var(--ib));`), "iso: --ib, --k-ib and --k-navbar from the inset on the card");
    assert.ok(TOUCH.test(css), "iso: a touch screen keeps at least 48px clear");
    assert.ok(/:host \.iso-app \{ padding-top: 0; padding-bottom: calc\(96px \+ var\(--ib\)\)/.test(css), "iso: the page's foot clears the bar and the inset");
    const lay = flat(read("apps/isopod/src/isolayout.js"));
    assert.ok(/\.iso-nav \{ position: fixed;[^}]*padding: 4px calc\(4px \+ var\(--ir, 0px\)\) calc\(var\(--ib, 0px\) \+ 4px\)/.test(lay) && /\.iso-fab \{[^}]*bottom: calc\(var\(--ib, 0px\) \+ 84px/.test(lay), "iso: the tab bar's padding and + Log are worked out from --ib");
    // drawn: the card carries it
    const hass = { states: {}, services: { script: {} }, connection: { subscribeMessage: (cb) => { setTimeout(() => cb({ items: [] }), 0); return Promise.resolve(() => {}); }, sendMessagePromise: async () => ({ response: { ok: true } }) }, callService: async () => {} };
    const c = w.document.createElement("isopod-room-card"); c.setConfig({ type: "custom:isopod-room-card", layout: "app", host: "dashboard" }); w.document.body.appendChild(c); c.hass = hass;
    await tick(80);
    assert.ok(c.shadowRoot.querySelector(".iso-nav") && flat([...c.shadowRoot.querySelectorAll("style")].map((s) => s.textContent).join(" ")).includes(`--ib: ${INSET}`), "iso: the drawn card has it");
    const app = w.document.createElement("isopod-room-card"); app.setConfig({ type: "custom:isopod-room-card", layout: "app", host: "app" }); w.document.body.appendChild(app); app.hass = hass;
    await tick(80);
    assert.ok(!/48px\); \} \}/.test(flat([...app.shadowRoot.querySelectorAll("style")].map((s) => s.textContent).join(" "))) && !/var\(--safe-area-inset-bottom/.test(app.shadowRoot.innerHTML), "iso: the phone app's own card (host: app) is unchanged");
    w.close();
  }
  // ---- Reptiles ----
  {
    const RG = require("./applook-rep-rig");
    const vc = new VirtualConsole(); vc.on("jsdomError", () => {});
    const data = await RG.fixtures(Date.parse("2026-12-24T17:00:00Z"));
    const dom = new JSDOM("<!DOCTYPE html><body></body>", { runScripts: "outside-only", url: "http://localhost/reptile-room/0", pretendToBeVisual: true, virtualConsole: vc });
    const w = dom.window;
    w.eval(read("dist/ha-animal-room-cards.js")); w.eval(RG.bundle());
    const mount = async (cfg) => {
      const c = w.document.createElement("reptile-room-card");
      c.setConfig({ type: "custom:reptile-room-card", layout: "app", host: "dashboard", app_base: "file://" + RG.ROOT + "/apps/reptile/www/", ...cfg });
      w.document.body.appendChild(c); c.hass = RG.fakeHass(data).hass; await tick(400);
      return c;
    };
    const c = await mount({});
    const css = flat(c.shadowRoot.querySelector("style").textContent);
    assert.ok(css.includes(":host{--cb-ib:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px))}"), "rep: --cb-ib from the inset");
    assert.ok(css.includes("@media (pointer:coarse){:host{--cb-ib:max(env(safe-area-inset-bottom,0px),var(--safe-area-inset-bottom,0px),48px)}}"), "rep: a touch screen keeps at least 48px clear");
    assert.ok(css.includes("height:calc(100dvh - var(--header-height, 56px) - env(safe-area-inset-top, 0px) - var(--cb-ib))"), `rep: the frame ends above the system bar: ${css}`);
    assert.ok(c.querySelector("iframe[data-corkbark]").contentWindow.__reptile, "rep: Corkbark runs in it");
    const c2 = await mount({ height: "600px" });
    assert.ok(/height:600px;/.test(c2.shadowRoot.querySelector("style").textContent), "rep: a height from the config as it is");
    w.close();
  }
  // ---- the phone apps: already pad by the inset their native code reports (--sab); no 48px floor of the dashboard's ----
  for (const [css, native] of [["app/www/index.html", "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/MainActivity.java"], ["apps/isopod/src/index.html", "apps/isopod/native/android/java/MainActivity.java"], ["apps/reptile/www/styles.css", "apps/reptile/android/app/src/main/java/app/onemoretank/reptileroom/MainActivity.java"]]) {
    assert.ok(/--ib: max\(env\(safe-area-inset-bottom, 0px\), var\(--sab, 0px\)\)/.test(read(css)), `${css}: --ib from the system inset`);
    assert.ok(/--sab/.test(read(native)), `${native}: sets --sab from Android's insets`);
    assert.ok(!/--safe-area-inset-bottom, 0px\), 48px/.test(read(css)), `${css}: no dashboard fallback`);
  }
  assert.ok(!/48px\)/.test(read("apps/shared/appkit.js").match(/--k-ib[^;]*;/g).join("")), "the shared kit's --k-ib is unchanged");
  console.log("test5401 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
