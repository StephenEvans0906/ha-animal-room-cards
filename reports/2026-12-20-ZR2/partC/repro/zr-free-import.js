// ZR part C, item 4: importing a backup with more tanks than the free limit, in a free Play build (store play,
// proForAll false). Paths: paste (Import), file pick (Replace Everything), Undo Last Import, Restore Automatic Backup,
// plus what the next sync does with the archived tanks and a sync from Home Assistant with too many tanks.
// Everything through taps on the app shell (jsdom). Run: REPO=<checkout> node zr-free-import.js   (any folder)
const path = require("path");
const L = require(path.join(__dirname, "z6", "lib.js"));
const { boot, check, tick, J, P, tankItem, item, backupText, filesWith, openTank, addTankUI, closeModal, pasteImport, tap2 } = L;
const FREE = { number: 88, commit: "b233168", date: "2026-12-20", store: "play", proForAll: false };
const say = (s) => console.log("   " + s);
const DAY = 86400000;
// 8 tanks; each has 3 log entries; Imp8 was used most recently (today), Imp1 last a year ago
function backup8(prefix = "Imp", n = 8, extra = {}) {
  const tanks = [], log = [];
  for (let i = 1; i <= n; i++) {
    const id = `${prefix.toLowerCase()}${i}`;
    tanks.push(tankItem(`${prefix}${i}`, { id, livestock: [{ name: "Neon", count: 10 + i }], ...extra }));
    for (let k = 0; k < 3; k++) {
      const d = new Date(Date.now() - ((n - i) * 45 + k * 3) * DAY).toISOString().slice(0, 10);
      log.push(item(`${d} · ${prefix}${i} · Water Change · 25%`, { id: `${id}-l${k}`, tankId: id, type: "wc", pct: 25, date: d, sortKey: Date.parse(d + "T12:00:00Z") }));
    }
  }
  return { tanks, log };
}
const activeNames = (h) => h.tanks().filter((t) => !t.archived).map((t) => t.name).join(", ");
const archNames = (h) => h.tanks().filter((t) => t.archived).map((t) => t.name).join(", ");

