// Z8: do the 7 store screenshots (store/screenshots/*.png, Dec 16) still match what the app shows? The screenshots were
// read by eye and their visible words are listed below (SHOTS). This script rebuilds the same demo room in the real app
// (jsdom, fake clock = Dec 16 2026 as in the screenshots), opens the same screens, and checks each word list against the
// screen's text: "same" (found exactly), "case" (found, different capitals), "gone" (not found).
// Run: REPO=<checkout> node store-check.js   Output: out/store-check.txt
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { tick, set, setEl, click, clickSel } = L;
const SHOTS = {
  "1-tanks (main page)": ["Net This Year", "Sold: Shrimp", "Spent: Equipment", "Animal", "Tap For Details ›", "Fish", "Planted 40 Breeder", "WC In 5d", "Last WC 2d ago · 25%", "Since Feb 19, 2026", "Harlequin Rasbora", "Corydoras +2", "WC Only As Needed"],
  "2-quick-actions (tank popup top)": ["WC In 5d · next Mon, Dec 21", "💧 20% WC", "🍽️ Fed", "📊 Test", "🧽 Filter", "✂️ Trim", "🧪 Dosed", "Status", "Last Water Change", "Mon, Dec 14 · 25%", "Last Filter Clean", "Fri, Dec 4", "Last Tested", "Mon, Dec 14 (2d ago)", "Last Fed", "Wed, Dec 16", "Next Feed in 1d · Thu, Dec 17", "Started", "Feb 19, 2026 (10 mo)", "Livestock", "Zebra Nerite"],
  "3-livestock-tests (tank popup middle)": ["Amano Shrimp", "Sales, losses, additions and counts logged with a matching name update these. ✏️ Edit to fix one.", "Water Tests", "Last Tested 2d ago", "Temp", "77°F", "Not Tested Yet: GH, KH", "📈 Graph", "✏️ Edit to pick a water preset and set targets.", "Equipment", "Canister Filter", "Cleaned 12d ago", "canister · every 30d", "Due In 18d", "✓ Cleaned", "Heater", "Never Logged", "heater · no schedule"],
  "5-money (Money popup)": ["Money", "Show", "This Year (2026)", "In (2026)", "$640 from 7 sales", "Spent (2026)", "Net (2026)", "Every Sale", "December 2026 · $144", "Blue Dream Shrimp × 12", "Dec 8 · Blue Dream Rack A"],
  "6-dimensions (Add a Tank)": ["Add a Tank", "Save", "Name", "Group", "Planned (Not Set Up Yet)", "Water Change Every (Days)", "Blank or 0: no reminders; the tank still shows days since the last water change.", "Size (Optional)", "Volume", "Dimensions (L × W × H)", "≈ 10.4 gal From Dimensions", "Use"],
  "7-log-sale (Log Something: Sale)": ["sponge · every 14d", "Due In 9d", "Log Something", "Sale", "What", "How Many", "Total Price $", "Buyer", "Category", "Note (Optional)", "Date"],
  "(screen order) Add a Tank fields between Planned and Size": ["Water Change Every (Days)"],
};
const norm = (s) => s.replace(/\s+/g, " ").trim();
(async () => {
  const lines = []; const P = (s) => { lines.push(s); console.log(s); };
  const DEC16 = new Date(2026, 11, 16, 12, 0).getTime();
  const h = await L.boot({}, { now: DEC16 - 30 * 864e5 });
  const at = (d) => h.setNow(DEC16 + d * 864e5);
  const lastRow = (kind) => { const r = h.R().querySelectorAll(`#rows_${kind} .erow`); return r[r.length - 1]; };
  const fill = (row, m) => { for (const [c, v] of Object.entries(m)) { const el = row.querySelector(`.${c}`); if (el) setEl(h, el, v); } };
  const addTank = async (o) => {
    click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick(60);
    if (o.wc && h.$("wcq7") && o.wc === 7) click(h, "wcq7"); else if (h.$("wcq0")) click(h, "wcq0");
    set(h, "ed_name", o.name); if (o.group) set(h, "ed_group", o.group, "change"); if (o.wc) set(h, "ed_wcDays", String(o.wc));
    if (o.started && h.$("ed_started")) set(h, "ed_started", o.started, "change");
    for (const [n, c] of o.ls || []) { clickSel(h, '[data-addrow="ls"]'); fill(lastRow("ls"), { "r-name": n, "r-count": String(c) }); }
    for (const [n, k, d] of o.gear || []) { clickSel(h, '[data-addrow="gear"]'); const r = lastRow("gear"); fill(r, { "r-name": n }); const kk = r.querySelector(".r-kind"); if (kk) setEl(h, kk, k); if (d != null) { const ev = r.querySelector(".r-every, .r-days"); if (ev) setEl(h, ev, String(d)); } }
    click(h, "edsave"); await tick(300); for (let i = 0; i < 3 && h.$("ov"); i++) { (h.$("close") || h.$("edcancel")).click(); await tick(40); }
  };
  const tank = async (name, fn) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); b.click(); await tick(60); await fn(); for (let i = 0; i < 3 && h.$("ov"); i++) { (h.$("lecancel") || h.$("close")).click(); await tick(40); } };
  // the room in the screenshots
  await addTank({ name: "Planted 40 Breeder", wc: 7, started: "2026-02-19", ls: [["Harlequin Rasbora", 14], ["Corydoras", 6], ["Zebra Nerite", 4], ["Amano Shrimp", 5]], gear: [["Canister Filter", "canister", 30], ["Heater", "heater", 0], ["LED Light", "light", 0]] });
  await addTank({ name: "Community 29", wc: 7, started: "2025-11-11", ls: [["Neon Tetra", 12], ["Otocinclus", 4], ["Nerite Snail", 2]] });
  await addTank({ name: "Betta Cube", started: "2026-07-19", ls: [["Nerite Snail", 2], ["Betta", 1]] });
  await addTank({ name: "Blue Dream Rack A", group: "Shrimp", wc: 7, started: "2026-05-30", ls: [["Blue Dream Shrimp", 85]], gear: [["Sponge Filter", "sponge", 14]] });
  at(-12); await tank("Planted 40", async () => { const g = h.R().querySelector("[data-gear]"); if (g) { g.click(); await tick(60); } });
  at(-2); await tank("Planted 40", async () => { const b = h.R().querySelector('[data-wc="20"]'); b.click(); await tick(120); clickSel(h, "[data-test]"); await tick(40); for (const [k, v] of [["f_p_temp", "77"], ["f_p_ph", "7.1"], ["f_p_nh3", "0"], ["f_p_no2", "0"], ["f_p_no3", "15"]]) if (h.$(k)) set(h, k, v); click(h, "logbtn"); await tick(150); });
  at(-8); for (const [n, p] of [["Blue Dream Rack A", 84]]) await tank(n, async () => { set(h, "ev", "sale", "change"); await tick(40); if (h.$("f_what_sel")) { const o = [...h.$("f_what_sel").options].find((x) => /Blue Dream/.test(x.textContent)); if (o) set(h, "f_what_sel", o.value, "change"); } const q = h.R().querySelector("#f_count"); if (q) setEl(h, q, "12"); const pr = h.R().querySelector("#f_price"); if (pr) setEl(h, pr, String(p)); click(h, "logbtn"); await tick(150); });
  at(0); await tank("Planted 40", async () => { clickSel(h, "[data-feed]"); await tick(120); });
  h.card()._render && h.card()._render(); await tick(60);
  const screens = {};
  screens["1-tanks (main page)"] = h.pageText();
  await tank("Planted 40", async () => { screens["2-quick-actions (tank popup top)"] = h.modalText(); screens["3-livestock-tests (tank popup middle)"] = h.modalText(); set(h, "ev", "sale", "change"); await tick(40); screens["7-log-sale (Log Something: Sale)"] = h.modalText() + " " + [...h.R().querySelectorAll("label")].map((l) => l.textContent).join(" | "); });
  click(h, "moneyopen"); await tick(80); const y = h.$("moneyyear"); if (y) { const o = [...y.options].find((x) => /This Year/.test(x.textContent)); if (o) { set(h, "moneyyear", o.value, "change"); await tick(60); } } screens["5-money (Money popup)"] = h.modalText(); click(h, "close"); await tick(40);
  click(h, "addtankbtn"); await tick(60); set(h, "ed_name", "Shrimp Rack C"); const dims = h.R().querySelectorAll(".dims input"); [20, 10, 12].forEach((v, i) => dims[i] && setEl(h, dims[i], String(v))); await tick(60); screens["6-dimensions (Add a Tank)"] = h.modalText();
  const order = [...h.R().querySelectorAll(".modal label, .modal .elabel, .modal .esec > .elabel")].map((e) => norm(e.childNodes[0] ? e.childNodes[0].textContent : e.textContent)).filter(Boolean);
  const iP = order.findIndex((x) => /^Planned/.test(x)), iS = order.findIndex((x) => /^Size/.test(x));
  screens["(screen order) Add a Tank fields between Planned and Size"] = order.slice(iP + 1, iS).join(" | ");
  for (const [shot, words] of Object.entries(SHOTS)) {
    const text = norm(screens[shot] || "");
    P(`\n=== ${shot} ===`);
    if (/screen order/.test(shot)) { P(`  screenshot: Water Change Every (Days)\n  app now:    ${text}`); continue; }
    for (const wd of words) { const same = text.includes(wd); const ci = !same && text.toLowerCase().includes(wd.toLowerCase()); P(`  ${same ? "same" : ci ? "CASE" : "GONE"}  "${wd}"`); }
  }
  P("\n=== app text per screen (for reading) ===");
  for (const [k, v] of Object.entries(screens)) P(`--- ${k}\n${norm(v).slice(0, 1500)}`);
  fs.writeFileSync(path.join(__dirname, "..", "out", "store-check.txt"), lines.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
