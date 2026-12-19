// W1-A walkthrough harness: boots the real Siphon app shell (app/www/index.html + the eight scripts) in jsdom with fake
// Capacitor plugins and a fake IndexedDB (photos), like test/test66.js / test/test89.js and the F-round walk.
// REPO=<checkout> selects the code. Clock: h.setNow(ms) moves Date.now / new Date() in the page.
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/w1w-A";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
// the fake IndexedDB from test/test89.js, read from the repo (not copied by hand)
const fidbSrc = read("test/test89.js").match(/function fakeIndexedDB\(opts = \{\}\) \{[\s\S]*?\n\}\n/)[0];
const fakeIndexedDB = new Function(fidbSrc + "\nreturn fakeIndexedDB;")();
const IMG = (n) => `data:image/jpeg;base64,${Buffer.from("photo" + n).toString("base64")}`;

async function boot(files = {}, { pro = true, now = null } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.indexedDB = fakeIndexedDB();
  // clock
  const RealDate = w.Date; let offset = 0;
  const FakeDate = class extends RealDate { constructor(...a) { if (!a.length) super(RealDate.now() + offset); else super(...a); } static now() { return RealDate.now() + offset; } };
  w.Date = FakeDate;
  const setNow = (ms) => { offset = ms - RealDate.now(); };
  if (now != null) setNow(now);
  const opened = [];
  w.open = (u) => { opened.push(u); return null; };
  const notif = { scheduled: [], perm: "granted" };
  const shared = [];
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: String(files[p]).length }; } },
    Share: { async share(x) { shared.push(x); opened.push("share:" + (x.title || x.url || "")); } }, Browser: { async open({ url }) { opened.push(url); } },
    App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, opened, shared, notif, toasts, card, R, setNow, RealDate, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  h.tanks = () => P(files["fishroom/tanks.json"]).map((x) => ({ summary: x.summary, ...P(x.description) }));
  h.logs = () => P(files["fishroom/log.json"]).map((x) => ({ summary: x.summary, ...P(x.description) }));
  h.tank = (name) => h.tanks().find((t) => t.name === name || t.summary === name);
  h.modalText = () => { const m = R().querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ").trim() : "(no popup)"; };
  h.pageText = () => R().querySelector("ha-card").textContent.replace(/\s+/g, " ").trim();
  return h;
}

