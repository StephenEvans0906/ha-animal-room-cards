// W1 area 1 (First hour) + area 5 (Words and looks): a brand-new fishkeeper, phone only, empty phone.
// Run: REPO=<checkout> node walk1.js   (prints every step, every toast, and screen text at key points)
const L = require("./lib.js");
const { act, set, setEl, click, clickSel, clickText, openTank, pickEv, census, tick } = L;
const show = (label, s) => console.log(`    [${label}] ${s}`);
const lastRow = (h, kind) => { const rows = h.R().querySelectorAll(`#rows_${kind} .erow`); return rows[rows.length - 1]; };
const fillRow = (h, row, map) => { for (const [cls, v] of Object.entries(map)) { const el = row.querySelector(`.${cls}`); if (!el) throw new Error(`.${cls} not in row`); setEl(h, el, v); } };
async function addPlant(h, name, cells, tags, note) {
  click(h, "pl_add"); await tick(30);
  setEl(h, h.$("pl_name"), name);
  for (const c of cells) clickSel(h, `[data-plcell="${c}"]`);
  for (const t of tags) clickSel(h, `[data-pltag="${t}"]`);
  if (note) setEl(h, h.$("pl_note"), note);
  click(h, "pl_done"); await tick(30);
}

(async () => {
  const h = await L.boot({});
  census(h, "welcome");
  console.log("\n=== 1. Empty phone ===");
  show("main", h.pageText());

  // ---------- Tank 1: planted ----------
  console.log("\n=== 2. Tank 1: planted community ===");
  await act(h, "Tap ➕ Add Your First Tank", () => click(h, "firsttank"), { expectToast: false });
  census(h, "add tank form");
  await act(h, "Tap 🔔 Remind Me Every 7 Days", () => click(h, "wcq7"));
  show("wcDays box now", h.$("ed_wcDays").value);
  await act(h, "Type name, test every 7", async () => { set(h, "ed_name", "Planted 20"); set(h, "ed_testDays", "7"); set(h, "ed_volume", "20"); }, { expectToast: false });
  await act(h, "Pick Water Preset: Planted (CO2)", () => set(h, "ed_waterPreset", "planted", "change"));
  show("water rows", [...h.R().querySelectorAll("#rows_wp .erow")].map((r) => `${r.querySelector(".r-k").selectedOptions[0].textContent} ${r.querySelector(".r-lo").value}-${r.querySelector(".r-hi").value}`).join(" | "));
  await act(h, "+ Add Livestock: Neon Tetra 10, paid $25", async () => { clickSel(h, '[data-addrow="ls"]'); fillRow(h, lastRow(h, "ls"), { "r-name": "Neon Tetra", "r-count": "10", "r-paid": "25" }); }, { expectToast: false });
  await act(h, "+ Add Livestock: Otocinclus 3", async () => { clickSel(h, '[data-addrow="ls"]'); fillRow(h, lastRow(h, "ls"), { "r-name": "Otocinclus", "r-count": "3" }); }, { expectToast: false });
  await act(h, "+ Add Livestock: Nerite Snail (count unknown)", async () => { clickSel(h, '[data-addrow="ls"]'); fillRow(h, lastRow(h, "ls"), { "r-name": "Nerite Snail" }); }, { expectToast: false });
  await act(h, "+ Add Equipment: Sponge filter (kind Sponge)", async () => { clickSel(h, '[data-addrow="gear"]'); const row = lastRow(h, "gear"); fillRow(h, row, { "r-name": "Sponge Filter" }); setEl(h, row.querySelector(".r-kind"), "sponge"); }, { expectToast: false });
  await act(h, "+ Add Dose: Easy Green 2 mL every 7 days", async () => { clickSel(h, '[data-addrow="dose"]'); const row = lastRow(h, "dose"); fillRow(h, row, { "r-name": "Easy Green", "r-amt": "2", "r-every": "7" }); setEl(h, row.querySelector(".r-unit"), "mL"); }, { expectToast: false });
  await act(h, "Plants: + Add Plant Rotala (Back Left, Back Center)", () => addPlant(h, "Rotala Rotundifolia", ["bl", "bc"], []), { expectToast: false });
  census(h, "plant editor");
  await act(h, "Plants: Java Fern on wood (Middle Right)", () => addPlant(h, "Java Fern", ["mr"], ["wood"]), { expectToast: false });
  await act(h, "Plants: Monte Carlo (all of the front)", () => addPlant(h, "Monte Carlo", ["fl", "fc", "fr"], [], "carpet, from the club auction"), { expectToast: false });
  await act(h, "Plants: Salvinia floating", () => addPlant(h, "Salvinia", [], ["floating"]), { expectToast: false });
  show("plants section", h.$("pl_body").textContent.replace(/\s+/g, " ").trim());
  show("📷 in plant rows of a NEW tank?", String(!!h.R().querySelector("#rows_pl .phbtn")));
  census(h, "add tank form filled");
  await act(h, "Save", () => click(h, "edsave"), { wait: 400 });
  show("popup after save", h.R().getElementById("ov") ? h.modalText().slice(0, 200) : "(closed)");
  show("main", h.pageText().slice(0, 500));
  const t1 = h.tank("Planted 20");
  show("saved", `wcDays=${t1.wcDays} testDays=${t1.testDays} preset=${t1.waterPreset} livestock=${L.J(t1.livestock.map((x) => [x.name, x.count]))} doses=${L.J(t1.doses)} plants=${L.J((t1.plants2 || []).map((p) => [p.name, p.cells, p.tags]))}`);
  show("log entries", L.J(h.logs().map((l) => [l.type, l.what, l.count, l.price, l.date])));
  census(h, "main, one tank");

  // ---------- Tank 2: shrimp ----------
  console.log("\n=== 3. Tank 2: shrimp ===");
  await act(h, "Tap ➕ Tank", () => click(h, "addtankbtn"), { expectToast: false });
  show("WC quick pick on 2nd tank?", String(!!h.$("wcq7")));
  await act(h, "Name Shrimp 10, Group Shrimp, preset Neocaridina, WC 7", async () => { set(h, "ed_name", "Shrimp 10"); set(h, "ed_group", "Shrimp", "change"); set(h, "ed_waterPreset", "neo", "change"); set(h, "ed_wcDays", "7"); });
  await act(h, "+ Add Livestock: Blue Dream Shrimp 25, paid $40", async () => { clickSel(h, '[data-addrow="ls"]'); fillRow(h, lastRow(h, "ls"), { "r-name": "Blue Dream Shrimp", "r-count": "25", "r-paid": "40" }); }, { expectToast: false });
  await act(h, "Plants: Java Moss on rock", () => addPlant(h, "Java Moss", [], ["rock"]), { expectToast: false });
  await act(h, "Save", () => click(h, "edsave"), { wait: 400 });
  census(h, "main, two tanks");

  // ---------- Tank 3: quarantine ----------
  console.log("\n=== 4. Tank 3: quarantine ===");
  await act(h, "Tap ➕ Tank", () => click(h, "addtankbtn"), { expectToast: false });
  await act(h, "Name QT 10, tick Quarantine Tank, leave days blank", async () => { set(h, "ed_name", "QT 10"); const q = h.$("ed_quarantine"); q.checked = true; q.dispatchEvent(new h.w.Event("change", { bubbles: true })); }, { expectToast: false });
  await act(h, "Type Quarantine Days 0 first (refused?)", async () => { set(h, "ed_qDays", "0"); click(h, "edsave"); }, { wait: 300 });
  await act(h, "Quarantine Days 21 and Save", async () => { set(h, "ed_qDays", "21"); click(h, "edsave"); }, { wait: 400 });
  show("saved", L.J((({ quarantine, qDays, wcDays }) => ({ quarantine, qDays, wcDays }))(h.tank("QT 10"))));
  census(h, "main, three tanks");
  show("main", h.pageText().slice(0, 700));
  show("tiles", [...h.R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).join(" || "));

  // ---------- livestock into the QT ----------
  console.log("\n=== 5. Livestock into QT 10 (Log → Added) ===");
  await act(h, "Open QT 10", () => openTank(h, "QT 10"), { expectToast: false });
  census(h, "QT popup, empty");
  show("QT popup", h.modalText().slice(0, 1500));
  await act(h, "Log form: pick Added", () => pickEv(h, "added"), { expectToast: false });
  census(h, "log form: added");
  show("added form", [...h.R().querySelectorAll(".modal label, .modal select, #f_what_sel")].map((e) => e.id || e.textContent.replace(/\s+/g, " ").trim().slice(0, 40)).join(" | "));
  await act(h, "Added: Harlequin Rasbora × 8, $24", async () => { if (h.$("f_what_sel")) { set(h, "f_what_sel", "__other__", "change"); await tick(); } set(h, "f_what", "Harlequin Rasbora"); set(h, "f_count", "8"); set(h, "f_price", "24"); click(h, "logbtn"); }, { wait: 400 });
  show("QT livestock", [...h.R().querySelectorAll(".modal .kv")].map((k) => k.textContent.replace(/\s+/g, " ").trim()).filter((x) => /Rasbora/.test(x)).join(" | "));
  await act(h, "Added again: Amano Shrimp × 4 (no price)", async () => { pickEv(h, "added"); await tick(); if (h.$("f_what_sel")) { set(h, "f_what_sel", "__other__", "change"); await tick(); } set(h, "f_what", "Amano Shrimp"); set(h, "f_count", "4"); click(h, "logbtn"); }, { wait: 400 });
  show("QT popup now", h.modalText().slice(0, 900));
  census(h, "QT popup with livestock");

  // ---------- photos ----------
  console.log("\n=== 6. Photos ===");
  await act(h, "QT 10: 📷 Add Photo (tank)", () => L.takePhoto(h, h.R().querySelector('.phbtn[data-photo^="tank:"]'), "qt"));
  show("banner photo shown?", String(!!h.R().querySelector(".phbanner img")));
  await act(h, "QT 10: 📷 on Harlequin Rasbora row", () => L.takePhoto(h, h.R().querySelector('.phbtn[aria-label="Add Photo: Harlequin Rasbora"]'), "ras"));
  show("row thumb shown?", String([...h.R().querySelectorAll("[data-thumb] img")].length));
  await act(h, "Tap the tank photo to view it", async () => { const th = h.R().querySelector(".phbanner"); th.click(); await tick(100); }, { expectToast: false });
  show("viewer", (h.R().querySelector(".phv") || { textContent: "(no viewer)" }).textContent.replace(/\s+/g, " ").trim().slice(0, 300));
  census(h, "photo viewer");
  await act(h, "Viewer: 🗑️ Delete once (arms)", () => clickSel(h, '.phv [data-pv="del"]'), { expectToast: false });
  show("viewer", (h.R().querySelector(".phv") || { textContent: "(no viewer)" }).textContent.replace(/\s+/g, " ").trim());
  await act(h, "Close the viewer (✕)", () => clickSel(h, '.phv [data-pv="close"]'), { expectToast: false });
  show("viewer gone, popup still there?", `${!h.R().querySelector(".phv")} ${!!h.$("ov")}`);
  await act(h, "Close QT 10", () => click(h, "close"), { expectToast: false });
  await act(h, "Open Planted 20", () => openTank(h, "Planted 20"), { expectToast: false });
  census(h, "planted popup");
  show("planted popup", h.modalText().slice(0, 2500));
  // plant photo: from the Tank Map history (Edit Tank row editor also has one)
  await act(h, "Tank Map: tap Java Fern", async () => { const b = [...h.R().querySelectorAll("[data-plhist]")].find((x) => /Java Fern/.test(x.textContent)); b.click(); await tick(); }, { expectToast: false });
  show("plant history", (h.R().querySelector(".plhist") || {}).textContent?.replace(/\s+/g, " ").trim());
  await act(h, "Plant history: 📷", () => L.takePhoto(h, h.R().querySelector('.plhist .phbtn'), "fern"));
  show("plant thumb shown?", String(!!h.R().querySelector(".plhist [data-thumb] img")));
  census(h, "plant history");

  // ---------- water test out of range ----------
  console.log("\n=== 7. Water test, out of range ===");
  await act(h, "Tap 📊 Test", () => clickSel(h, "[data-test]"), { expectToast: false });
  census(h, "test form");
  show("test boxes", [...h.R().querySelectorAll("[id^=f_p_]")].map((e) => `${e.id}(${e.placeholder})`).join(" "));
  await act(h, "Type 78, 6.8, 0.25, 0, 40, 6, 3 and Log", async () => { const v = { temp: "78", ph: "6.8", nh3: "0.25", no2: "0", no3: "40", gh: "6", kh: "3" }; for (const [k, x] of Object.entries(v)) if (h.$(`f_p_${k}`)) set(h, `f_p_${k}`, x); click(h, "logbtn"); }, { wait: 400 });
  show("alerts/water section", h.modalText().match(/(Ammonia|Nitrate)[^]{0,60}/g)?.join(" | "));
  show("popup head", h.modalText().slice(0, 400));
  census(h, "planted popup after test");
  await act(h, "Close", () => click(h, "close"), { expectToast: false });
  show("main summary", h.pageText().slice(0, 400));
  show("planted tile", [...h.R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).find((x) => /Planted/.test(x)));
  await act(h, "Open Planted 20", () => openTank(h, "Planted 20"), { expectToast: false });

  // ---------- regular dose ----------
  console.log("\n=== 8. Regular dose ===");
  const doseBtn = h.R().querySelector("[data-dose]");
  show("dose button", doseBtn && doseBtn.textContent);
  await act(h, "Tap 🧪 Easy Green", () => doseBtn.click(), { wait: 400 });
  show("doses section", (h.modalText().match(/Regular Doses[^]{0,120}/) || [""])[0]);
  await act(h, "Tap 🧪 Easy Green again right away (double tap)", () => h.R().querySelector("[data-dose]").click(), { wait: 400, expectToast: false });
  show("dose entries today", String(h.logs().filter((l) => l.type === "dose").length));

  // ---------- trim ----------
  console.log("\n=== 9. Trim ===");
  await act(h, "Tap ✂️ Trim", () => clickSel(h, "[data-trimform]"), { expectToast: false });
  census(h, "trim form");
  show("trim form", (h.R().querySelector(".trimwhat") || {}).textContent?.replace(/\s+/g, " ").trim());
  await act(h, "Trim: Log with nothing picked", () => click(h, "logbtn"), { wait: 300 });
  await act(h, "Trim: pick Rotala + Java Fern, note '20 stems', Log", async () => { for (const n of ["Rotala", "Java Fern"]) { const b = [...h.R().querySelectorAll("[data-trimpl]")].find((x) => x.textContent.includes(n)); b.click(); } set(h, "fnote", "20 stems"); click(h, "logbtn"); }, { wait: 400 });
  const tr = h.logs().filter((l) => l.type === "trim");
  show("trim entries", L.J(tr.map((l) => [l.what, l.plantIds, l.note])));
  await act(h, "Tank Map: Rotala history", async () => { const b = [...h.R().querySelectorAll("[data-plhist]")].find((x) => /Rotala/.test(x.textContent)); b.click(); await tick(); }, { expectToast: false });
  show("Rotala history", (h.R().querySelector(".plhist") || {}).textContent?.replace(/\s+/g, " ").trim());

  // ---------- treatment course in QT ----------
  console.log("\n=== 10. Treatment course (QT 10) ===");
  await act(h, "Close, open QT 10", async () => { click(h, "close"); await tick(); openTank(h, "QT 10"); }, { expectToast: false });
  await act(h, "Tap 💊 Treat", () => clickSel(h, "[data-treat]"), { expectToast: false });
  census(h, "treat form");
  show("treat form", [...h.R().querySelectorAll(".modal .lf")].map((e) => e.textContent.replace(/\s+/g, " ").trim().slice(0, 40)).join(" | "));
  await act(h, "Treat: Log with no days", async () => { set(h, "f_what", "Paraguard"); click(h, "logbtn"); }, { wait: 300 });
  await act(h, "Treat: Paraguard 7 days 5 mL, Log", async () => { set(h, "f_what", "Paraguard"); set(h, "f_days", "7"); set(h, "f_amount", "5"); if (h.$("f_unit")) set(h, "f_unit", "mL", "change"); click(h, "logbtn"); }, { wait: 400 });
  show("treatment box", (h.R().querySelector(".treat") || { textContent: "(no treatment box)" }).textContent.replace(/\s+/g, " ").trim());
  census(h, "QT with treatment");
  await act(h, "Tap 💊 Dosed Today", () => clickSel(h, "[data-tdose]"), { wait: 400 });
  show("treatment box", (h.R().querySelector(".treat") || { textContent: "(no treatment box)" }).textContent.replace(/\s+/g, " ").trim());
  show("main summary (after close)", "");
  await act(h, "Close", () => click(h, "close"), { expectToast: false });
  show("main summary", h.pageText().slice(0, 300));

  // ---------- move out of QT ----------
  console.log("\n=== 11. Move from QT 10 ===");
  await act(h, "Open QT 10 → ↪️ Move", async () => { openTank(h, "QT 10"); await tick(); click(h, "movebtn"); }, { expectToast: false });
  census(h, "move form");
  show("move form", h.modalText());
  await act(h, "Move: pick Planted 20, Harlequin Rasbora, 8, Save", async () => {
    const dest = [...h.$("mv_dest").options].find((x) => /Planted/.test(x.textContent)); set(h, "mv_dest", dest.value, "change"); await tick();
    const what = [...h.$("mv_what").options].find((x) => /Rasbora/.test(x.textContent)); if (what) set(h, "mv_what", what.value, "change"); await tick();
    if (h.$("mv_count")) set(h, "mv_count", "8"); click(h, "mvsave");
  }, { wait: 400 });
  show("after first Save", h.R().getElementById("ov") ? h.modalText().slice(0, 900) : "(closed)");
  census(h, "move quarantine warning");
  if (h.$("mvsave")) await act(h, "Tap the Save button again (it now says: " + h.$("mvsave").textContent + ")", async () => { await tick(500); click(h, "mvsave"); }, { wait: 400 });
  show("counts", L.J(h.tanks().map((t) => [t.name, t.livestock.map((x) => `${x.name}:${x.count}`)])));
  show("after move", h.R().getElementById("ov") ? h.modalText().slice(0, 700) : "(closed) " + h.pageText().slice(0, 300));

  await act(h, "Close QT, look at the QT tile", async () => { if (h.$("close")) click(h, "close"); }, { expectToast: false });
  show("QT tile", [...h.R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).find((x) => /QT 10/.test(x)));
  await act(h, "Open Planted 20: Rasbora row has a photo?", () => openTank(h, "Planted 20"), { expectToast: false });
  show("Planted rows", [...h.R().querySelectorAll(".modal .kv")].filter((k) => k.querySelector(".phbtn[aria-label^='Add Photo']")).map((k) => `${k.textContent.replace(/\s+/g, " ").trim()} img=${!!k.querySelector("[data-thumb] img")}`).join(" | "));

  // ---------- later: more fish the way a new user would try it ----------
  console.log("\n=== 12. Adding fish later: via Edit Tank, and via 🧾 Purchase ===");
  await act(h, "Close, open Shrimp 10 → ✏️ Edit", async () => { click(h, "close"); await tick(); openTank(h, "Shrimp 10"); await tick(); click(h, "editbtn"); }, { expectToast: false });
  census(h, "edit tank (existing)");
  show("paid box on an existing tank?", String([...h.R().querySelectorAll(".r-paid")].length) + " (hidden by CSS: .modal:not(.newtank) .erow .rpaid)");
  show("plant 📷 in editor rows?", String(!!h.R().querySelector("#rows_pl .phbtn")) + ", thumbs=" + h.R().querySelectorAll("#rows_pl [data-thumb]").length);
  await act(h, "Edit Tank: + Add Livestock Nerite Snail 3, Save", async () => { clickSel(h, '[data-addrow="ls"]'); fillRow(h, lastRow(h, "ls"), { "r-name": "Nerite Snail", "r-count": "3" }); click(h, "edsave"); }, { wait: 400 });
  show("log for it", L.J(h.logs().filter((l) => /Nerite/.test(l.what || "") && l.tankId === h.tank("Shrimp 10").id).map((l) => [l.type, l.count, l.note, l.price])));
  show("shrimp tile", [...h.R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).find((x) => /Shrimp 10/.test(x)) || h.modalText().slice(0, 200));
  if (h.$("close")) { click(h, "close"); await tick(); }
  await act(h, "🧾 Purchase (open)", () => click(h, "buyopen"), { expectToast: false });
  census(h, "purchase form");
  show("purchase form", h.modalText());
  show("purchase ids", [...h.R().querySelectorAll(".modal [id]")].map((e) => e.id).join(" "));

  require("fs").writeFileSync(require("path").join(__dirname, "../out/walk1-state.json"), L.J({ files: h.files }));
  // ---- words ----
  console.log("\n=== Actions that gave no toast ===");
  L.silent.forEach((x) => console.log("  - " + x));
  console.log("\n=== Not Title Case (labels, titles, buttons, options) ===");
  for (const v of L.seen.values()) { if (!["button", "title", "label", "option"].includes(v.kind)) continue; const bad = L.notTitleCase(v.text); if (bad) console.log(`  [${v.kind}] "${v.text}"  (${v.where}) → ${bad.join(", ")}`); }
  console.log("\n=== Toasts not Title Case ===");
  [...new Set(L.steps.flatMap((s) => s.said))].forEach((t) => { const bad = L.notTitleCase(t); if (bad) console.log(`  "${t}" → ${bad.join(", ")}`); });
  console.log("\n=== Jargon / old names on screen ===");
  L.jargonHits().forEach((v) => console.log(`  [${v.kind}] "${v.text.slice(0, 160)}" (${v.where}) hit=${v.hit}`));
  if (process.env.DUMP) { console.log("\n=== ALL TEXT ==="); for (const v of L.seen.values()) console.log(`  {${v.kind}} ${v.text.slice(0, 200)}  @${v.where}`); }
  process.exit(0);
})().catch((e) => { console.error("WALK FAILED", e); process.exit(1); });
