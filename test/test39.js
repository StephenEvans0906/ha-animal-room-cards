// App: the Android back button steps back inside the app before leaving it.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const files = {};
  const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
  files["fishroom/tanks.json"] = J([rec("Blue Dreams", { id: "bd", name: "Blue Dreams", group: "Shrimp", size: "10g", wcDays: 7, livestock: [{ name: "Shrimp", count: 3 }], updated: 1, v: 1 })]);
  files["fishroom/log.json"] = J([rec("2026-12-01 · Blue Dreams · Water Change · 30%", { id: "l1", tankId: "bd", type: "wc", pct: 30, date: "2026-12-01", sortKey: 1, updated: 1, v: 1 })]);
  for (const n of ["supplies", "deleted"]) files[`fishroom/${n}.json`] = "[]";
  const html = read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.fetch = async () => { throw new Error("no build.json"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const listeners = {}; let left = 0;
  w.Capacitor = {
    isNativePlatform: () => true,
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
      Share: {}, Browser: { async open() {}, async close() {} },
      App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() {}, async minimizeApp() { left++; }, async exitApp() { left++; } },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
    },
  };
  try { w.localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {} // Quick Tips would otherwise open 0.4 s after a popup closes and take the next back press
  w.ARC_DEVICE_DATES = true; // as app/www/index.html sets it: the app follows the phone's clock
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(120);
  const $ = (id) => w.document.getElementById(id), shown = (id) => !$(id).classList.contains("hidden");
  const card = w.document.querySelector("fish-room-card"), R = () => card.shadowRoot;
  const back = async () => { listeners.backButton(); await tick(); };
  assert.ok(listeners.backButton, "back button handled");

  // tank popup -> back closes it, the app stays open
  R().querySelector(".tile[data-open]").click(); await tick();
  assert.ok(R().getElementById("ov"), "popup open");
  await back();
  assert.ok(!R().getElementById("ov"), "back closed the popup");
  assert.strictEqual(left, 0);
  // editing a log entry inside the popup -> back cancels the edit first, then closes the popup
  R().querySelector(".tile[data-open]").click(); await tick();
  const edit = R().querySelector("[data-editlog]");
  assert.ok(edit, "log entry edit button in the popup");
  edit.click(); await tick();
  assert.ok(R().getElementById("lecancel"), "inline edit open");
  await back();
  assert.ok(!R().getElementById("lecancel") && R().getElementById("ov"), "edit cancelled, popup still open");
  await back();
  assert.ok(!R().getElementById("ov"));
  // the tank editor -> back returns to the tank popup
  R().querySelector(".tile[data-open]").click(); await tick();
  const editBtn = R().getElementById("editbtn") || [...R().querySelectorAll("button")].find((b) => /Edit/.test(b.textContent) && !b.dataset.editlog);
  editBtn.click(); await tick();
  assert.ok(R().getElementById("edcancel"), "tank editor open");
  await back();
  assert.ok(!R().getElementById("edcancel"), "editor closed by back");
  if (R().getElementById("ov")) await back(); // back in the tank popup: one more closes it
  assert.ok(!R().getElementById("ov"));
  assert.strictEqual(left, 0, "still in the app");
  // an Export popup closes too
  R().getElementById("exportopen").click(); await tick();
  await back();
  assert.ok(!R().getElementById("ov"), "export popup closed");
  // Phone Data -> back returns to the card
  $("dataopen").click();
  assert.ok(shown("dataview"));
  await back();
  assert.ok(shown("cardview") && !shown("dataview"), "back from Phone Data goes to the card");
  // nothing open: back asks first ("Press Back Again To Leave", test6151), the second back leaves the app
  await back();
  assert.strictEqual(left, 0, "first back on the main screen asks");
  assert.ok(/Press Back Again To Leave/.test($("toasttext").textContent));
  await back();
  assert.strictEqual(left, 1, "back on the main screen leaves the app");
  console.log("test39 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
