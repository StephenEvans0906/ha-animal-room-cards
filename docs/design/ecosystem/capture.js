// Ecosystem design audit: the same screens in Siphon, Corkbark and Leaflitter, side by side (docs/design/ecosystem/AUDIT.md).
//   node docs/design/ecosystem/capture.js [--reuse <dir>]
// Runs the phone sweeps (scripts/phone-sweep.js siphon at p412 and empty412; scripts/phone-sweep-rooms.js corkbark and
// leaflitter at "base", 412x915) at deviceScaleFactor 2 with each app's sample data, copies the chosen pictures to
// shots/<screen>-<app>.png and draws one sheet per screen, three apps across: shots/sheet-<screen>.png.
// The committed pictures were then reduced to 256 colors (Pillow quantize) to keep the repo small.
// Siphon's pictures carry the sweep's pink status/gesture bar bands (where the phone would cover the page); the others don't.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const ROOT = path.join(__dirname, "../../.."), OUT = path.join(__dirname, "shots");
const ri = process.argv.indexOf("--reuse"), TMP = ri > 0 ? path.resolve(process.argv[ri + 1]) : fs.mkdtempSync(path.join(os.tmpdir(), "eco-"));
const SCREENS = [
  // [screen, title, siphon file, corkbark file, leaflitter file]
  ["01-main-list", "Main List", "p412/01-tanks", "animals", "colonies"],
  ["02-detail", "Detail Page", "p412/03-tank-overview", "animal", "colony"],
  ["03-today", "Today", "p412/06-today", "today", "today"],
  ["04-log", "Log (Siphon: a tank's Log tab; it has no Log tab)", "p412/04-tank-log", "log", "log"],
  ["05-money", "Money", "p412/09-money", "money", "money"],
  ["06-more", "More", "p412/10-more", "more", "more"],
  ["07-settings", "Settings / Pro (Siphon More → Pro, Corkbark Settings, Leaflitter Storage)", "p412/11-more-pro", "settings", "storage"],
  ["08-add-sheet", "Add Sheet", "p412/02-add-tank", "add-animal", "add-colony"],
  ["09-edit-sheet", "Edit Sheet", "p412/05-edit-tank", "edit-animal", "colony-edit"],
  ["10-log-picker", "Log Something (FAB)", "p412/07-log-sheet", "log-sheet", "log-fab"],
  ["11-log-form", "A Log Form (water change / weight / protein)", "p412/08-log-water-change", "log-weight", "colony-log-protein"],
  ["12-toast", "Toast", "p412/01-tanks-toast", "log-weight-mid", "colony-mid"],
  ["13-empty-main", "Empty State: First Run", "empty412/01-tanks", "welcome", "welcome"],
  ["14-empty-today", "Empty State: Today", "empty412/03-today", "today-empty", "today-empty"],
  ["15-empty-money", "Empty State: Money", "empty412/04-money", "money-empty", "money-empty"],
];
const APPS = [["siphon", "Siphon"], ["corkbark", "Corkbark"], ["leaflitter", "Leaflitter"]];
const run = (args, env) => cp.execFileSync(process.execPath, args, { cwd: ROOT, stdio: "inherit", env: { ...process.env, ...env } });
if (ri < 0) {
  const pick = (i) => [...new Set(SCREENS.map((s) => s[i].replace(/^(p412|empty412)\//, "").replace(/^\d+-/, "").replace(/-(mid|toast)$/, "")))].join(",");
  run(["scripts/phone-sweep.js", "siphon", path.join(TMP, "siphon"), "--phones=p412,empty412", "--dpr=2", "--toastshot", "--scenes=" + pick(2)]);
  run(["scripts/phone-sweep-rooms.js", "corkbark", path.join(TMP, "cork"), "--conds", "base", "--only", pick(3)], { SWEEP_DSF: "2" });
  run(["scripts/phone-sweep-rooms.js", "leaflitter", path.join(TMP, "leaf"), "--conds", "base", "--only", pick(4)], { SWEEP_DSF: "2" });
}
const src = (app, f) => app === "siphon" ? path.join(TMP, "siphon", f.split("/")[0], fs.readdirSync(path.join(TMP, "siphon", f.split("/")[0])).find((x) => x.replace(/^\d+-/, "") === f.split("/")[1].replace(/^\d+-/, "") + ".png") || "missing")
  : path.join(TMP, app === "corkbark" ? "cork" : "leaf", "base", f + ".png");
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 1300, height: 1000 }, deviceScaleFactor: 1 });
  for (const [key, title, ...files] of SCREENS) {
    const cells = [];
    APPS.forEach(([app, name], i) => {
      const from = src(app, files[i]), to = path.join(OUT, `${key}-${app}.png`);
      if (fs.existsSync(from)) { fs.copyFileSync(from, to); cells.push([name, "data:image/png;base64," + fs.readFileSync(to).toString("base64")]); } else { console.error(`missing: ${app} ${files[i]}`); cells.push([name, ""]); }
    });
    await page.setContent(`<body style="margin:0;background:#222;font:600 20px system-ui;color:#eee"><div style="padding:12px 16px">${title}</div><div style="display:flex;gap:16px;padding:0 16px 16px">${cells.map(([n, d]) => `<div><div style="padding:0 0 6px;font-size:16px">${n}</div>${d ? `<img src="${d}" style="width:412px;display:block">` : `<div style="width:412px;height:915px;background:#444;display:grid;place-items:center">not reachable</div>`}</div>`).join("")}</div></body>`);
    await page.waitForTimeout(100);
    await page.screenshot({ path: path.join(OUT, `sheet-${key}.png`), fullPage: true });
  }
  await browser.close();
  console.log("sheets in " + OUT);
})();
