// W1 area 1 probes: the taps a new user is likely to get wrong in the first hour. Starts from out/walk1-state.json.
const fs = require("fs"), path = require("path");
const L = require("./lib.js");
const { act, set, setEl, click, clickSel, openTank, pickEv, tick } = L;
const show = (label, s) => console.log(`    [${label}] ${s}`);
const tile = (h, name) => [...h.R().querySelectorAll("[data-open]")].map((b) => b.textContent.replace(/\s+/g, " ").trim()).find((x) => x.startsWith(name));
const head = (h) => (h.R().querySelector(".head") || h.R().querySelector("ha-card")).textContent.replace(/\s+/g, " ").trim().slice(0, 140);
(async () => {
  const { files } = JSON.parse(fs.readFileSync(path.join(__dirname, "../out/walk1-state.json"), "utf8"));
  let h = await L.boot(JSON.parse(JSON.stringify(files)));

  console.log("\n=== P1. One-tap ✂️ Trim and 🧪 Dosed on a tank with no plants / no regular doses (QT 10) ===");
  await act(h, "Open QT 10", () => openTank(h, "QT 10"), { expectToast: false });
  const n0 = h.logs().length;
  await act(h, "Tap ✂️ Trim", () => clickSel(h, '[data-ft="trim"]'), { wait: 400 });
  await act(h, "Tap 🧪 Dosed", () => clickSel(h, '[data-ft="dose"]'), { wait: 400 });
  show("new entries", L.J(h.logs().slice(n0).map((l) => [l.type, l.what || "(nothing)", l.amount])));
  show("treatment box after the blank dose", (h.R().querySelector(".treat") || { textContent: "-" }).textContent.replace(/\s+/g, " ").trim());

  console.log("\n=== P2. Start a course: is today already counted? ===");
  h = await L.boot(JSON.parse(JSON.stringify(files)));
  await act(h, "Open Shrimp 10 → 💊 Treat: Fritz Maracyn 5 days, Log", async () => { openTank(h, "Shrimp 10"); await tick(); clickSel(h, "[data-treat]"); await tick(); set(h, "f_what", "Fritz Maracyn"); set(h, "f_days", "5"); click(h, "logbtn"); }, { wait: 400 });
  show("treatment box", (h.R().querySelector(".treat") || { textContent: "(none)" }).textContent.replace(/\s+/g, " ").trim());
  await act(h, "Close", () => click(h, "close"), { expectToast: false });
  show("main header", head(h));
  show("tile", tile(h, "Shrimp 10"));

  console.log("\n=== P3. Quarantine Days typed, box not ticked (new tank) ===");
  await act(h, "➕ Tank: QT 2, Quarantine Days 30, tick nothing, Save", async () => { click(h, "addtankbtn"); await tick(); set(h, "ed_name", "QT 2"); set(h, "ed_qDays", "30"); click(h, "edsave"); }, { wait: 400 });
  show("saved", L.J((({ quarantine, qDays }) => ({ quarantine, qDays }))(h.tank("QT 2"))));

  console.log("\n=== P4. Move with Count left blank ===");
  h = await L.boot(JSON.parse(JSON.stringify(files)));
  await act(h, "QT 10 → ↪️ Move: Amano Shrimp to Shrimp 10, Count blank, Save (twice for the warning)", async () => {
    openTank(h, "QT 10"); await tick(); click(h, "movebtn"); await tick();
    set(h, "mv_dest", [...h.$("mv_dest").options].find((x) => /Shrimp 10/.test(x.textContent)).value, "change"); await tick();
    set(h, "mv_what", [...h.$("mv_what").options].find((x) => /Amano/.test(x.textContent)).value, "change"); await tick();
    show("move form", h.modalText());
    click(h, "mvsave"); await tick(600); if (h.$("mvsave")) click(h, "mvsave");
  }, { wait: 500 });
  show("counts", L.J(h.tanks().map((t) => [t.name, t.livestock.map((x) => `${x.name}:${x.count}`)])));
  show("shrimp tile", tile(h, "Shrimp 10"));

  console.log("\n=== P5. Move picker lists a 0 row ===");
  await act(h, "QT 10 → ↪️ Move: what does the Livestock list offer?", async () => { if (h.$("close")) click(h, "close"); await tick(); openTank(h, "QT 10"); await tick(); click(h, "movebtn"); await tick(); }, { expectToast: false });
  show("Livestock options", h.$("mv_what") ? [...h.$("mv_what").options].map((o) => o.textContent).join(" | ") : h.modalText().slice(0, 200));

  console.log("\n=== P6. A second Add A Tank: no 'Water Change Reminders?' choice, blank WC means no reminders ===");
  h = await L.boot(JSON.parse(JSON.stringify(files)));
  await act(h, "➕ Tank: Betta 5, nothing else, Save", async () => { click(h, "addtankbtn"); await tick(); set(h, "ed_name", "Betta 5"); click(h, "edsave"); }, { wait: 400 });
  show("tile", tile(h, "Betta 5"));
  show("saved wcDays", String(h.tank("Betta 5").wcDays));

  console.log("\n=== P7. New tank's gear / test / dose: due the moment it's made ===");
  h = await L.boot({});
  await act(h, "First tank: Office 10 with a Canister, test every 14, dose Prime every 7", async () => {
    click(h, "firsttank"); await tick(); set(h, "ed_name", "Office 10"); set(h, "ed_testDays", "14");
    clickSel(h, '[data-addrow="gear"]'); const g = [...h.R().querySelectorAll("#rows_gear .erow")].pop(); setEl(h, g.querySelector(".r-name"), "Canister");
    clickSel(h, '[data-addrow="dose"]'); const d = [...h.R().querySelectorAll("#rows_dose .erow")].pop(); setEl(h, d.querySelector(".r-name"), "Prime"); setEl(h, d.querySelector(".r-every"), "7");
    click(h, "edsave");
  }, { wait: 400 });
  show("main header", head(h));
  show("tile", tile(h, "Office 10"));

  console.log("\n=== P8. Livestock typed in this order: Neon 10, Oto 3, Nerite (blank) → saved order ===");
  show("Planted 20 order", L.J(JSON.parse(files["fishroom/tanks.json"]).map((x) => JSON.parse(x.description)).find((t) => t.id && /planted/i.test(t.id + (t.name || "")))?.livestock?.map((x) => x.name) || "?"));

  console.log("\n=== P9. Two regular doses that start the same: buttons at 360 px ===");
  h = await L.boot({});
  await act(h, "First tank with doses Flourish Excel + Flourish Iron", async () => {
    click(h, "firsttank"); await tick(); set(h, "ed_name", "Low Tech 29");
    for (const p of ["Flourish Excel", "Flourish Iron"]) { clickSel(h, '[data-addrow="dose"]'); const d = [...h.R().querySelectorAll("#rows_dose .erow")].pop(); setEl(h, d.querySelector(".r-name"), p); }
    click(h, "edsave");
  }, { wait: 400 });
  openTank(h, "Low Tech 29"); await tick();
  show("dose buttons", [...h.R().querySelectorAll("[data-dose]")].map((b) => `"${b.textContent}" (.qb: nowrap, ellipsis; ~90 px of text at 360 px)`).join(" "));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
