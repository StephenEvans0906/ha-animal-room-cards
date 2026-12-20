// Duet item F: a brand-new user's walk through the Siphon app (app/www) in jsdom, the way test/test66.js boots it.
// Run from the repo root:  node reports/2026-12-18-F/duet-F-walk.js
// Prints every toast, flags actions that gave no toast, and collects every title, label and button text seen on the way
// (the Title Case check is done on that list at the end). jsdom has no layout, so tap sizes and 320/412px are NOT checked here.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const ROOT = process.env.REPO || "/root/w/zr2wA";
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));

async function boot(files = {}, { pro = true } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const opened = [];
  w.open = (u) => { opened.push(u); return null; };
  const notif = { scheduled: [], perm: "granted" };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: { async share(x) { opened.push("share:" + (x.title || x.url || "")); } }, Browser: { async open({ url }) { opened.push(url); } },
    App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  // the app's own toasts (not hass-notification) land in #toasttext: watch it too
  const tt = w.document.getElementById("toasttext");
  new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  return { w, files, opened, notif, toasts, card, R, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
}

// ---- what a step said ----
const steps = [];
const silent = [];
async function act(h, name, fn, { expectToast = true, wait = 120 } = {}) {
  const before = h.toasts.length;
  let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(before);
  steps.push({ name, said, err: err && String(err.message || err) });
  console.log(`• ${name}${err ? `  !! ERROR ${err.message || err}` : ""}\n    ${said.length ? said.map((x) => `toast: ${x}`).join("\n    ") : "(no toast)"}`);
  if (expectToast && !said.length) silent.push(name);
  return said;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const pickEv = (h, ev) => set(h, "ev", ev, "change");

// ---- census of words on screen ----
const seen = new Map(); // text -> {kind, where}
function census(h, where) {
  const roots = [h.w.document, h.R()];
  const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ").replace(/\s+/g, " ").trim();
  const hidden = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement || (e.getRootNode && e.getRootNode().host)) { if (e.classList && e.classList.contains("hidden")) return true; } return false; };
  for (const r of roots) {
    const add = (kind, el, text) => { text = (text || "").replace(/\s+/g, " ").trim(); if (!text || hidden(el)) return; if (!seen.has(text)) seen.set(text, { kind, where }); };
    r.querySelectorAll("button, .btn").forEach((el) => add("button", el, el.textContent));
    r.querySelectorAll("h1, h2, .mtitle, .big, summary").forEach((el) => add("title", el, el.textContent));
    r.querySelectorAll("label").forEach((el) => add("label", el, own(el)));
    r.querySelectorAll(".kv > span:first-child").forEach((el) => add("label", el, own(el)));
    r.querySelectorAll("option").forEach((el) => add("option", el, el.textContent));
    r.querySelectorAll(".sect, .stitle, .sh, .stat span").forEach((el) => add("label", el, el.textContent));
    r.querySelectorAll(".banner").forEach((el) => add("banner", el, own(el) || el.textContent));
  }
}
const SMALL = new Set([]);
function notTitleCase(s) {
  // labels and buttons only; a sentence (ends with . or has 9+ words) may be normal case
  const t = s.replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F\u2190-\u21FF✓✕›…•·→↩️⬇️➕]/gu, " ").trim();
  if (!t || /[.!?]$/.test(t) && t.split(/\s+/).length > 6) return null;
  if (t.split(/\s+/).length > 9) return null;
  const bad = t.split(/[\s/(]+/).filter((wd) => /^[a-z]/.test(wd) && !/^(e\.g\.|vs\.?|x|ml|g|oz|gal|kg|lb|mg|ppm|dkh|gh|kh|ph|tds|wc)$/i.test(wd) && !/^\d/.test(wd));
  return bad.length ? bad : null;
}

