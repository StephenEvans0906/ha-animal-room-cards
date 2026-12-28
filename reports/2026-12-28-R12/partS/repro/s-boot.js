// R11 part S: boot the whole Siphon app in jsdom the way a phone loads it: every <script> of app/www/index.html in its
// order, card/X read from cards/X and card/appkit.js from apps/shared/appkit.js (as app/scripts/copy-card.js copies them),
// the phone's files in memory, a fixed clock. A copy of test/app-boot.js with the full script list (that one leaves the kit
// and most of the app's scripts out). Not a repro itself.
//   const B = require("./s-boot"); const h = await B.boot({ repo, pro, now }); ... h.dump() lists the buttons on screen
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/r12wS");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot({ repo = REPO, files = {}, pro = true, platform = "android", tipsSeen = true, now = "2026-12-28T10:00:00", nokit = !!process.env.NOKIT, ls = {} } = {}) {
  const read = (p) => fs.readFileSync(path.join(repo, p), "utf8");
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const html = read("app/www/index.html");
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const dom = new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.scrollBy = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (tipsSeen) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const backs = [], left = { n: 0 }, errors = [], shared = [];
  w.addEventListener("error", (e) => errors.push(String(e.message || e.error)));
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async readdir() { return { files: [] }; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return { size: files[p].length, mtime: Date.now() }; } },
    Share: { async share(o) { shared.push(o); return {}; }, async canShare() { return { value: true }; } }, Browser: { async open() {} },
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() { left.n++; }, async exitApp() { left.n++; }, async getInfo() { return { version: "test", build: "1" }; } },
    CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  const ev = (code, name) => { try { w.eval(code); } catch (e) { errors.push(`${name}: ${e.message}`); } };
  inline.forEach((c, i) => ev(c, `inline${i}`));
  const loaded = [];
  for (const s of srcs) {
    let f = s.startsWith("card/") ? (s === "card/appkit.js" ? "apps/shared/appkit.js" : "cards/" + s.slice(5)) : "app/www/" + s;
    if (nokit && s === "card/appkit.js") continue;
    if (!fs.existsSync(path.join(repo, f))) continue;
    ev(read(f), f); loaded.push(f);
  }
  await tick(300);
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const root = () => card().shadowRoot;
  const R = (sel) => (card() && root().querySelector(sel)) || null;
  const RA = (sel) => (card() ? [...root().querySelectorAll(sel)] : []);
  const list = (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]");
  const recs = (n) => list(n).map((x) => ({ ...x, d: JSON.parse(x.description || "{}") }));
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  const toast = () => ($("toast").classList.contains("hidden") ? "" : $("toasttext").textContent);
  const hidden = (el) => !!el.closest(".hidden, [hidden], [inert]") || /display:\s*none/.test(el.getAttribute("style") || "");
  // a button's name as a screen reader would say it (aria-label, aria-labelledby, else its text without aria-hidden / hidden parts)
  const nameOf = (b) => {
    if (b.getAttribute("aria-label")) return b.getAttribute("aria-label").trim();
    const lb = b.getAttribute("aria-labelledby"); if (lb) { const rn = b.getRootNode(); return lb.split(/\s+/).map((id) => (rn.getElementById ? rn.getElementById(id) : null)).filter(Boolean).map((e) => e.textContent).join(" ").trim(); }
    const walk = (n) => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !(n.getAttribute("aria-hidden") === "true" || n.hidden) ? (n.tagName === "IMG" ? n.getAttribute("alt") || "" : [...n.childNodes].map(walk).join("")) : "";
    return walk(b).replace(/\s+/g, " ").trim() || (b.getAttribute("title") || "").trim();
  };
  const tap = async (el, ms = 80) => { if (typeof el === "string") el = R(el) || w.document.querySelector(el); if (!el) throw new Error("nothing to tap"); el.click(); await tick(ms); };
  // tap a button by its name (in the card first, then the page); exact or a RegExp
  const byName = (name, scope) => { const all = [...(scope ? [scope] : [root(), w.document])].flatMap((r) => [...r.querySelectorAll("button, [role=button], [role=tab], [role=menuitem], a")]).filter((b) => !hidden(b)); return all.find((b) => (name instanceof RegExp ? name.test(nameOf(b)) : nameOf(b) === name)) || null; };
  const tapName = async (name, ms = 100, scope) => { const b = byName(name, scope); if (!b) throw new Error(`no button named ${name}`); b.click(); await tick(ms); return b; };
  const dump = () => [w.document, root()].flatMap((r) => [...r.querySelectorAll("button, [role=button], [role=tab], [role=menuitem]")].filter((b) => !hidden(b)).map((b) => ({ id: b.id || "", data: Object.keys(b.dataset).map((k) => `${k}=${b.dataset[k]}`).join(","), name: nameOf(b) })));
  const back = async () => { const n = left.n; backs.forEach((f) => f()); await tick(80); return left.n === n; };
  const type = (el, v) => { if (typeof el === "string") el = R(el) || $(el.replace(/^#/, "")); if (!el) throw new Error("no field"); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
  return { w, files, $, card, root, R, RA, list, recs, send, toast, tap, tapName, byName, nameOf, dump, back, left, errors, shared, hidden, type, sq, tick, loaded, render: async () => { card()._render(); await tick(); } };
}
// sample tanks through the app's own scripts (as app-boot.js seed)
async function seed(h) {
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  const tank = (name, changes) => h.send("fish_tank_update", { add: true, tank: name, changes });
  const log = (t, a) => h.send("fish_log", { tank: t, ...a });
  ok(await tank("Black Rose", { group: "Fish", started: "2025-03-15", waterPreset: "planted", waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }, { k: "no3", lo: 0, hi: 20 }], size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", livestock: [], equipmentList: [{ name: "Canister Filter", kind: "canister", every: 30 }] }));
  ok(await tank("Murder Bowl", { group: "Invert", started: "2026-01-12", size: "29 gal", wcDays: 10, livestock: [], equipmentList: [{ name: "HOB Filter", kind: "hob", every: 30 }] }));
  ok(await log("Black Rose", { type: "added", what: "Ember Tetras", count: 12, date: "2026-11-01", extra: { cat: "Fish" } }));
  ok(await log("Black Rose", { type: "wc", pct: 30, date: "2026-12-20" }));
  ok(await log("Murder Bowl", { type: "wc", pct: 50, date: "2026-12-01" }));
  ok(await log("Black Rose", { type: "test", date: "2026-12-26", extra: { p_temp: 79, p_ph: 6.9, p_no3: 25 } }));
  ok(await log("Black Rose", { type: "sale", what: "Ember Tetras", count: 2, price: 10, date: "2026-12-10", extra: { cat: "Fish" } }));
  ok(await log("Murder Bowl", { type: "expense", what: "Sponge Filter", price: 12.5, date: "2026-12-05", extra: { cat: "Equipment" } }));
  ok(await log("Black Rose", { type: "expense", what: "Micro Pellets", price: 8, date: "2026-11-15", extra: { cat: "Food" } }));
  await h.tick(80);
}
module.exports = { boot, seed, tick, REPO };
