// Shared boot for the onboarding tests (test300-309): the app (app/www/index.html + its scripts) in jsdom with the phone's
// files in memory. Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot(files = {}, { tipsSeen = true, pro = false } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  if (tipsSeen) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } }, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", ...(fs.existsSync(path.join(__dirname, "../app/www/species.js")) ? ["app/www/species-data.js", "app/www/species.js"] : []), "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(200);
  w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const root = () => card().shadowRoot;
  const list = (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]");
  const recs = (n) => list(n).map((x) => ({ ...x, d: JSON.parse(x.description || "{}") }));
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data }).then((r) => r.response);
  return { w, files, $: (id) => w.document.getElementById(id), card, root, R: (id) => root().getElementById(id), list, recs, send, toast: () => w.document.getElementById("toasttext").textContent, render: async () => { card()._render(); await tick(); } };
}
// every button, label, heading, option and aria-label word that starts lowercase (units and user data allowed; a word that
// ends a sentence counts without its period: a tile's name reads "Last Test: 2d Ago, Nitrate 25 ppm. Log Water Test")
function titleCaseBad(root, allow = []) {
  const ok = new Set(["gal", "mL", "pH", "ppm", "L", "dKH", "SG", "in", "cm", "a", "an", "and", "or", "of", "to", "the", "for", "on", "in", "at", "with", "vs", "from", "by", ...allow]);
  const out = [];
  const els = root.querySelectorAll("button, label, [role=heading], option, .onbchip b, .onbq, .mtitle, .coachtitle");
  for (const el of els) {
    const texts = [el.matches("label") ? [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ") : el.matches("button") ? (el.querySelector("b") ? el.querySelector("b").textContent : el.textContent) : el.textContent, el.getAttribute("aria-label") || ""];
    for (const t of texts) for (const word of String(t).split(/[\s/·(),:]+/).map((x) => x.replace(/\.$/, ""))) if (/^\p{Ll}/u.test(word) && !ok.has(word)) out.push(`"${word}" in "${t.trim().slice(0, 60)}"`);
  }
  return out;
}
module.exports = { boot, tick, read, titleCaseBad };
