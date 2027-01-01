// test5840 (Leaflitter, Dec 30 2026): the free limit is 5 colonies (app.config.json), said the same way everywhere the
// app, the store text and the site say it, and a refusal at the limit opens the Pro sheet saying why (never a dead-end
// toast): Add, Add Several Bins and Keep The Samples.
const fs = require("fs"), path = require("path");
const { boot, check, done, tick } = require("./iso-boot.js");
const ROOT = path.join(__dirname, ".."), read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
(async () => {
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  check(cfg.freeColonies === 5, "app.config.json: 5 free colonies");
  check(/freeColonies: 5,/.test(read("apps/isopod/src/isoapp.js")), "the app's fallback config says 5 too");
  // nothing the app, the stores or the site show still says 3, or "See Pro In More"
  const shown = ["apps/isopod/src/isoapp.js", "apps/isopod/src/isobreed.js", "apps/isopod/store/listing.md", "store/ios-leaflitter/listing.md", "store/ios-leaflitter/screenshots.md",
    "site/leaflitter/index.html", "site/leaflitter/help/index.html", "site/leaflitter/press/index.html"];
  for (const f of shown) {
    const t = read(f);
    check(!/up to 3 active colonies|Free For 3 Colonies|Up to 3<\/td>|See Pro In More|see Pro in More|a 4th active colony/i.test(t), `${f}: no old limit or dead-end wording`);
  }
  for (const f of ["apps/isopod/store/listing.md", "store/ios-leaflitter/listing.md", "site/leaflitter/press/index.html", "site/leaflitter/help/index.html", "site/leaflitter/index.html"]) check(/up to 5 active colonies/.test(read(f)), `${f}: says up to 5`);
  check(/Free For \$\{CFG\.freeColonies\} Colonies/.test(read("scripts/isopod-store-shots-v2.js")) && !/Everything Included/.test(read("scripts/isopod-store-shots-v2.js")), "store shots: the limit from app.config.json; Pro adds claims, so not \"Everything Included\"");
  check(/Store Text To Update/.test(read("docs/launch/notes/leafsell.md")), "the store text to update is listed for the next store update");

  // the app: the 6th colony opens the Pro sheet, saying why
  const a = await boot({ previewFree: true });
  const sheet = () => a.w.document.getElementById("sheetbody").textContent, open = () => !a.w.document.getElementById("appsheet").classList.contains("hidden");
  const shut = async () => { a.w.document.getElementById("sheetx").click(); await tick(30); a.card._state.modal = null; a.card._state.isoTool = null; a.card._render(); await tick(30); };
  for (const n of ["A One", "B Two", "C Three", "D Four", "E Five"]) { await a.click("#addbtn", 60); a.type("#newname", n); await a.click("#addgo", 250); }
  check(a.bins().length === 5 && !open(), "five fit, no Pro sheet");
  await a.click("#addbtn", 60); a.type("#newname", "F Six"); await a.click("#addgo", 250);
  check(a.bins().length === 5 && open() && /⭐ Leaflitter Pro/.test(a.w.document.getElementById("sheett").textContent) && /Free Version Keeps 5 Active Colonies: Archive One, Or Get Pro For Unlimited/.test(sheet()) && /5 active colonies/.test(sheet()), `the 6th opens the Pro sheet (${sheet().slice(0, 140)})`);
  await shut();
  // Add Several Bins past the room left: the Pro sheet says the room
  const b = await boot({ previewFree: true });
  await b.click('[data-isotool="tools"]'); await b.click('#isotoolov [data-isotool="bulk"]');
  check(/room for 5 more colonies/.test((b.$("#bk_free") || {}).textContent || ""), "Add Several Bins says the room first");
  b.type("#bk_sp", "Rubber Ducky"); b.type("#bk_n", "7"); await b.click("#bk_go", 200);
  check(b.bins().length === 0 && /Room For 5 More/.test(b.w.document.getElementById("sheetbody").textContent), "7 bins: the Pro sheet says there's room for 5");
  done("test5840");
})().catch((e) => { console.error(e); process.exit(1); });
