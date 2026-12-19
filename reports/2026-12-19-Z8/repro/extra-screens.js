// Z8: the screens the W1 walks don't reach, for a brand-new phone-only user on day one: the welcome screen and sample
// tanks, a sale (tank form and 💵 Sale), Money with sales, Search, the graph, Tank Details, plant history, the photo
// viewer, an armed delete, Did You Mean, an archived and a planned tank, the free limit popup, Phone Reminders (with the
// notification text), Export and the end of the day (fake clock to 9 PM, then the next morning).
// Run: REPO=<checkout> node wrap-census.js extra-screens   (needs out/walk1-state.json from walk1.js)
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { act, set, setEl, click, clickSel, clickText, openTank, pickEv, census, tick } = L;
const show = (label, s) => console.log(`    [${label}] ${String(s).replace(/\s+/g, " ").slice(0, 900)}`);
const statePath = path.join(__dirname, "../out/walk1-state.json");
const T = async (name, fn) => { try { await fn(); } catch (e) { console.log(`  !! ${name}: ${e.message}`); } };
const closeAll = async (h) => { for (let i = 0; i < 4 && h.$("ov"); i++) { const b = h.$("lecancel") || h.$("edcancel") || h.$("mvcancel") || h.$("plhistclose") || h.$("close"); if (!b) break; b.click(); await tick(60); } };

