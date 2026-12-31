// Shared helpers for the E5 Leaflitter tests (test6550-test6599): Duet campaign 4 E5 simboot.js (test/iso-boot.js with a
// clock that moves, setNow) and lib.js (the taps: Add A Colony, Log Something, the Sale and Purchase forms, claims, Edit Bin).
// Not a test itself.
const fs = require("fs"), path = require("path");
const REPO = path.join(__dirname, "..");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const B = require(path.join(REPO, "test/iso-boot.js"));
const cache = {};
const read = (p) => cache[p] || (cache[p] = fs.readFileSync(path.join(REPO, p), "utf8"));
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot({ files = {}, now = "2027-01-01T08:00:00", pro = true, freeColonies = 5, ls = null, notify = "granted" } = {}) {
  const dom = new JSDOM(read("apps/isopod/src/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder;
  const RD = w.Date; let t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const setNow = (s) => { fixed = new RD(s).getTime(); t0 = RD.now(); };
  if (!pro) w.localStorage.setItem("isopod/previewFree", "1");
  if (ls) for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  const backs = [], shared = [], widget = [], opened = [], pending = new Map(), resumes = [];
  w.__openUrl = (u) => opened.push(u);
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data, directory }) { if (directory === "CACHE") { shared.push({ name: p, data }); return { uri: `file:///cache/${p}` }; } files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async readdir() { return { files: [] }; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length, mtime: 0 }; } },
    Share: { async share(o) { shared.push({ share: o }); return {}; } },
    IsoWidget: { async update({ json }) { widget.push(JSON.parse(json)); return { ok: true }; } },
    LocalNotifications: { async checkPermissions() { return { display: notify }; }, async requestPermissions() { return { display: notify }; },
      async cancel({ notifications }) { const ids = new Set(notifications.map((x) => x.id)); for (const k of [...pending.keys()]) if (ids.has(k)) pending.delete(k); }, async schedule({ notifications }) { notifications.forEach((x) => pending.set(x.id, x)); return {}; }, async getPending() { return { notifications: [...pending.values()] }; } },
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); if (ev === "resume" || ev === "appStateChange") resumes.push([ev, fn]); return { remove() {} }; }, async minimizeApp() {} } } };
  w.ARC_DEVICE_DATES = true; w.__isoTapGuardMs = 0;
  w.ISO_CONFIG = { appId: "app.onemoretank.isopods", appName: "Leaflitter", developer: "One More Tank Studio", feedbackEmail: "help@example.com", freeColonies, proOnSale: false, products: { lifetime: "isopod_pro", sub: "isopod_pro_sub" }, build: { number: 10, commit: "9be7746", date: "2026-12-31", test: true } };
  const errs = []; w.addEventListener("error", (e) => errs.push(String(e.message || e.error)));
  w.console.error = (...a) => errs.push(a.map(String).join(" ").slice(0, 300));
  for (const f of B.SCRIPTS) w.eval(read(f));
  for (let i = 0; i < 40 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(80);
  const card = () => w.document.querySelector("isopod-room-card");
  const sr = () => card().shadowRoot;
  const $ = (sel) => sr().querySelector(sel) || w.document.querySelector(sel);
  const $$ = (sel) => [...sr().querySelectorAll(sel)];
  const D$$ = (sel) => [...w.document.querySelectorAll(sel)];
  const click = async (el, ms = 60) => { if (typeof el === "string") { const s = el; el = $(s); if (!el) throw new Error("no element " + s); } if (!el) throw new Error("no element to click"); el.click(); await tick(ms); };
  const back = async () => { backs.forEach((f) => f({ canGoBack: w.history.length > 1 })); await tick(60); };
  const toast = () => { const t = w.document.getElementById("toast"); return !t || t.classList.contains("hidden") ? "" : w.document.getElementById("toastmsg").textContent; };
  const tab = async (t) => click(`.iso-nav [data-tab="${t}"]`, 80);
  const put = (el, v) => { if (typeof el === "string") { const s = el; el = $(s.startsWith("#") || s.startsWith("[") || s.startsWith(".") ? s : "#" + s); if (!el) throw new Error("no box " + s); } if (el.type === "checkbox") el.checked = !!v; else el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); return el; };
  const lists = () => w.IsoApp.store.lists;
  const bins = () => lists().tanks.map((x) => ({ uid: x.uid, name: x.summary, status: x.status, d: JSON.parse(x.description || "{}") }));
  const logs = () => lists().log.map((x) => { let d = {}; try { d = JSON.parse(x.description || "{}"); } catch (e) { d = { _raw: x.description }; } return { uid: x.uid, summary: x.summary, d }; });
  const text = () => (sr().textContent + " " + (w.document.getElementById("sheetbody") ? w.document.getElementById("sheetbody").textContent : ""));
  const sheet = () => { const s = w.document.getElementById("appsheet"); const b = w.document.getElementById("sheetbody"); return s && !s.classList.contains("hidden") && b ? b.textContent : ""; };
  return { dom, w, card, sr, $, $$, D$$, click, back, toast, tab, put, lists, bins, logs, text, sheet, files, shared, widget, opened, pending, errs, setNow, tick, resumes };
}
const SIM = { boot, tick, read, REPO };
// visible text of the card and any open sheet, styles left out
function vis(a, root) { root = root || a.sr(); const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c.nodeValue); else if (c.nodeType === 1 && !/^(STYLE|SCRIPT)$/.test(c.tagName) && !(c.classList && c.classList.contains("hidden"))) walk(c); } }; walk(root); return out.join(" ").replace(/\s+/g, " ").trim(); }
SIM.vis = vis;
const btns = (a) => [...a.$$("button"), ...a.D$$("button")].filter((b) => !b.closest(".hidden")).map((b) => `${b.id ? "#" + b.id : ""}${Object.entries(b.dataset).map(([k, v]) => `[${k}=${v}]`).join("")}:${b.textContent.trim().slice(0, 40)}`);
const find = (a, sel, re) => [...a.$$(sel), ...a.D$$(sel)].find((b) => !b.closest(".hidden") && (!re || re.test(b.textContent)));
async function closeAll(a) { for (let i = 0; i < 5 && a.$("#close"); i++) { a.$("#close").click(); await tick(50); } const sx = a.w.document.getElementById("sheetx"); if (sx && !a.w.document.getElementById("appsheet").classList.contains("hidden")) { sx.click(); await tick(40); } }
async function addColony(a, { name, kind = "", count = "", size = "", price = "", rack = "", mixed = false, guidePick = true, keep = false }) {
  await closeAll(a); await a.tab("colonies");
  const b = a.$("#addbtn"); if (!b) throw new Error("no #addbtn"); b.click(); await tick(100);
  if (kind) a.put("#newkind", kind);
  a.put("#newname", name); await tick(120);
  if (count !== "") a.put("#newcount", String(count)); if (size !== "") a.put("#newsize", String(size)); if (price !== "") a.put("#newprice", String(price)); if (rack) a.put("#newrack", rack);
  if (mixed) a.put("#newmixed", true);
  await a.click("#addgo", 500);
  const t = a.toast(); if (!keep) await closeAll(a); return t;
}
async function open(a, name) { await closeAll(a); await a.tab("colonies"); const el = a.$$("[data-open]").find((x) => x.dataset.open === name && !x.closest(".hidden")) || a.$$("[data-open]").find((x) => x.dataset.open === name); if (!el) throw new Error(`no tile for ${name}`); el.click(); await tick(120); }
// the colony's Log Something form: ev = the event's stored name ("Count Update", "Split", "Loss", "Mancae Spotted", ...)
async function logEv(a, name, ev, { qty = "", note = "", date = "", into = "", newName = "", food = "" } = {}) {
  await open(a, name);
  const sel = a.$("#ev"); if (!sel) throw new Error("no #ev");
  if (![...sel.options].some((o) => o.value === ev)) throw new Error(`no event ${ev} (${[...sel.options].map((o) => o.value)})`);
  a.put(sel, ev); await tick(80);
  if (qty !== "" && a.$("#qty")) a.put("#qty", String(qty));
  if (ev === "Split") { if (into) a.put("#fsplit", into); else a.put("#fsplit", [...a.$("#fsplit").options].slice(-1)[0].value); await tick(60); if (newName && a.$("#fsplitnew")) a.put("#fsplitnew", newName); }
  if (food && a.$("#ffood")) a.put("#ffood", food);
  if (note) a.put("#fnote", note); if (date) a.put("#fdate", date);
  await a.click("#logbtn", 400); let t = a.toast();
  return t;
}
module.exports = { boot, vis, tick, btns, find, closeAll, addColony, open, logEv };
// ---------- Today ----------
async function today(a) { await closeAll(a); await a.tab("today"); }
async function logAllDue(a) { await today(a); const b = a.$("#tendall"); if (!b) return { n: 0, t: "no button" }; const m = b.textContent.match(/\((\d+)\)/); if (b.disabled) return { n: 0, t: "disabled", label: b.textContent.trim() }; b.click(); await tick(500); return { n: m ? +m[1] : null, t: a.toast(), label: b.textContent.trim() }; }
const chips = (a) => a.$$("[data-tjob]").filter((c) => !c.closest(".hidden")).map((c) => ({ k: c.dataset.tjob, bin: c.dataset.bin, done: c.getAttribute("aria-pressed") === "true", el: c, txt: c.textContent.trim() }));
async function roundByBin(a, { skip = () => false, fine = true } = {}) {
  await today(a); const v = a.$('[data-tview="bin"]'); if (v) { v.click(); await tick(80); }
  let n = 0;
  for (let guard = 0; guard < 600; guard++) {
    const c = chips(a).find((x) => !x.done && !skip(x)); if (!c) break;
    c.el.click(); await tick(120); n++;
  }
  if (fine) for (let guard = 0; guard < 300; guard++) { const f = a.$$("[data-tfine]").find((x) => x.getAttribute("aria-pressed") !== "true" && !x.closest(".hidden")); if (!f) break; f.click(); await tick(100); n++; }
  return n;
}
async function undoToast(a) { const b = a.w.document.getElementById("toastact"); if (!b || a.w.document.getElementById("toast").classList.contains("hidden") || !/Undo/.test(b.textContent)) return false; b.click(); await tick(300); return true; }
// ---------- Money forms ----------
async function money(a) { await closeAll(a); await a.tab("money"); }
async function saleForm(a, { type = "Sold", bin = "", what = "", qty = "", price = "", buyer = "", platform = "", fee = "", cat = "", date = "", note = "", twice = true } = {}) {
  await money(a); const sb = find(a, "button", /^\s*(Log A )?Sale Or Trade\s*$/) || find(a, "#sale") || find(a, "button", /Sale/); if (!sb) throw new Error("no Sale button"); sb.click(); await tick(120);
  if (type !== "Sold") { a.put("#stype", type); await tick(80); }
  if (bin) { a.put("#sfor", bin); await tick(80); }
  if (a.$("#swhat_sel") && what) { const opt = [...a.$("#swhat_sel").options].find((o) => o.value === what); a.put("#swhat_sel", opt ? what : "__other__"); await tick(60); }
  if (what && a.$("#swhat")) a.put("#swhat", what);
  if (qty !== "") a.put("#sqty", String(qty)); if (price !== "") a.put("#sprice", String(price));
  if (buyer) a.put("#sbuyer", buyer); if (platform && a.$("#splatform")) a.put("#splatform", platform); if (fee !== "" && a.$("#sfee")) a.put("#sfee", String(fee));
  if (cat) a.put("#scat", cat); if (note) a.put("#snote", note); if (date) a.put("#sdate", date);
  await a.click("#ssave", 400); let t = a.toast();
  if (twice && a.$("#ssave") && a.$("#ov")) { const t1 = t; await a.click("#ssave", 400); t = t1 + " || " + a.toast(); }
  const still = !!a.$("#ssave"); await closeAll(a); return { t, still };
}
async function buyForm(a, { bin = "", what = "", qty = "", price = "", cat = "", seller = "", order = false, date = "" } = {}) {
  await money(a); const bb = find(a, "button", /^\s*Purchase\s*$/); if (!bb) throw new Error("no Purchase button"); bb.click(); await tick(120);
  if (bin) { a.put("#bfor", bin); await tick(80); }
  if (cat) { a.put("#bcat", cat); await tick(80); }
  if (what) a.put("#bwhat", what); if (qty !== "") a.put("#bqty", String(qty)); if (price !== "") a.put("#bprice", String(price));
  if (seller && a.$("#bseller")) a.put("#bseller", seller); if (order && a.$("#iorder")) { a.put("#iorder", true); await tick(60); }
  if (date) a.put("#bdate", date);
  await a.click("#bsave", 500); const t = a.toast(); const still = !!a.$("#bsave"); await closeAll(a); return { t, still };
}
// ---------- Edit Bin ----------
async function editBin(a, name, vals) {
  await open(a, name); const e = a.$("#editbtn"); if (!e) throw new Error("no #editbtn"); e.click(); await tick(120);
  for (const [k, v] of Object.entries(vals)) { const el = a.$("#ed_" + k); if (!el) throw new Error("no #ed_" + k); a.put(el, v); }
  await a.click("#edsave", 400); const t = a.toast(); await closeAll(a); return t;
}
module.exports.chips = chips; Object.assign(module.exports, { today, logAllDue, roundByBin, undoToast, money, saleForm, buyForm, editBin });
// ---------- selling (isosell.js sheets, reached the way Money › Sales Log reaches them) ----------
const S = (a) => a.w.ARC.ISOSELL;
async function claimsSheet(a, line) { await closeAll(a); S(a).go(a.card(), "claims", { isoClaimLine: line || null, isoClaimF: null }); await tick(120); }
async function addClaim(a, { line, who, n = 1, size = "", price = "", state = "", hold = "" }) {
  await claimsSheet(a, line);
  if (a.$("#cl_line") && line) { const o = [...a.$("#cl_line").options].find((x) => x.value === line || x.textContent.trim().startsWith(line)); if (o) a.put("#cl_line", o.value); await tick(60); }
  a.put("#cl_who", who); a.put("#cl_n", String(n)); if (size !== "") a.put("#cl_size", String(size)); if (price !== "") a.put("#cl_price", String(price));
  if (state && a.$("#cl_state")) { a.put("#cl_state", state); await tick(60); } if (hold && a.$("#cl_hold")) a.put("#cl_hold", hold);
  const b = a.$("#cl_add"); if (!b) throw new Error("no #cl_add"); b.click(); await tick(250); return a.toast();
}
const claims = (a) => S(a).claimsAll();
async function claimAct(a, id, attr, extra) { await claimsSheet(a, null); const b = a.$(`[${attr}="${id}"]`); if (!b) throw new Error(`no ${attr} for ${id}`); b.click(); await tick(150); if (extra) await extra(); return a.toast(); }
// the claim's 📦 Log Sale: the Sale form filled in from it; optional shipping, then Save
async function claimSale(a, id, { ship = null } = {}) {
  await claimsSheet(a, null); const b = a.$(`[data-clsale="${id}"]`); if (!b) throw new Error("no Log Sale for " + id); b.click(); await tick(150);
  const form = { bin: a.$("#sfor") && a.$("#sfor").value, qty: a.$("#sqty") && a.$("#sqty").value, price: a.$("#sprice") && a.$("#sprice").value, buyer: a.$("#sbuyer") && a.$("#sbuyer").value };
  if (ship) await fillShip(a, ship);
  await a.click("#ssave", 400); let t = a.toast(); if (a.$("#ssave") && a.$("#ov")) { await a.click("#ssave", 400); t += " || " + a.toast(); }
  await closeAll(a); return { t, form };
}
async function fillShip(a, { pack = "", carrier = "USPS", track = "", charged = "", postage = "" }) {
  const d = a.$("#sship"); if (!d) throw new Error("no #sship"); d.open = true; d.dispatchEvent(new a.w.Event("toggle")); await tick(30);
  if (pack) a.put("#sh_pack", pack); if (carrier) a.put("#sh_car", carrier); if (track) a.put("#sh_trk", track);
  if (charged !== "") { if (a.$("#sh_in")) a.put("#sh_in", String(charged)); else return "no Pro shipping boxes"; } if (postage !== "" && a.$("#sh_post")) a.put("#sh_post", String(postage));
  return "";
}
async function doa(a, uid, { dead, refund = "", note = "" }) {
  await closeAll(a); S(a).go(a.card(), "saled", { isoSaleUid: uid }); await tick(120);
  const b = a.$('[data-isosaleform="doa"]') || find(a, "button", /DOA/); if (!b) throw new Error("no DOA button"); b.click(); await tick(120);
  a.put("#sd_dead", String(dead)); if (refund !== "") a.put("#sd_ref", String(refund)); if (note) a.put("#sd_dnote", note);
  await a.click("#sd_doago", 300); const t = a.toast(); await closeAll(a); return t;
}
async function saleWithShip(a, o) {
  await money(a); const sb = find(a, "button", /^\s*(Log A )?Sale Or Trade\s*$/); sb.click(); await tick(120);
  if (o.type && o.type !== "Sold") { a.put("#stype", o.type); await tick(80); }
  if (o.bin) { a.put("#sfor", o.bin); await tick(80); }
  if (o.what && a.$("#swhat")) a.put("#swhat", o.what);
  if (o.qty !== undefined) a.put("#sqty", String(o.qty)); if (o.price !== undefined) a.put("#sprice", String(o.price));
  if (o.buyer) a.put("#sbuyer", o.buyer); if (o.platform && a.$("#splatform")) a.put("#splatform", o.platform); if (o.fee !== undefined && a.$("#sfee")) a.put("#sfee", String(o.fee));
  let shipNote = ""; if (o.ship) shipNote = await fillShip(a, o.ship);
  const pre = { qty: a.$("#sqty") && a.$("#sqty").value, price: a.$("#sprice") && a.$("#sprice").value };
  await a.click("#ssave", 400); let t = a.toast(); if (a.$("#ssave") && a.$("#ov") && o.twice !== false) { await a.click("#ssave", 400); t += " || " + a.toast(); }
  const still = !!a.$("#ssave"); await closeAll(a); return { t, still, shipNote, pre };
}
Object.assign(module.exports, { S, claimsSheet, addClaim, claims, claimAct, claimSale, fillShip, doa, saleWithShip });
