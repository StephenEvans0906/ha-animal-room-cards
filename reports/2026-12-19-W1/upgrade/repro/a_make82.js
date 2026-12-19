// Step A: make a build-82-shaped backup the real way. Boots BUILD 82 (the app as it was before feature batch 1: no
// photos, no plants2; commit ad00794^, read from REPO's git history) on an empty phone, sets up three tanks through its
// own Add Tank form (two with a messy free-text Plants note), logs a week of ordinary things through its own buttons,
// then Export → Full Backup → Share. The shared file is saved as OUT/out/backup82.json.
// Run: REPO=/root/w/w1w-C node /root/w/w1-C/repro/a_make82.js
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { act, set, click, clickSel, openTank, tick, say, P } = L;

const NOTE_PLANTED = `Background plants:
1. Rotala rotundifolia (from the club auction)
2. Ludwigia sp. 'Super Red'
3. Hygrophila polysperma, Vallisneria spiralis x3
Mid: Cryptocoryne wendtii (brown), Anubias nana petite on the trunk; Java fern (Windelov) on the trunk
Front: Monte Carlo carpet. Staurogyne repens added Oct. 31
Floating: red root floaters, salvinia`;
const NOTE_SHRIMP = `Java moss on the wood, Subwassertang
Buce sp. (Kedagang) emersed
Marimo balls x4
hornwort (floating, needs trimming every week`;