(async () => {
  // ================= 1. first run, empty phone =================
  let h = await boot({});
  console.log("\n=== 1. First run ===");
  census(h, "welcome");
  console.log("Main page head:", h.R().querySelector(".first") ? h.R().querySelector(".first").textContent.replace(/\s+/g, " ").trim() : "(no welcome block)");
  console.log("Data page visible on first run?", !h.$a("dataview").classList.contains("hidden"), "card visible?", !h.$a("cardview").classList.contains("hidden"));

  // ================= 2. Sample Tanks =================
  console.log("\n=== 2. Sample Tanks ===");
  await act(h, "Try Sample Tanks", () => click(h, "trysamples"), { wait: 500 });
  census(h, "samples main");
  const sampleNames = [...h.R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim().slice(0, 60));
  console.log("tiles:", sampleNames);
  await act(h, "Open a sample tank", () => openTank(h, "Planted 29"), { expectToast: false });
  census(h, "sample tank popup");
  await act(h, "Close popup", () => click(h, "close"), { expectToast: false });
  await act(h, "Open Money (samples)", () => click(h, "moneyopen"), { expectToast: false });
  census(h, "money (samples)");
  console.log("Money popup text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 700));
  await act(h, "Close Money", () => click(h, "close"), { expectToast: false });
  await act(h, "Clear Samples (first tap arms it)", () => click(h, "clearsamples"), { expectToast: false });
  console.log("    button now:", h.$("clearsamples") && h.$("clearsamples").textContent);
  await tick(500); // past the double-tap guard
  await act(h, "Clear Samples (second tap)", () => click(h, "clearsamples"), { wait: 500 });
  console.log("    tanks left:", P(h.files["fishroom/tanks.json"]).length, "welcome back?", !!h.$("firsttank"), "samples button back?", !!h.$("trysamples"));

  // ================= 3. First real tank =================
  console.log("\n=== 3. First real tank ===");
  await act(h, "Add Your First Tank", () => click(h, "firsttank"), { expectToast: false });
  census(h, "add tank form");
  console.log("Add Tank form text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 1500));
  await act(h, "Save with no name", () => click(h, "edsave"));
  await act(h, "Remind Me Every 7 Days", () => click(h, "wcq7"));
  await act(h, "Save first tank", async () => { set(h, "ed_name", "Living Room 40"); click(h, "edsave"); }, { wait: 300 });
  census(h, "main, one tank");
  console.log("Main page summary:", h.R().querySelector("ha-card").textContent.replace(/\s+/g, " ").trim().slice(0, 600));

  // ================= 4. Logging =================
  console.log("\n=== 4. Logging ===");
  await act(h, "Open the tank", () => openTank(h, "Living Room 40"), { expectToast: false });
  census(h, "tank popup, new tank");
  console.log("Tank popup text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 1800));
  await act(h, "💧 30% WC", () => clickSel(h, '[data-wc="30"]'), { wait: 300 });
  // add livestock with an Added entry from the log form
  await act(h, "Log Added: Neon Tetra x12 $30", async () => { pickEv(h, "added"); await tick(); const sel = h.$("f_what_sel"); if (sel) { set(h, "f_what_sel", "__other__", "change"); await tick(); } set(h, "f_what", "Neon Tetra"); set(h, "f_count", "12"); set(h, "f_price", "30"); click(h, "logbtn"); }, { wait: 400 });
  // did-you-mean / confirm prompts?
  if (h.$("dym_yes") || h.$("dym_no")) { console.log("    a name question showed:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").slice(0, 300)); }
  census(h, "tank popup after added");
  console.log("    livestock now:", [...h.R().querySelectorAll(".kv")].map((k) => k.textContent.replace(/\s+/g, " ").trim()).filter((x) => /Neon/.test(x)));
  await act(h, "Log Loss: Neon Tetra x1", async () => { pickEv(h, "loss"); await tick(); census(h, "log form: loss"); set(h, "f_count", "1"); click(h, "logbtn"); }, { wait: 400 });
  await act(h, "Log Birth: Neon Tetra x5", async () => { pickEv(h, "birth"); await tick(); census(h, "log form: birth"); set(h, "f_count", "5"); click(h, "logbtn"); }, { wait: 400 });
  await act(h, "Log with nothing typed (Loss, no count)", async () => { pickEv(h, "loss"); await tick(); click(h, "logbtn"); }, { wait: 300 });
  for (const ev of ["test", "feed", "filter", "dose", "count", "note", "molt", "berried", "trim", "sale", "expense", "wc"]) { try { pickEv(h, ev); await tick(); census(h, "log form: " + ev); } catch (e) { console.log("  form", ev, e.message); } }
  await act(h, "Close tank", () => click(h, "close"), { expectToast: false });

  // sale and purchase from the header buttons
  await act(h, "Open 💵 Sale", () => click(h, "saleopen"), { expectToast: false });
  census(h, "sale form");
  console.log("Sale form text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 900));
  await act(h, "Save sale with nothing picked", () => click(h, "ssave"));
  await act(h, "Sale: 4 Neon Tetra, $12, buyer Club", async () => {
    if (h.$("sfor")) { const o = [...h.$("sfor").options].find((x) => /Living/.test(x.textContent)); if (o) set(h, "sfor", o.value, "change"); await tick(); }
    if (h.$("swhat_sel")) { const o = [...h.$("swhat_sel").options].find((x) => /Neon/.test(x.textContent)); set(h, "swhat_sel", o ? o.value : "__other__", "change"); await tick(); }
    else set(h, "swhat", "Neon Tetra");
    set(h, "sqty", "4"); set(h, "sprice", "12"); set(h, "sbuyer", "Club"); click(h, "ssave");
  }, { wait: 400 });
  if (h.$("dym_yes")) { console.log("    name question:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").slice(0, 300)); }
  await act(h, "Open 🧾 Purchase", () => click(h, "buyopen"), { expectToast: false });
  census(h, "purchase form");
  console.log("Purchase form text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 900));
  await act(h, "Save purchase with nothing typed", () => click(h, "bsave"));
  await act(h, "Purchase: Fluval filter $89.99", async () => {
    if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); }
    set(h, "bwhat", "Fluval 207 Filter"); set(h, "bprice", "89.99");
    if (h.$("bcat")) { const o = [...h.$("bcat").options].find((x) => /Equip|Gear|Supplies/.test(x.textContent)); if (o) set(h, "bcat", o.value, "change"); }
    click(h, "bsave");
  }, { wait: 400 });
  if (h.$("dym_yes")) { console.log("    name question:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").slice(0, 300)); }

  // ================= 5. Move =================
  console.log("\n=== 5. Move ===");
  await act(h, "Add a second tank", async () => { click(h, "addtankbtn"); await tick(); census(h, "add tank form (2nd)"); set(h, "ed_name", "Quarantine 10"); click(h, "edsave"); }, { wait: 300 });
  await act(h, "Open tank → ↪️ Move", async () => { openTank(h, "Living Room 40"); await tick(); click(h, "movebtn"); }, { expectToast: false });
  census(h, "move form");
  console.log("Move form text:", h.R().querySelector(".modal") && h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 900));
  await act(h, "Move with nothing chosen", () => click(h, "mvsave"));
  await act(h, "Move 3 Neon Tetra to Quarantine 10", async () => {
    const dest = [...h.$("mv_dest").options].find((x) => /Quarantine/.test(x.textContent)); set(h, "mv_dest", dest.value, "change"); await tick();
    const what = [...h.$("mv_what").options].find((x) => /Neon/.test(x.textContent)); if (what) set(h, "mv_what", what.value, "change"); await tick();
    set(h, "mv_count", "3"); click(h, "mvsave");
  }, { wait: 400 });

  // ================= 6. Edit Tank / Edit Entry / delete =================
  console.log("\n=== 6. Edit Tank, Edit Entry, Delete ===");
  if (!h.$("ov")) { openTank(h, "Living Room 40"); await tick(); }
  await act(h, "✏️ Edit (tank)", () => click(h, "editbtn"), { expectToast: false });
  census(h, "edit tank");
  console.log("Edit Tank text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 2500));
  await act(h, "Edit Tank: save with no change", () => click(h, "edsave"), { wait: 300 });
  if (!h.$("editbtn")) { if (!h.$("ov")) { openTank(h, "Living Room 40"); await tick(); } }
  await act(h, "Edit Tank: WC every 10 days, save", async () => { click(h, "editbtn"); await tick(); set(h, "ed_wcDays", "10"); click(h, "edsave"); }, { wait: 400 });
  if (!h.$("ov")) { openTank(h, "Living Room 40"); await tick(); }
  const edits = [...h.R().querySelectorAll("[data-editlog]")];
  console.log("    recent entries with edit buttons:", edits.length, edits.slice(0, 8).map((e) => (e.closest(".logrow, .lrow, li, div") || e).textContent.replace(/\s+/g, " ").trim().slice(0, 80)));
  const lossBtn = edits.find((e) => /Loss/.test((e.closest("div") || e).textContent));
  await act(h, "Open Edit Entry (Loss)", () => (lossBtn || edits[0]).click(), { expectToast: false });
  census(h, "edit entry");
  console.log("Edit Entry text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 900));
  await act(h, "Edit Entry: save unchanged", () => click(h, "lesave"), { wait: 300 });
  const edits2 = [...h.R().querySelectorAll("[data-editlog]")];
  const lb = edits2.find((e) => /Loss/.test((e.closest("div") || e).textContent)) || edits2[0];
  await act(h, "Edit Entry: count 1 → 2, save", async () => { lb.click(); await tick(); const c = h.R().querySelector("#le_count"); if (!c) throw new Error("no #le_count"); set(h, "le_count", "2"); click(h, "lesave"); }, { wait: 400 });
  await tick(1500); { const m = h.R().textContent.replace(/\s+/g, " "); const i = m.indexOf("Livestock"); console.log("AFTER EDIT (1.5 s) livestock:", m.slice(i, i + 60)); const t = h.R().querySelector(".modal"); } { const L = JSON.parse(h.files["fishroom/log.json"]).map((x) => JSON.parse(x.description)).filter((d) => /loss|added|birth|sale/.test(d.type)); console.log("LOG:", JSON.stringify(L.filter((d) => d.type === "loss"))); const T = JSON.parse(h.files["fishroom/tanks.json"]).map((x) => JSON.parse(x.description)); console.log("TANKS:", JSON.stringify(T.map((t) => [t.name, t.livestock])));}
  const dels = [...h.R().querySelectorAll("[data-del]")];
  console.log("    delete buttons:", dels.length, dels.slice(0, 3).map((d) => d.textContent.trim() + " aria=" + d.getAttribute("aria-label")));
  if (dels.length) {
    await act(h, "Delete: first tap", () => dels[0].click(), { expectToast: false });
    const again = [...h.R().querySelectorAll("[data-del]")].find((d) => /again|sure|confirm/i.test(d.textContent + (d.getAttribute("aria-label") || ""))) || [...h.R().querySelectorAll("[data-del]")][0];
    console.log("    after first tap:", again && again.textContent.trim());
    await tick(500);
    await act(h, "Delete: second tap", () => again.click(), { wait: 400 });
  }
  census(h, "tank popup after edits");

  // ================= 7. Money =================
  console.log("\n=== 7. Money ===");
  if (h.$("ov")) { click(h, "close"); await tick(); }
  await act(h, "Open 💰 Money", () => click(h, "moneyopen"), { expectToast: false });
  census(h, "money");
  console.log("Money text:", h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 1500));
  await act(h, "Money On The Main Page → Always Big", () => set(h, "moneypref", "show", "change"));
  await act(h, "Money ⬇️ Export", () => click(h, "moneyexport"), { expectToast: false });
  census(h, "export");
  console.log("Export text:", h.R().querySelector(".modal") && h.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 700));
  for (const id of ["ex_log", "ex_money", "ex_json"]) if (h.$(id)) await act(h, `Export: ${h.$(id).textContent.trim()}`, () => click(h, id), { wait: 300 });
  if (h.$("ov")) { click(h, "close"); await tick(); }

  // ================= 8. Phone Data: reminders, feedback =================
  console.log("\n=== 8. Backup & Phone Data: reminders, feedback ===");
  await act(h, "⚙️ Backup & Phone Data", () => click(h, "dataopen", h.w.document), { expectToast: false, wait: 300 });
  census(h, "data page");
  const vis = (id) => h.$a(id) && !h.$a(id).classList.contains("hidden");
  console.log("    cards visible:", ["onphone", "hacard", "importcard", "procard", "remcard", "unitcard", "fbcard"].filter(vis));
  console.log("    Pro text:", h.$a("prostatus").textContent);
  console.log("    auto info:", h.$a("auto_info").textContent);
  if (vis("remcard")) {
    await act(h, "Turn On Phone Reminders", () => click(h, "remtoggle", h.w.document), { wait: 400 });
    console.log("    status:", h.$a("remstatus").textContent, "| scheduled:", h.notif.scheduled.length, h.notif.scheduled.slice(0, 2).map((n) => `${n.title} — ${n.body}`));
    census(h, "data page, reminders on");
    if (vis("remtest")) await act(h, "Send A Test Reminder", () => click(h, "remtest", h.w.document), { wait: 300 });
    await act(h, "Change reminder time to 07:30", () => set(h, "remtime", "07:30", "change", h.w.document), { wait: 300 });
    if (vis("remoff")) await act(h, "Turn Off Phone Reminders", () => click(h, "remoff", h.w.document), { wait: 300 });
    h.notif.perm = "denied";
    await act(h, "Turn On with notifications denied", () => click(h, "remtoggle", h.w.document), { wait: 400 });
    console.log("    status:", h.$a("remstatus").textContent);
  }
  if (vis("fbcard")) {
    await act(h, "✉️ Send Feedback", () => click(h, "feedback", h.w.document), { wait: 300 });
    console.log("    opened:", h.opened.slice(-1).map((u) => decodeURIComponent(String(u)).slice(0, 600)));
  }
  await act(h, "Temperature: °F → °C", () => click(h, "tempunit", h.w.document));
  await act(h, "Paste Backup (open)", () => click(h, "pasteopen", h.w.document), { expectToast: false });
  await act(h, "Check Backup with empty box", () => click(h, "pastego", h.w.document));
  await act(h, "Check Backup with junk text", () => { set(h, "pastetext", "hello", "input", h.w.document); click(h, "pastego", h.w.document); });
  console.log("    msg:", h.$a("msg").textContent);
  if (vis("propreview")) await act(h, "Preview Free Version", () => click(h, "propreview", h.w.document), { wait: 300 });
  console.log("    back button:", vis("back") ? h.$a("back").textContent : "(hidden)");
  await act(h, "🐟 Open Siphon", () => click(h, "back", h.w.document), { expectToast: false });

  // ================= 9. Free version: the tank limit, Get Pro =================
  console.log("\n=== 9. Free version ===");
  const h2 = await boot({}, { pro: false });
  for (let i = 1; i <= 6; i++) {
    await act(h2, `Free: add tank ${i}`, async () => { click(h2, h2.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(); if (!h2.$("ed_name")) throw new Error("no tank form: " + (h2.R().querySelector(".modal") || {}).textContent); set(h2, "ed_name", `Tank ${i}`); click(h2, "edsave"); }, { wait: 250, expectToast: i < 6 });
  }
  census(h2, "pro limit");
  console.log("Limit popup:", h2.R().querySelector(".modal") && h2.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 600));
  if (h2.$("getpro")) await act(h2, "Get Siphon Pro", () => click(h2, "getpro"), { wait: 300 });
  await act(h2, "Data page (free)", () => click(h2, "dataopen", h2.w.document), { expectToast: false, wait: 300 });
  console.log("    remcard visible (free):", !h2.$a("remcard").classList.contains("hidden"), "| fbcard:", !h2.$a("fbcard").classList.contains("hidden"), "| Pro text:", h2.$a("prostatus").textContent);
  census(h2, "data page (free)");

  // ================= 10. More: counts after deleting a move, archive, planned tank, supplies, blocked notifications =================
  console.log("\n=== 10. More ===");
  const cnt = (hh, tank, name) => { const t = P(hh.files["fishroom/tanks.json"]).map((x) => P(x.description)).find((x) => x.name === tank); const r = t && (t.livestock || []).find((x) => x.name === name); return r ? r.count : null; };
  const h3 = await boot({});
  for (const n of ["Main 40", "Grow Out 20"]) { click(h3, h3.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(); set(h3, "ed_name", n); click(h3, "edsave"); await tick(250); }
  openTank(h3, "Main 40"); await tick();
  pickEv(h3, "added"); await tick(); if (h3.$("f_what_sel")) { set(h3, "f_what_sel", "__other__", "change"); await tick(); } set(h3, "f_what", "Guppy"); set(h3, "f_count", "10"); click(h3, "logbtn"); await tick(400);
  click(h3, "movebtn"); await tick();
  { const d = [...h3.$("mv_dest").options].find((x) => /Grow/.test(x.textContent)); set(h3, "mv_dest", d.value, "change"); await tick(); set(h3, "mv_count", "4"); click(h3, "mvsave"); await tick(400); }
  console.log("    after move 4 Guppy: Main 40 =", cnt(h3, "Main 40", "Guppy"), "| Grow Out 20 =", cnt(h3, "Grow Out 20", "Guppy"));
  if (!h3.$("ov")) { openTank(h3, "Main 40"); await tick(); }
  const mo = [...h3.R().querySelectorAll(".logline")].find((x) => /Moved Out/.test(x.textContent));
  const del = mo && mo.querySelector("[data-del]");
  await act(h3, "Delete the Moved Out entry (tap twice)", async () => { del.click(); await tick(500); const again = [...h3.R().querySelectorAll(".logline")].find((x) => /Moved Out/.test(x.textContent)).querySelector("[data-del]"); again.click(); }, { wait: 400 });
  console.log("    after deleting Moved Out: Main 40 =", cnt(h3, "Main 40", "Guppy"), "| Grow Out 20 =", cnt(h3, "Grow Out 20", "Guppy"), "(10 guppies in all before)");
  // archive and unarchive
  if (!h3.$("ov")) { openTank(h3, "Grow Out 20"); await tick(); } else { click(h3, "close"); await tick(); openTank(h3, "Grow Out 20"); await tick(); }
  await act(h3, "🗄️ Archive (first tap)", () => click(h3, "archbtn"), { expectToast: false });
  console.log("    button now:", h3.$("archbtn") && h3.$("archbtn").textContent);
  await tick(500);
  await act(h3, "🗄️ Archive (second tap)", () => click(h3, "archbtn"), { wait: 400 });
  console.log("    popup still open?", !!h3.$("ov"), "| archived section:", (h3.R().textContent.match(/Archived[^]{0,80}/) || [""])[0].replace(/\s+/g, " "));
  census(h3, "main with an archived tank");
  const arch = [...h3.R().querySelectorAll("[data-open], button")].find((b) => /Grow Out 20/.test(b.textContent));
  await act(h3, "Open archived tank", () => arch.click(), { expectToast: false });
  if (h3.R().querySelector("[data-unarch]")) await act(h3, "♻️ Unarchive", () => clickSel(h3, "[data-unarch]"), { wait: 400 });
  // planned tank
  if (h3.$("ov")) { click(h3, "close"); await tick(); }
  await act(h3, "Add a planned tank", async () => { click(h3, "addtankbtn"); await tick(); set(h3, "ed_name", "Future 75"); const pl = h3.$("ed_planned"); pl.checked = true; pl.dispatchEvent(new h3.w.Event("change", { bubbles: true })); click(h3, "edsave"); }, { wait: 400 });
  openTank(h3, "Future 75"); await tick();
  census(h3, "planned tank popup");
  console.log("    planned popup:", h3.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 300));
  await act(h3, "▶️ Start This Tank", () => clickSel(h3, "[data-start]"), { wait: 400 });
  if (h3.$("ov")) { click(h3, "close"); await tick(); }
  // supplies
  await act(h3, "➕ Supply (open)", () => click(h3, "supadd"), { expectToast: false });
  census(h3, "supply form");
  console.log("    supply form:", h3.R().querySelector(".modal").textContent.replace(/\s+/g, " ").trim().slice(0, 400));
  await act(h3, "Supply: save empty", () => click(h3, "spsave"));
  await act(h3, "Supply: Prime, 1 bottle, low at 1", async () => { set(h3, "sp_name", "Seachem Prime"); set(h3, "sp_qty", "1"); set(h3, "sp_low", "1"); click(h3, "spsave"); }, { wait: 400 });
  const inc = h3.R().querySelector("[data-supinc]"), dec = h3.R().querySelector("[data-supdec]");
  if (inc) await act(h3, "Supply +", () => inc.click(), { wait: 300 });
  const dec2 = h3.R().querySelector("[data-supdec]");
  if (dec2) await act(h3, "Supply −", () => dec2.click(), { wait: 300 });
  const so = h3.R().querySelector("[data-supopen]");
  if (so) { so.click(); await tick(); await act(h3, "Supply: Delete (first tap)", () => click(h3, "spdel"), { expectToast: false }); console.log("    button now:", h3.$("spdel") && h3.$("spdel").textContent); await tick(500); if (h3.$("spdel")) await act(h3, "Supply: Delete (second tap)", () => click(h3, "spdel"), { wait: 400 }); }
  // reminders turned on while Android blocks notifications
  await act(h3, "Data page", () => click(h3, "dataopen", h3.w.document), { expectToast: false, wait: 300 });
  h3.notif.perm = "denied";
  await act(h3, "Turn On Phone Reminders (notifications denied)", () => click(h3, "remtoggle", h3.w.document), { wait: 400 });
  console.log("    button:", h3.$a("remtoggle").textContent, "| status:", h3.$a("remstatus").textContent || "(none)");
  // a sample tank kept after the user logs to it
  const h4 = await boot({});
  click(h4, "trysamples"); await tick(500);
  await act(h4, "Add a real tank while samples show", async () => { click(h4, "addtankbtn"); await tick(); set(h4, "ed_name", "My Real Tank"); click(h4, "edsave"); }, { wait: 400 });
  openTank(h4, "Planted 29"); await tick(); await act(h4, "Log a 30% WC on a sample tank", () => clickSel(h4, '[data-wc="30"]'), { wait: 400 }); click(h4, "close"); await tick();
  click(h4, "clearsamples"); await tick(500);
  await act(h4, "Clear Samples with real data mixed in", () => click(h4, "clearsamples"), { wait: 500 });
  console.log("    tanks left:", P(h4.files["fishroom/tanks.json"]).map((x) => x.summary));

  // ================= report =================
  console.log("\n=== Actions that gave no toast ===");
  silent.forEach((x) => console.log("  - " + x));
  console.log("\n=== Labels, titles and buttons that aren't Title Case ===");
  for (const [text, { kind, where }] of seen) { const bad = notTitleCase(text); if (bad && kind !== "option" || bad && kind === "option" && text.length < 40) console.log(`  [${kind}] "${text}"  (${where}) → ${bad.join(", ")}`); }
  console.log("\n=== Toast texts that aren't Title Case (short ones only) ===");
  const allT = [...new Set(steps.flatMap((s) => s.said))];
  allT.forEach((t) => { const bad = notTitleCase(t); if (bad) console.log(`  "${t}" → ${bad.join(", ")}`); });
  if (process.env.DUMP) for (const [t, v] of seen) console.log(`  {${v.kind}} ${t}`);
  console.log(`\n${steps.length} steps, ${seen.size} distinct texts seen.`);
  process.exit(0);
})().catch((e) => { console.error("WALK FAILED", e); process.exit(1); });