// ---- what a step said ----
const steps = [], silent = [];
async function act(h, name, fn, { expectToast = true, wait = 150 } = {}) {
  const before = h.toasts.length; let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(before);
  steps.push({ name, said, err: err && String(err.message || err) });
  console.log(`• ${name}${err ? `  !! ERROR ${err.message || err}` : ""}\n    ${said.length ? said.map((x) => `toast: ${x}`).join("\n    ") : "(no toast)"}`);
  if (expectToast && !said.length) silent.push(name);
  return said;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const setEl = (h, el, v) => { if (!el) throw new Error("field not on screen"); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const clickText = (h, text, sel = "button") => { const el = [...h.R().querySelectorAll(sel)].find((b) => b.textContent.replace(/\s+/g, " ").trim().includes(text)); if (!el) throw new Error(`button "${text}" not on screen`); el.click(); return el; };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const pickEv = (h, ev) => set(h, "ev", ev, "change");
// pick a photo the way a user would: tap the 📷 button, then the file picker it opens gets a file.
// (jsdom has no canvas, so ARC.photos.resize is replaced by one returning a small JPEG data URL: said in the report)
async function takePhoto(h, btn, n) {
  if (!btn) throw new Error("no 📷 button");
  h.w.ARC.photos.resize = async () => IMG(n);
  btn.click(); await tick(20);
  const inp = [...h.w.document.querySelectorAll('input[type="file"]')].pop();
  if (!inp) throw new Error("no file picker opened");
  const f = new h.w.File(["x"], "pic.jpg", { type: "image/jpeg" });
  Object.defineProperty(inp, "files", { value: [f] });
  inp.dispatchEvent(new h.w.Event("change"));
  await tick(200);
}

// ---- census of words on screen ----
const seen = new Map();
function census(h, where) {
  const roots = [h.w.document, h.R()];
  const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
  const hidden = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement || (e.getRootNode && e.getRootNode().host)) { if ((e.classList && e.classList.contains("hidden")) || e.hidden) return true; } return false; };
  for (const r of roots) {
    const add = (kind, el, text) => { text = (text || "").replace(/\s+/g, " ").trim(); if (!text || hidden(el)) return; const k = `${kind}|${text}`; if (!seen.has(k)) seen.set(k, { kind, text, where }); };
    r.querySelectorAll("button, .btn").forEach((el) => add("button", el, el.textContent));
    r.querySelectorAll("h1, h2, h3, .mtitle, .big, summary, .elabel, .sect, .stitle, .sh").forEach((el) => add("title", el, el.textContent));
    r.querySelectorAll("label").forEach((el) => add("label", el, own(el) || (el.querySelector(".rfl, .tlname, span") || {}).textContent));
    r.querySelectorAll(".rfl, .tlname, .rhead span, .kv > span:first-child, .plcl").forEach((el) => add("label", el, own(el) || el.textContent));
    r.querySelectorAll("option").forEach((el) => add("option", el, el.textContent));
    r.querySelectorAll(".banner, .muted, .small, .warnc, .neg, .pos, .kv > span:last-child, .tile, [data-open]").forEach((el) => add("text", el, el.textContent));
    r.querySelectorAll("input, textarea").forEach((el) => { if (el.placeholder) add("placeholder", el, el.placeholder); if (el.getAttribute("aria-label")) add("aria", el, el.getAttribute("aria-label")); });
    r.querySelectorAll("[aria-label]").forEach((el) => { if (!/input|textarea/i.test(el.tagName)) add("aria", el, el.getAttribute("aria-label")); });
  }
}
// labels and buttons only; a sentence (ends with . or has 7+ words) may be normal case
const SMALLW = /^(a|an|the|and|or|of|to|in|on|at|by|for|vs\.?|x|ml|mL|g|oz|gal|kg|lb|mg|ppm|dkh|dgh|gh|kh|ph|pH|tds|wc|e\.g\.|is|it|if)$/;
function notTitleCase(s) {
  const t = s.replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F\u2190-\u21FF✓✕›…•·→↩⬇➕×≈−]/gu, " ").trim();
  if (!t) return null;
  const words = t.split(/\s+/);
  if (words.length > 8) return null;
  if (/[.!?]$/.test(t) && words.length > 5) return null;
  const bad = t.split(/[\s/(—–-]+/).filter((wd) => /^[a-z]/.test(wd) && !SMALLW.test(wd) && !/^(dGH|dKH|mL|e\.g\.|pinches|pellets|cubes|wafers|scoops|tsp|drops|pumps|capfuls|tablets|in|cm|gal|L)$/.test(wd) && !/^\d/.test(wd));
  return bad.length ? bad : null;
}
const JARGON = /\b(undefined|null|NaN|\[object|uid|rid|fx|todo\.|script\.|fish_log|fish_tank|entity|JSON|payload|plants2|sortKey|base\.|qSince|stack|TypeError|Error:)\b|Fish Room|Fishroom|fishroom|Reptile Room|Animal Room/;
function jargonHits() {
  const out = [];
  for (const v of seen.values()) { if (v.kind === "aria" && /rid|uid/.test(v.text) === false && !JARGON.test(v.text)) continue; const m = v.text.match(JARGON); if (m) out.push({ ...v, hit: m[0] }); }
  return out;
}
module.exports = { boot, act, set, setEl, click, clickSel, clickText, openTank, pickEv, takePhoto, census, seen, steps, silent, notTitleCase, jargonHits, tick, J, P, read, REPO, IMG };
