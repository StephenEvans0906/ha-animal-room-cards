// Z4 step 6: moving from the test APK to the Play build. Test builds install as a separate app ("Siphon Test",
// app.siphon.tanks.test, Pro by build.json), so the Play app (app.siphon.tanks) starts empty and NOT Pro (Pro only with
// proForAll). The data moves by a Full Backup. Here a fresh phone with this build and Pro OFF (as the Play build without
// proForAll) imports (1) build 85's backup (4 tanks, photos) and (2) build 81's two-year backup (12 tanks: more than the
// free 5). Checked: it imports, every tank opens, a log works on every tank, nothing is hidden without saying why, every
// prompt can be answered, Export still works, Money shows (this year only on Free).
// Run: REPO=<checkout> node OUT/repro/free-import.js     (needs out/backup-b85.json and the J data: make.js 85, upgrade-old.js)
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { click, tick, say, P, J, text } = L;
const { problems, flag, listsOf, prompts, importFile, inspect, jData } = require("./z4");

(async () => {
  // build 81's Full Backup, made by build 81's own Export from J's phone files
  const jf = jData().files, files81 = {}; for (const [k, v] of Object.entries(jf)) files81[`fishroom/${k}`] = v;
  L.setClock(new Date().toISOString().slice(0, 16));
  const o = await L.boot({ read: L.buildReader(81), files: files81, label: "b81", idb: false });
  click(o, "exportopen"); await tick(150); click(o, "ex_json"); await tick(600);
  const bk81 = o.files[Object.keys(o.files).filter((k) => /^exports\/siphon-backup-/.test(k)).pop()];
  const bk85 = fs.readFileSync(path.join(L.OUT, "out", "backup-b85.json"), "utf8");
  for (const [tag, bk] of [["build 85 backup (4 tanks)", bk85], ["build 81 backup (12 tanks)", bk81]]) {
    say(`\n=== Play build (Pro off), fresh phone, imports the ${tag} ===`);
    const h = await L.boot({ read: L.buildReader("new"), files: {}, label: tag, pro: false });
    h.w.SiphonPro.active = false; h.w.SiphonPro.reason = ""; if (h.card()) h.card()._render(); await tick(100);
    say(`  Pro: ${h.w.SiphonPro.active} | data page says: ${text(h.$a("prostatus"))}`);
    const r = await importFile(h, "siphon-backup.json", bk);
    say(`  ${r.prev.slice(0, 260)}\n  ${r.go} → ${r.msg}\n  prompts ${J(prompts(h, tag))}`);
    const n = listsOf(h.files).tanks.length; say(`  tanks on the phone: ${n}`);
    say(`  main page: ${text(h.R().querySelector(".hdr, header, .head"))?.slice(0, 200)}`);
    const locks = [...h.R().querySelectorAll("*")].filter((e) => e.children.length === 0 && /Pro|Free|limit|Upgrade/i.test(e.textContent)).map((e) => text(e)).filter((x) => x.length < 200);
    say(`  Pro / Free wording on the main page: ${J([...new Set(locks)].slice(0, 8))}`);
    const v = await inspect(h, tag);
    say(`  tanks that open: ${Object.keys(v.tanks).length} | toasts while opening: ${J([...new Set(Object.values(v.tanks).flatMap((t) => t.toasts))])}`);
    // a log on every tank (Fed)
    let ok = 0, refused = [];
    for (const it of listsOf(h.files).tanks) {
      const d = P(it.description); if (d.archived) continue;
      const b = [...h.R().querySelectorAll("[data-open]")].find((x) => text(x).startsWith(it.summary)); if (!b) { refused.push(`${it.summary}: no tile`); continue; }
      b.click(); await tick(80); const t0 = h.toasts.length; const fb = h.R().querySelector("[data-feed]");
      if (!fb) refused.push(`${it.summary}: no Fed button (${text(h.R().querySelector(".modal")).slice(0, 120)})`); else { fb.click(); await tick(300); const t = h.toasts.slice(t0).join(" / "); if (/✅/.test(t)) ok++; else refused.push(`${it.summary}: ${t}`); }
      for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(20); }
    }
    say(`  Fed logged on ${ok} tanks; not: ${J(refused)}`);
    if (refused.length) flag("CHECK", `${tag}: logging refused on ${refused.length} tanks`);
    if (h.$("moneyopen")) { h.$("moneyopen").click(); await tick(150); say(`  Money: ${text(h.R().querySelector(".modal")).slice(0, 300)}`); for (let i = 0; i < 2 && h.$("close"); i++) { click(h, "close"); await tick(20); } }
    click(h, "exportopen"); await tick(150); say(`  Export popup: ${text(h.R().querySelector(".modal")).slice(0, 300)}`); const t0 = h.toasts.length; if (h.$("ex_json")) { click(h, "ex_json"); await tick(600); } say(`  Full Backup: ${J(h.toasts.slice(t0))}`);
    for (let i = 0; i < 2 && h.$("close"); i++) { click(h, "close"); await tick(20); }
    // add a tank (should be refused on Free when there are 5 or more, with a way to answer)
    const t1 = h.toasts.length; const add = h.$("addtankbtn") || h.$("firsttank"); if (add) { add.click(); await tick(200); }
    say(`  ➕ Tank: ${J(h.toasts.slice(t1))} | ${text(h.R().querySelector(".modal"))?.slice(0, 200)}`);
    prompts(h, `${tag} add tank`);
    for (let i = 0; i < 2 && h.$("close"); i++) { click(h, "close"); await tick(20); }
    if (h.errors.length) flag("BROKEN", `${tag}: page errors ${h.errors.join(" | ")}`);
  }
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", "free-import.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
