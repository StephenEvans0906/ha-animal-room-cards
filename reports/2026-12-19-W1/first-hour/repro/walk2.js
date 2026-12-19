// W1 area 5 (Words and looks): every screen a first-hour user reaches, from the state walk1.js left (out/walk1-state.json).
// Collects every label / title / button / option / placeholder / toast, then checks Title Case, old names, jargon,
// and estimates 360 px overflow for no-wrap buttons. Run walk1.js first.
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { act, set, setEl, click, clickSel, clickText, openTank, pickEv, census, tick } = L;
const show = (label, s) => console.log(`    [${label}] ${s}`);
const statePath = path.join(__dirname, "../out/walk1-state.json");

// ---- 360 px estimate (jsdom has no layout) ----
// The overlay has 8 px padding each side and the modal 16 px: 312 px of content at 360 px. `.quick.three` = 3 columns,
// 8 px gaps → 98.7 px per button, minus 4 px padding each side ≈ 90 px of text; `.qb` is nowrap + ellipsis.
// Width guess at 16 px semibold system-ui: 8.6 px per average Latin char, 4.5 for space/i/l/punct, 20 px per emoji.
const textW = (s, px = 16) => { let w = 0; for (const ch of s) { if (/\p{Extended_Pictographic}/u.test(ch)) w += 20; else if (/\uFE0F/.test(ch)) w += 0; else if (/[ iljt.,:'!|()\[\]]/.test(ch)) w += 4.6 * px / 16; else if (/[A-Z]|[mwMW]/.test(ch)) w += 10.2 * px / 16; else w += 8.4 * px / 16; } return Math.round(w); };
const narrow = [];
function checkQuick(h, where) {
  h.R().querySelectorAll(".quick.three .qb").forEach((b) => { const s = b.textContent.trim(), w = textW(s); if (w > 90) narrow.push({ where, text: s, est: w, room: 90 }); });
  // header buttons: .hbtns wraps at < 560 px; each button flex 1 1 auto at .86em: rarely a problem
}

(async () => {
  if (!fs.existsSync(statePath)) { console.error("run walk1.js first"); process.exit(1); }
  const { files } = JSON.parse(fs.readFileSync(statePath, "utf8"));
  const h = await L.boot(files);
  census(h, "main");
  show("main", h.pageText().slice(0, 900));
  const tanks = ["Planted 20", "Shrimp 10", "QT 10"];
  for (const name of tanks) {
    await act(h, `Open ${name}`, () => openTank(h, name), { expectToast: false });
    census(h, `${name} popup`); checkQuick(h, `${name} popup`);
    for (const ev of ["wc", "test", "feed", "loss", "birth", "berried", "molt", "filter", "dose", "treat", "sale", "expense", "count", "added", "note", "trim"]) { pickEv(h, ev); await tick(20); census(h, `${name} log form: ${ev}`); }
    await act(h, `${name}: ✏️ Edit`, () => click(h, "editbtn"), { expectToast: false });
    census(h, `edit ${name}`);
    // open each plant row editor for the words
    const pr = h.R().querySelector("[data-plopen]"); if (pr) { pr.click(); await tick(); census(h, `edit ${name}: plant row open`); }
    await act(h, `${name}: Save with no change`, () => click(h, "edsave"), { wait: 300 });
    if (!h.$("ov")) { openTank(h, name); await tick(); }
    if (h.$("movebtn")) { await act(h, `${name}: ↪️ Move`, () => click(h, "movebtn"), { expectToast: false }); census(h, `move from ${name}`); if (h.$("mvcancel")) { click(h, "mvcancel"); await tick(); } }
    if (!h.$("ov")) { openTank(h, name); await tick(); }
    // Edit Entry on the newest entry
    const ed = h.R().querySelector("[data-editlog]");
    if (ed) { await act(h, `${name}: ✏️ on newest entry`, () => ed.click(), { expectToast: false }); census(h, `edit entry (${name})`); show(`edit entry ${name}`, h.modalText().slice(0, 600)); }
    if (h.$("close")) { click(h, "close"); await tick(); }
  }
  // the blank Trim from walk1: how it reads in the list, and in Edit Entry
  await act(h, "Open Planted 20, find the blank Trim", () => openTank(h, "Planted 20"), { expectToast: false });
  show("recent list", [...h.R().querySelectorAll(".logline")].map((x) => x.textContent.replace(/\s+/g, " ").trim()).join(" || "));
  if (h.$("close")) { click(h, "close"); await tick(); }

  // header buttons
  for (const [id, label] of [["buyopen", "🧾 Purchase"], ["saleopen", "💵 Sale"], ["moneyopen", "💰 Money"], ["searchbtn", "🔍"], ["supadd", "➕ Supply"], ["exportopen", "⬇️ Export"], ["addtankbtn", "➕ Tank"]]) {
    await act(h, `Open ${label}`, () => click(h, id), { expectToast: false });
    census(h, label); show(label, h.modalText().slice(0, 700));
    if (id === "searchbtn") { set(h, "sq", "rasbora"); await tick(); census(h, "search results"); show("search results", h.modalText().slice(0, 500)); }
    if (h.$("close")) { click(h, "close"); await tick(); } else if (h.$("ov")) { const c = h.R().querySelector("#ov [aria-label='Close'], #edcancel"); if (c) { c.click(); await tick(); } }
  }
  // a purchase of livestock into a tank, and a supply
  await act(h, "🧾 Purchase: Ember Tetra × 6, $18 into Planted 20", async () => {
    click(h, "buyopen"); await tick();
    set(h, "bfor", [...h.$("bfor").options].find((o) => /Planted/.test(o.textContent)).value, "change"); await tick();
    set(h, "bcat", "Fish", "change"); await tick();
    if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); }
    set(h, "bwhat", "Ember Tetra"); set(h, "bqty", "6"); set(h, "bprice", "18"); click(h, "bsave");
  }, { wait: 400 });
  show("Planted livestock", L.J(h.tank("Planted 20").livestock.map((x) => [x.name, x.count])));
  show("its log", L.J(h.logs().filter((l) => /Ember/.test(l.what || "")).map((l) => [l.type, l.count, l.price, l.cat])));
  await act(h, "➕ Supply: Seachem Prime, 1 bottle", async () => { click(h, "supadd"); await tick(); census(h, "supply form"); set(h, "sp_name", "Seachem Prime"); if (h.$("sp_qty")) set(h, "sp_qty", "1"); click(h, "spsave"); }, { wait: 400 });
  census(h, "main with supply");

  // Backup & Phone Data
  await act(h, "⚙️ Backup & Phone Data", () => click(h, "dataopen", h.w.document), { expectToast: false, wait: 300 });
  census(h, "data page");
  show("data page", h.w.document.getElementById("dataview").textContent.replace(/\s+/g, " ").trim().slice(0, 2500));
  await act(h, "Temperature: °F → °C", () => click(h, "tempunit", h.w.document));
  await act(h, "🐟 Open Siphon", () => click(h, "back", h.w.document), { expectToast: false });
  await act(h, "Open Planted 20 in °C, log form Test", async () => { openTank(h, "Planted 20"); await tick(); clickSel(h, "[data-test]"); }, { expectToast: false });
  census(h, "planted in °C");
  show("test boxes °C", [...h.R().querySelectorAll("[id^=f_p_]")].map((e) => `${e.id}(${e.placeholder})`).join(" "));
  show("water rows °C", (h.modalText().match(/Water Tests[^]{0,200}/) || [""])[0]);

  // ---- report ----
  console.log("\n=== Actions that gave no toast (saves only) ===");
  L.silent.forEach((x) => console.log("  - " + x));
  console.log("\n=== Not Title Case (labels, titles, buttons, options) ===");
  const strip = (t) => t.replace(/\([^)]*\b(ppm|dGH|dKH|SG|mL|gal|in|cm|°F|°C)\b[^)]*\)/g, "");
  for (const v of L.seen.values()) { if (!["button", "title", "label", "option"].includes(v.kind)) continue; const bad = L.notTitleCase(strip(v.text)); if (bad) console.log(`  [${v.kind}] "${v.text.slice(0, 120)}"  (${v.where}) → ${bad.join(", ")}`); }
  console.log("\n=== Short status texts not Title Case (texts under 6 words) ===");
  for (const v of L.seen.values()) { if (v.kind !== "text") continue; if (v.text.split(/\s+/).length > 5 || /[.!?]$/.test(v.text)) continue; const bad = L.notTitleCase(strip(v.text)); if (bad) console.log(`  "${v.text}" (${v.where}) → ${bad.join(", ")}`); }
  console.log("\n=== Placeholders / aria labels not Title Case ===");
  for (const v of L.seen.values()) { if (!["placeholder", "aria"].includes(v.kind)) continue; const bad = L.notTitleCase(strip(v.text)); if (bad) console.log(`  [${v.kind}] "${v.text}" (${v.where}) → ${bad.join(", ")}`); }
  console.log("\n=== All toasts this run ===");
  [...new Set(L.steps.flatMap((s) => s.said))].forEach((t) => console.log(`  "${t}"`));
  console.log("\n=== Jargon / old names on screen ===");
  L.jargonHits().forEach((v) => console.log(`  [${v.kind}] "${v.text.slice(0, 200)}" (${v.where}) hit=${v.hit}`));
  console.log("\n=== 360 px: no-wrap quick buttons likely cut with … ===");
  narrow.forEach((x) => console.log(`  ${x.where}: "${x.text}" ≈${x.est}px of ${x.room}px`));
  if (process.env.DUMP) { console.log("\n=== ALL TEXT ==="); for (const v of L.seen.values()) console.log(`  {${v.kind}} ${v.text.slice(0, 220)}  @${v.where}`); }
  process.exit(0);
})().catch((e) => { console.error("WALK FAILED", e); process.exit(1); });