(async () => {
  // ---- A. paste a backup with 8 tanks into an empty free phone ----
  {
    const h = await boot({}, { build: FREE });
    const b = backup8();
    h.$a("dataopen").click(); await tick(20);
    h.$a("pasteopen").click(); h.$a("pastetext").value = backupText(b); h.$a("pastego").click(); await tick(40);
    const preview = `${h.at("p_tanks")} tanks · ${h.at("p_detail")} · button "${h.at("pgo")}"`;
    say(`A. preview before Import: ${preview}`);
    check("A. the preview says before Import that tanks past 5 will be archived", /limit|Siphon Pro|will be archived/i.test(h.at("p_detail")), preview);
    h.$a("pgo").click(); await tick(500);
    say(`A. message after Import: ${h.at("msg")}`);
    say(`A. Phone Data detail: ${h.at("c_detail")}`);
    say(`A. active: ${activeNames(h)} | archived: ${archNames(h)}`);
    check("A. paste: 5 active, 3 archived, nothing deleted", h.active() === 5 && h.tanks().length === 8 && h.logs().length === 24, `active=${h.active()} tanks=${h.tanks().length} log=${h.logs().length}`);
    check("A. the message names the archived tanks' count and how to get them back", /3 Tanks Past The Free Limit Of 5 Were Archived/.test(h.at("msg")), h.at("msg"));
    check("A. the most recently used tanks stay active (Imp8 was used today)", !h.tanks().find((t) => t.name === "Imp8").archived, `archived: ${archNames(h)}`);
    // the main page after Open Siphon
    h.$a("back").click(); await tick(80);
    const page = h.pageText();
    say(`A. main page: ${page.slice(0, 120)} … ${(page.match(/.{0,80}Archived.{0,160}/) || ["(no 'Archived' on the page)"])[0]}`);
    say(`A. toasts after Open Siphon: ${J(h.toasts.slice(-2))}`);
    check("A. the main page says some tanks were archived by the free limit (ZR2: or a toast does)", /Free Limit|Siphon Pro/i.test(page) || h.toasts.some((t) => /Free Limit/.test(String(t))), page.slice(0, 160));
    // an archived tank: open it, try Unarchive → Pro box; logging on an archived tank
    try {
      openTank(h, "Imp8"); await tick(60);
    } catch (e) { say(`A. Imp8 not on the main page as a tile (${e.message}); looking for the archived list`); }
    const arch = h.tanks().filter((t) => t.archived)[0];
    if (arch) {
      await closeModal(h);
      // archived tanks: is there a way to see them on the main page?
      const archBtn = [...h.R().querySelectorAll("button")].find((x) => /Archived/i.test(x.textContent));
      say(`A. an "Archived" button on the main page: ${archBtn ? JSON.stringify(archBtn.textContent.trim()) : "none"}`);
      if (archBtn) { archBtn.click(); await tick(80); }
      try { openTank(h, arch.name); await tick(80); } catch (e) { say(`A. archived ${arch.name}: ${e.message}`); }
      const top = h.R().querySelector("[data-unarch]");
      say(`A. ${arch.name} popup: ${h.modalText().slice(0, 200)}`);
      if (top) { top.click(); await tick(150); }
      check(`A. Unarchive ${arch.name} → Pro box, stays archived`, !!h.$("getpro") && h.tanks().find((t) => t.name === arch.name).archived === true, `box="${h.modalText().slice(0, 140)}"`);
      await closeModal(h);
      // swap: archive an active tank, then unarchive the one you want
      const act0 = h.tanks().find((t) => !t.archived).name; // ZR2: the first active tank (was Imp1, which is now archived as least used)
      openTank(h, act0); await tick(60); h.$("archbtn").click(); await tick(700); h.$("archbtn").click(); await tick(250);
      const b2 = [...h.R().querySelectorAll("button")].find((x) => /Archived/i.test(x.textContent)); if (b2 && !h.R().querySelector(`[data-open]`)) b2.click();
      try { openTank(h, arch.name); await tick(80); const t2 = h.R().querySelector("[data-unarch]"); if (t2) { t2.click(); await tick(200); } } catch (e) { say(`A. swap: ${e.message}`); }
      check(`A. swap: archive ${act0}, then Unarchive ${arch.name} works`, h.tanks().find((t) => t.name === arch.name).archived !== true && h.active() === 5, `active: ${activeNames(h)} toast="${h.lastToast()}"`);
    }
    h.w.close();
  }
  // ---- B. file pick → Replace Everything (phone has 3 tanks) with a 9-tank file ----
  {
    const own = backup8("Mine", 3);
    const h = await boot(filesWith(own), { build: FREE });
    h.$a("dataopen").click(); await tick(20);
    const inp = h.$a("file"); const f = new h.w.File([backupText(backup8("File", 9))], "siphon-backup.json", { type: "application/json" });
    Object.defineProperty(inp, "files", { value: [f], configurable: true }); inp.dispatchEvent(new h.w.Event("change")); await tick(250);
    say(`B. preview: ${h.at("p_tanks")} tanks · ${h.at("p_detail")} · button "${h.at("pgo")}"`);
    h.$a("pgo").click(); await tick(500);
    say(`B. message: ${h.at("msg")}`);
    say(`B. active: ${activeNames(h)} | archived: ${archNames(h)}`);
    check("B. file Replace Everything: 5 active, 4 archived, 27 entries kept", h.active() === 5 && h.tanks().length === 9 && h.logs().length === 27, `active=${h.active()} tanks=${h.tanks().length} log=${h.logs().length}`);
    // ---- C. Undo Last Import: back to the 3-tank phone ----
    await tap2(h, "restore");
    say(`C1. Undo Last Import (back to 3 tanks): ${h.at("msg")} | active: ${activeNames(h)}`);
    check("C1. Undo Last Import back to the 3-tank phone", h.active() === 3 && h.tanks().length === 3, `active=${h.active()}`);
    h.w.close();
  }
  // ---- C2. Undo Last Import where the phone before the import had 9 active tanks (data from a Pro build) ----
  {
    const h = await boot(filesWith(backup8("Pro", 9)), { build: FREE });
    say(`C2. free build opened on a phone with 9 active tanks: active ${h.active()} (nothing archived on open)`);
    await pasteImport(h, backupText(backup8("One", 1)));
    say(`C2. imported a 1-tank backup: ${h.at("msg")}`);
    await tap2(h, "restore");
    say(`C2. Undo Last Import: ${h.at("msg")}`);
    say(`C2. active: ${activeNames(h)} | archived: ${archNames(h)}`);
    check("C2. Undo Last Import to a 9-tank phone: 5 active, 4 archived, with the note", h.active() === 5 && h.tanks().length === 9 && /4 Tanks Past The Free Limit/.test(h.at("msg")), `active=${h.active()} msg="${h.at("msg")}"`);
    h.w.close();
  }
  // ---- D. Restore Automatic Backup holding 7 tanks ----
  {
    const files = filesWith(backup8("Now", 2));
    const auto = backup8("Auto", 7);
    files["fishroom/auto-backup.json"] = J({ format: "fish-room-backup", version: 1, exported: new Date(Date.now() - DAY).toISOString(), lists: { tanks: auto.tanks, log: auto.log, supplies: [], notes: [], deleted: [] } });
    const h = await boot(files, { build: FREE });
    h.$a("dataopen").click(); await tick(60);
    await tap2(h, "autorestore");
    say(`D. Restore Automatic Backup: ${h.at("msg")}`);
    say(`D. active: ${activeNames(h)} | archived: ${archNames(h)}`);
    check("D. Restore Automatic Backup: 5 active, 2 archived", h.active() === 5 && h.tanks().length === 7, `active=${h.active()}`);
    h.w.close();
  }
  // ---- E. a free phone signed in to HA imports 8 tanks: what does the next sync do to Home Assistant? ----
  {
    const b = backup8();
    const h = await boot(filesWith({ tanks: [], log: [] }), { build: FREE, ha: { tanks: [], log: [] }, wait: 1500 });
    await pasteImport(h, backupText(b));
    say(`E. import while signed in: ${h.at("msg")}`);
    h.$a("ha_check").click(); await tick(1200);
    const plan = h.at("sp_text");
    say(`E. Sync Now: ${plan ? "plan: " + plan.replace(/\n/g, " / ") : "no plan"}`);
    if (h.shown("sync_plan")) { h.$a("sp_go").click(); await tick(1500); }
    const haT = h.ha.view().tanks.map((x) => { const d = P(x.description); return `${d.name}${d.archived ? " (archived)" : ""}`; });
    say(`E. Home Assistant tanks after the sync: ${haT.join(", ")}`);
    check("E. HA gets all 8 tanks; the 3 past the limit arrive archived on the dashboard too", haT.length === 8 && haT.filter((x) => /archived/.test(x)).length === 3, haT.join(", "));
    h.w.close();
  }
  // ---- F. sync from Home Assistant holding 8 tanks into a free phone (Z6 finding 1, sync path) ----
  {
    const h = await boot(filesWith(backup8("Phone", 1)), { build: FREE, ha: backup8("HA", 8), wait: 1500 });
    const line = h.at("syncline");
    if (/Waiting For Your OK/.test(line)) { h.$a("syncline").click(); await tick(30); h.$a("sp_go").click(); await tick(1000); }
    say(`F. sync with HA holding 8 tanks: ${h.at("msg")} | active ${h.active()}`);
    // ZR2: by design (AGENTS.md, 2026-12-20) a sync never archives tanks past 5
    check("F. sync from HA never archives tanks (all 9 stay active, by design)", h.active() === 9, `active=${h.active()}: ${activeNames(h)}`);
    h.w.close();
  }
  const fails = L.results.filter((r) => !r.ok).length;
  console.log(`\n${L.results.length - fails}/${L.results.length} passed`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(2); });