(async () => {
  const read = L.oldReader();
  L.setClock("2026-12-12T09:00:00");
  const h = await L.boot({ read, files: {}, label: "build 82", idb: false });
  say("build 82 commit:", require("child_process").execFileSync("git", ["-C", L.REPO, "rev-parse", "--short", "ad00794^"], { encoding: "utf8" }).trim(), "| ARC.photos in build 82?", !!(h.w.ARC && h.w.ARC.photos));

  const addTank = async (name, { plants, livestock = [], wcDays, doses = [] }) => {
    await act(h, `Add tank ${name}`, async () => {
      click(h, h.$("firsttank") ? "firsttank" : "addtankbtn"); await tick();
      if (h.$("wcq7")) click(h, "wcq7");
      set(h, "ed_name", name);
      if (wcDays != null) set(h, "ed_wcDays", String(wcDays));
      for (const [n, c] of livestock) {
        clickSel(h, '[data-addrow="ls"]'); await tick(20);
        const row = [...h.R().querySelectorAll("#rows_ls .erow")].pop();
        row.querySelector(".r-name").value = n; row.querySelector(".r-count").value = String(c);
      }
      for (const [what, amt] of doses) {
        clickSel(h, '[data-addrow="dose"]'); await tick(20);
        const row = [...h.R().querySelectorAll("#rows_dose .erow")].pop();
        row.querySelector(".r-name").value = what; row.querySelector(".r-amt").value = String(amt);
      }
      if (plants) set(h, "ed_plants", plants);
      click(h, "edsave");
    }, { wait: 400 });
  };
  await addTank("Planted 40", { plants: NOTE_PLANTED, livestock: [["Neon Tetra", 12], ["Otocinclus", 3]], wcDays: 7, doses: [["Easy Green", 2]] });
  await addTank("Shrimp 10", { plants: NOTE_SHRIMP, livestock: [["Cherry Shrimp", 20], ["Nerite Snail", 2]], wcDays: 14 });
  await addTank("Quarantine 5", { livestock: [["Harlequin Rasbora", 8]], wcDays: 3 });

  const logIn = async (tank, name, fn) => { if (!h.$("ov")) { openTank(h, tank); await tick(); } await act(h, `${tank}: ${name}`, fn, { wait: 300 }); if (h.$("close")) { click(h, "close"); await tick(); } };
  const pick = async (ev) => { set(h, "ev", ev, "change"); await tick(); };
  for (const [day, i] of [["2026-12-12", 0], ["2026-12-13", 1], ["2026-12-14", 2], ["2026-12-15", 3]]) {
    L.setClock(`${day}T08:30:00`);
    await logIn("Planted 40", "🍽️ Fed", () => clickSel(h, "[data-feed]"));
    await logIn("Shrimp 10", "🍽️ Fed", () => clickSel(h, "[data-feed]"));
    if (i === 1) await logIn("Planted 40", "🧪 Easy Green", () => clickSel(h, "[data-dose]"));
  }
  L.setClock("2026-12-15T18:00:00");
  await logIn("Planted 40", "📊 Test (nitrate 20, pH 6.8)", async () => { clickSel(h, "[data-test]"); await tick(); if (h.$("f_p_no3")) set(h, "f_p_no3", "20"); if (h.$("f_p_ph")) set(h, "f_p_ph", "6.8"); click(h, "logbtn"); });
  await logIn("Planted 40", "💧 30% WC", () => clickSel(h, '[data-wc="30"]'));
  await logIn("Planted 40", "✂️ Trim (note: rotala and ludwigia, 20 stems)", async () => { clickSel(h, '[data-ft="trim"]'); await tick(); if (h.$("f_note")) set(h, "f_note", "rotala and ludwigia, 20 stems to the club"); click(h, "logbtn"); });
  await logIn("Planted 40", "Loss: 1 Neon Tetra", async () => { await pick("loss"); if (h.$("f_what_sel")) set(h, "f_what_sel", "Neon Tetra", "change"); await tick(); set(h, "f_count", "1"); click(h, "logbtn"); });
  await logIn("Shrimp 10", "Birth: 15 Cherry Shrimp", async () => { await pick("birth"); if (h.$("f_what_sel")) set(h, "f_what_sel", "Cherry Shrimp", "change"); await tick(); set(h, "f_count", "15"); click(h, "logbtn"); });
  L.setClock("2026-12-16T19:00:00");
  // move 4 rasboras out of quarantine
  openTank(h, "Quarantine 5"); await tick();
  await act(h, "Quarantine 5: ↪️ Move 4 Harlequin Rasbora → Planted 40", async () => {
    click(h, "movebtn"); await tick();
    const dest = [...h.$("mv_dest").options].find((x) => /Planted/.test(x.textContent)); set(h, "mv_dest", dest.value, "change"); await tick();
    const what = [...h.$("mv_what").options].find((x) => /Rasbora/.test(x.textContent)); if (what) set(h, "mv_what", what.value, "change"); await tick();
    set(h, "mv_count", "4"); click(h, "mvsave");
  }, { wait: 400 });
  if (h.$("close")) { click(h, "close"); await tick(); }
  await act(h, "Purchase: Seachem Flourish $12.99", async () => { click(h, "buyopen"); await tick(); if (h.$("bwhat_sel")) { set(h, "bwhat_sel", "__other__", "change"); await tick(); } set(h, "bwhat", "Seachem Flourish"); set(h, "bprice", "12.99"); click(h, "bsave"); }, { wait: 400 });
  await act(h, "Supply: Seachem Prime, 1, low at 1", async () => { click(h, "supadd"); await tick(); set(h, "sp_name", "Seachem Prime"); set(h, "sp_qty", "1"); set(h, "sp_low", "1"); click(h, "spsave"); }, { wait: 400 });

  // Export → Full Backup → Share (the bottom-of-page Export, as the Restore card's hint says)
  L.setClock("2026-12-18T21:00:00");
  if (h.$("ov")) { click(h, "close"); await tick(); }
  await act(h, "⬇️ Export (main page)", () => click(h, h.$("exportopen") ? "exportopen" : "moneyopen"), { expectToast: false });
  if (!h.$("ex_json") && h.$("moneyexport")) { click(h, "moneyexport"); await tick(); }
  say("    Export popup (build 82):", L.modal(h).slice(0, 400));
  await act(h, "Full Backup → Share", () => click(h, "ex_json"), { wait: 400 });
  const name = Object.keys(h.files).find((k) => /^exports\/siphon-backup-.*\.json$/.test(k));
  if (!name) throw new Error("no backup file was written");
  const text = h.files[name];
  const outDir = path.join(L.OUT, "out"); fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "backup82.json"), text);
  const doc = P(text);
  say(`\nBackup ${name}: format=${doc.format} version=${doc.version} lists=${Object.keys(doc.lists).join(",")} photos=${"photos" in doc}`);
  for (const it of doc.lists.tanks) { const d = P(it.description); say(`  tank ${it.summary}: keys=${Object.keys(d).sort().join(",")}\n    livestock=${JSON.stringify((d.livestock || []).map((x) => [x.name, x.count]))} plants2=${"plants2" in d} plants=${JSON.stringify(d.plants || "")}`); }
  say(`  log: ${doc.lists.log.length} entries: ${doc.lists.log.map((x) => x.summary).join(" | ")}`);
  say(`  supplies: ${doc.lists.supplies.map((x) => x.summary).join(", ")}; deleted: ${doc.lists.deleted.length}`);
  if (h.errors.length) say("page errors:", h.errors.join(" | "));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