(async () => {
  // ---------- 1. a fresh phone: welcome, then sample tanks ----------
  console.log("=== 1. Welcome and sample tanks ===");
  const e = await L.boot({});
  census(e, "welcome (empty phone)");
  show("welcome", e.pageText());
  await T("samples", async () => {
    await act(e, "🐟 Try Sample Tanks", () => click(e, "trysamples"), { wait: 400 });
    census(e, "sample tanks main"); show("samples main", e.pageText());
    for (const b of [...e.R().querySelectorAll("[data-open]")]) { b.click(); await tick(80); census(e, "sample tank popup"); show("sample popup", e.modalText().slice(0, 600)); await closeAll(e); }
    if (e.$("moneyopen")) { click(e, "moneyopen"); await tick(80); census(e, "sample money"); show("sample money", e.modalText()); await closeAll(e); }
    if (e.$("clearsamples")) { await act(e, "Clear Samples", () => click(e, "clearsamples"), { wait: 300 }); await act(e, "Clear Samples (again)", () => e.$("clearsamples") && click(e, "clearsamples"), { wait: 300, expectToast: false }); census(e, "after clear samples"); show("after clear", e.pageText()); }
  });

  // ---------- 2. the walk1 room ----------
  if (!fs.existsSync(statePath)) { console.error("run walk1.js first"); process.exit(1); }
  const { files } = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const h = await L.boot(files);
  console.log("\n=== 2. A sale from the tank popup, then 💵 Sale ===");
  await T("tank sale", async () => {
    openTank(h, "Shrimp 10"); await tick();
    pickEv(h, "sale"); await tick(40); census(h, "log form: sale");
    if (h.$("f_what_sel")) { const o = [...h.$("f_what_sel").options].find((x) => /Blue Dream/.test(x.textContent)); if (o) set(h, "f_what_sel", o.value, "change"); }
    const q = h.R().querySelector("#f_count, #f_qty, [id=f_count]"); if (q) setEl(h, q, "5");
    const p = h.R().querySelector("#f_price"); if (p) setEl(h, p, "20");
    const b = h.R().querySelector("#f_buyer"); if (b) setEl(h, b, "Club Auction");
    await act(h, "Log a sale of 5 Blue Dream for $20", () => click(h, "logbtn"), { wait: 300 });
    census(h, "after tank sale"); await closeAll(h);
  });
  await T("💵 Sale popup", async () => {
    click(h, "saleopen"); await tick();
    set(h, "sfor", [...h.$("sfor").options].find((o) => /Planted/.test(o.textContent)).value, "change"); await tick();
    if (h.$("swhat_sel")) { const o = [...h.$("swhat_sel").options].find((x) => /Neon/.test(x.textContent)); if (o) set(h, "swhat_sel", o.value, "change"); else set(h, "swhat", "Neon Tetra"); } else set(h, "swhat", "Neon Tetra");
    set(h, "sqty", "2"); set(h, "sprice", "6"); set(h, "sbuyer", "Sam");
    census(h, "💵 Sale filled");
    await act(h, "💵 Sale: 2 Neon Tetra $6 to Sam", () => click(h, "ssave"), { wait: 300 });
  });
  census(h, "main after sales"); show("main after sales", h.pageText().slice(0, 700));
  await T("money", async () => { click(h, "moneyopen"); await tick(); census(h, "Money with sales"); show("money", h.modalText()); const y = h.$("moneyyear"); if (y) { for (const o of [...y.options]) { set(h, "moneyyear", o.value, "change"); await tick(40); census(h, `Money: ${o.textContent}`); } } await closeAll(h); });

  console.log("\n=== 3. Search ===");
  for (const q of ["neon", "wc", "sale", "dec 19", "zzz", "java"]) await T(`search ${q}`, async () => { if (!h.$("sq")) { click(h, "searchbtn"); await tick(); } set(h, "sq", q); await tick(80); census(h, `search "${q}"`); show(`search ${q}`, h.modalText().slice(0, 400)); });
  await closeAll(h);

  console.log("\n=== 4. Tank popup details ===");
  await T("graph etc", async () => {
    openTank(h, "Planted 20"); await tick();
    const g = h.R().querySelector("details.graph"); if (g) { g.open = true; g.dispatchEvent(new h.w.Event("toggle")); await tick(60); census(h, "graph open"); show("graph", g.textContent); }
    const det = [...h.R().querySelectorAll("details")].filter((d) => !d.classList.contains("graph")); for (const d of det) { d.open = true; d.dispatchEvent(new h.w.Event("toggle")); } await tick(40); census(h, "details open");
    const ph = h.R().querySelector("[data-plhist]"); if (ph) { ph.click(); await tick(60); census(h, "plant history"); show("plant history", h.modalText().slice(0, 500)); const c = h.$("plhistclose"); if (c) { c.click(); await tick(); } }
    const del = h.R().querySelector("[data-del]"); if (del) { del.click(); await tick(40); census(h, "armed delete"); show("armed", del.textContent + " | " + del.getAttribute("aria-label")); }
    if (h.$("recentmore")) { click(h, "recentmore"); await tick(40); census(h, "recent more"); }
    await closeAll(h);
  });
  await T("did you mean", async () => {
    openTank(h, "Planted 20"); await tick(); pickEv(h, "loss"); await tick(40);
    if (h.$("f_what_sel")) set(h, "f_what_sel", "__other__", "change"); await tick(30);
    if (h.$("f_what")) set(h, "f_what", "Neon Tetre"); const q = h.R().querySelector("#f_count"); if (q) setEl(h, q, "1");
    click(h, "logbtn"); await tick(100); census(h, "Did You Mean"); show("dym", h.modalText().slice(-400));
    if (h.$("dym_no")) { click(h, "dym_no"); await tick(80); }
    await closeAll(h);
  });

  console.log("\n=== 5. Planned and archived tanks, free limit ===");
  await T("planned", async () => { click(h, "addtankbtn"); await tick(); set(h, "ed_name", "Future 75"); const p = h.$("ed_planned"); p.checked = true; p.dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick(40); census(h, "add planned tank"); if (h.$("wcq0")) click(h, "wcq0"); await act(h, "Save planned tank", () => click(h, "edsave"), { wait: 300 }); await closeAll(h); openTank(h, "Future 75"); await tick(); census(h, "planned tank popup"); show("planned", h.modalText()); await closeAll(h); });
  await T("archive", async () => { openTank(h, "QT 10"); await tick(); click(h, "editbtn"); await tick(); const a = h.$("archbtn"); if (a) { a.click(); await tick(40); census(h, "archive armed"); if (h.$("archbtn")) h.$("archbtn").click(); await tick(300); } census(h, "after archive"); await closeAll(h); show("main", h.pageText().slice(0, 600)); const ar = [...h.R().querySelectorAll("[data-open]")].find((x) => /QT 10/.test(x.textContent)); if (ar) { ar.click(); await tick(); census(h, "archived tank popup"); show("archived", h.modalText()); await closeAll(h); } });
  await T("free limit", async () => {
    h.w.SiphonPro.active = false; h.card()._render && h.card()._render();
    for (const n of ["Extra 1", "Extra 2", "Extra 3"]) { click(h, "addtankbtn"); await tick(); census(h, "free: add tank"); if (!h.$("ed_name")) { show("limit popup", h.modalText()); census(h, "free limit popup"); await closeAll(h); break; } set(h, "ed_name", n); if (h.$("wcq0")) click(h, "wcq0"); click(h, "edsave"); await tick(300); await closeAll(h); }
    click(h, "moneyopen"); await tick(); census(h, "Money (free)"); show("money free", h.modalText().slice(0, 500)); await closeAll(h);
    h.w.SiphonPro.active = true;
  });

  console.log("\n=== 6. Phone Data: reminders, Pro, units, feedback ===");
  await T("data", async () => {
    click(h, "dataopen", h.w.document); await tick(200); census(h, "data page");
    await act(h, "Turn On Phone Reminders", () => click(h, "remtoggle", h.w.document), { wait: 400 });
    census(h, "reminders on");
    await act(h, "Send A Test Reminder", () => click(h, "remtest", h.w.document), { wait: 300 });
    show("notifications", L.J(h.notif.scheduled.map((n) => ({ title: n.title, body: n.body, largeBody: n.largeBody, at: String(n.schedule && n.schedule.at) }))).slice(0, 1500));
    h.notif.scheduled.forEach((n) => { L.steps.push({ name: "notification", said: [] }); require("./census2.js").addToast(`${n.title}: ${n.body}`, "phone notification"); });
    await act(h, "Preview Free Version", () => click(h, "propreview", h.w.document), { wait: 300 }); census(h, "pro preview free");
    await act(h, "Preview Free Version (back)", () => click(h, "propreview", h.w.document), { wait: 300 });
    await act(h, "Paste Backup open", () => click(h, "pasteopen", h.w.document), { expectToast: false }); census(h, "paste box");
    set(h, "pastetext", "not a backup", "input", h.w.document); await act(h, "Check Backup with junk", () => click(h, "pastego", h.w.document), { wait: 200 }); census(h, "paste junk");
    show("msg", h.w.document.getElementById("msg").textContent);
    click(h, "back", h.w.document); await tick(100);
  });

  console.log("\n=== 7. Evening and next morning (fake clock) ===");
  await T("clock", async () => {
    const d = new h.RealDate(); const at = (dd, hh) => new h.RealDate(d.getFullYear(), d.getMonth(), d.getDate() + dd, hh, 0).getTime();
    h.setNow(at(0, 21)); h.card()._render && h.card()._render(); await tick(80); census(h, "9 PM"); show("9 PM", h.pageText().slice(0, 600));
    h.setNow(at(1, 8)); h.card()._render && h.card()._render(); await tick(80); census(h, "next morning"); show("next morning", h.pageText().slice(0, 600));
    for (const b of [...h.R().querySelectorAll("[data-open]")]) { b.click(); await tick(60); census(h, "next morning: tank popup"); await closeAll(h); }
    h.setNow(at(8, 9)); h.card()._render && h.card()._render(); await tick(80); census(h, "8 days later"); show("8 days later", h.pageText().slice(0, 600));
  });
  h.toasts.forEach((t) => require("./census2.js").addToast(t, "extra-screens"));
  process.exit(0);
})().catch((e) => { console.error("WALK FAILED", e); process.exit(1); });
