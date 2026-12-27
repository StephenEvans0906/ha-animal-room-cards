// Data safety rig (tests 780-789): the phone app (app/www/index.html and its scripts) in jsdom with the phone's files in
// memory, and hooks to make storage fail: hooks.write(path, data) and hooks.read(path) may throw. Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;

async function boot({ lists = null, files = {}, hooks = {}, now = null, pro = true, extra = [] } = {}) { // (extra: more app/www scripts, loaded before app.js)
  if (lists) for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = J(lists[k] || []);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.fetch = async () => { throw new Error("offline"); };
  if (now != null) {
    const RD = w.Date, t0 = RD.now(), fixed = typeof now === "function" ? null : new RD(now).getTime();
    const clock = () => (typeof now === "function" ? now() : fixed + RD.now() - t0);
    w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clock()); } static now() { return clock(); } };
  }
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: {
      async readFile({ path: p }) { if (hooks.read) hooks.read(p); if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile({ path: p, data }) { if (hooks.write) hooks.write(p, data); files[p] = data; return { uri: `file:///${p}` }; },
      async deleteFile({ path: p }) { delete files[p]; }, async mkdir() {}, async rename() {},
      async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return {}; },
    },
    Share: { async share() { return {}; } },
    App: { addListener(ev, cb) { (w.__ls = w.__ls || {})[ev] = cb; return { remove() {} }; } },
  } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", ...extra, "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const $ = (id) => w.document.getElementById(id);
  const list = (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]");
  const shape = () => ["tanks", "log", "supplies", "deleted"].map((n) => list(n).map((x) => ({ summary: x.summary, status: x.status, description: x.description })));
  // Phone Data → Restore A Backup → paste → (preview) → Import / Replace Everything
  const restore = async (text) => {
    $("pasteopen").click(); $("pastetext").value = text; $("pastego").click(); await tick(60);
    const shown = !$("preview").classList.contains("hidden");
    if (!shown) return { previewed: false, msg: $("msg").textContent };
    $("pgo").click(); await tick(400);
    return { previewed: true, msg: $("msg").textContent };
  };
  const card = () => w.document.querySelector("fish-room-card");
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  return { w, files, hooks, $, list, shape, restore, card, send, msg: () => $("msg").textContent, tick };
}
module.exports = { boot, tick, J };
