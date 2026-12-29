// Corkbark on the dashboard (docs/design/applook/rep.md): screenshots of the Reptile Room card with `layout: "app"` next to
// the Corkbark app itself, both on the same records. Run: node docs/design/applook/rep/capture.js
// - dash-*.png: a stand-in Home Assistant page (its 56 px header, one panel view) with dist/ha-animal-room-cards.js, then
//   build/applook-rep.json put together as dist/app-look.js will be, and a stand-in hass holding Corkbark's review
//   collection (docs/design/corkbark-polish/capture.js) in the five todo lists. 412x915 at 1x, and Animals at 1280x800.
// - app-*.png: the Corkbark app (apps/reptile/www, after apps/reptile/scripts/configure.js) on the same lists.
// - compare-*.png: the two side by side (app left, dashboard right).
// Clock: Thu Dec 24 2026 10:00 Arizona. Needs `npm run build` first (the dashboard bundle).
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..", "..", "..", "..");
const R = require(path.join(ROOT, "test", "applook-rep-rig.js"));
const OUT = __dirname;
const NOW = "2026-12-24T10:00:00";

const SCREENS = [
  ["01-animals", async (t) => {}],
  ["02-today", async (t) => { await t('[data-act="tab"][data-t="today"]'); }],
  ["03-animal", async (t) => { await t('[data-act="animal"][data-id="jade"]'); }],
  ["04-log", async (t) => { await t('[data-act="tab"][data-t="log"]'); }],
  ["05-money", async (t) => { await t('[data-act="tab"][data-t="money"]'); }],
  ["06-more", async (t) => { await t('[data-act="tab"][data-t="more"]'); }],
  ["06b-more-bottom", async (t, b, f) => { await t('[data-act="tab"][data-t="more"]'); await f.evaluate(() => scrollTo(0, 5000)); }],
  ["07-log-feeding", async (t, blur) => { await t('[data-act="animal"][data-id="pip"]'); await t('.fab'); await blur(); }],
];

async function main() {
  require("child_process").execFileSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { stdio: "ignore" });
  const data = await R.fixtures(new Date(NOW + "-07:00").getTime());
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "applook-rep-"));
  fs.mkdirSync(path.join(tmp, "dist"));
  fs.copyFileSync(path.join(ROOT, "dist/ha-animal-room-cards.js"), path.join(tmp, "dist/ha-animal-room-cards.js"));
  fs.writeFileSync(path.join(tmp, "dist/app-look.js"), R.bundle());
  const appBase = "file://" + path.join(ROOT, "apps/reptile/www") + "/";
  fs.writeFileSync(path.join(tmp, "index.html"), `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>:root{--header-height:56px}html,body{margin:0;background:#111;font-family:Roboto,system-ui,sans-serif}
.hdr{position:fixed;top:0;left:0;right:0;height:56px;display:flex;align-items:center;gap:20px;padding:0 16px;background:#101e24;color:#e1e1e1;font-size:20px;z-index:4;box-sizing:border-box}
.view{padding-top:56px}</style>
<script src="dist/ha-animal-room-cards.js"></script><script src="dist/app-look.js"></script></head>
<body><div class="hdr">☰ <span>Reptile Room</span></div><div class="view" id="view"></div></body></html>`);
  const browser = await chromium.launch();
  const page0 = async (w, h, url, prep) => {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, colorScheme: "dark", timezoneId: "America/Phoenix" });
    const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
    await page.clock.setFixedTime(new Date(NOW));
    if (prep) await prep(page);
    await page.goto(url); await page.waitForTimeout(400);
    return { ctx, page, errs };
  };
  const dash = async (w, h) => {
    const p = await page0(w, h, "file://" + path.join(tmp, "index.html"));
    await p.page.evaluate(([src, data, base]) => {
      const fakeHass = eval(`(${src})`);
      const H = (window.__H = fakeHass(data));
      const card = document.createElement("reptile-room-card");
      card.setConfig({ type: "custom:reptile-room-card", layout: "app", app_base: base });
      document.getElementById("view").appendChild(card);
      card.hass = H.hass;
    }, [R.fakeHass.toString(), data, appBase]);
    await p.page.waitForTimeout(900);
    const fr = () => p.page.frames().find((f) => f !== p.page.mainFrame());
    return { ...p, fr };
  };
  const app = async (w, h) => page0(w, h, "file://" + path.join(ROOT, "apps/reptile/www/index.html"), async (page) => {
    await page.addInitScript((d) => {
      if (localStorage.getItem("reptileroom/animals.json")) return;
      const L = { animals: "todo.reptiles", log: "todo.reptile_log", freezer: "todo.reptile_freezer", supplies: "todo.reptile_supplies", deleted: "todo.reptile_deleted" };
      for (const [k, eid] of Object.entries(L)) localStorage.setItem(`reptileroom/${k}.json`, JSON.stringify(d[eid] || []));
      localStorage.setItem("reptileroom/settings.json", JSON.stringify({ feedDay: 6, pro: true, hints: { first: 1 } }));
      window.__noLinkFile = true;
    }, data);
  });
  const shots = [];
  for (const [name, fn] of SCREENS) {
    for (const side of ["app", "dash"]) {
      const p = side === "app" ? await app(412, 915) : await dash(412, 915);
      const f = side === "app" ? p.page.mainFrame() : p.fr();
      const tap = async (s) => { await f.click(s); await p.page.waitForTimeout(300); };
      const blur = async () => { await f.evaluate(() => document.activeElement && document.activeElement.blur()); };
      await fn(tap, blur, f);
      await p.page.waitForTimeout(300);
      await f.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
      const file = path.join(OUT, `${side}-${name}.png`);
      await p.page.screenshot({ path: file });
      if (p.errs.length) console.log(side, name, "ERRORS", p.errs);
      await p.ctx.close(); console.log("wrote", path.relative(ROOT, file));
    }
    shots.push(name);
  }
  { const p = await dash(1280, 800); await p.page.screenshot({ path: path.join(OUT, "dash-wide-01-animals.png") }); if (p.errs.length) console.log("wide ERRORS", p.errs); await p.ctx.close(); console.log("wrote dash-wide-01-animals.png"); }
  // side by side: the app left, the dashboard right
  const ctx = await browser.newContext({ viewport: { width: 412 * 2 + 24, height: 915 + 40 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  for (const name of shots) {
    const img = (side) => "data:image/png;base64," + fs.readFileSync(path.join(OUT, `${side}-${name}.png`)).toString("base64");
    await page.setContent(`<body style="margin:0;background:#222;color:#ddd;font:14px system-ui"><div style="display:flex;gap:24px"><div><div style="height:40px;line-height:40px;padding-left:8px">Corkbark App</div><img src="${img("app")}"></div><div><div style="height:40px;line-height:40px;padding-left:8px">Dashboard (layout: app)</div><img src="${img("dash")}"></div></div></body>`);
    await page.screenshot({ path: path.join(OUT, `compare-${name}.png`) });
    console.log("wrote", `compare-${name}.png`);
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
