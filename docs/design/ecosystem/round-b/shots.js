// Round B of the app kit (AUDIT.md migration steps 6-9): the main list (List and Photo Cards, with and without photos),
// Today, Log, Money (with its chart), an Add sheet, an Edit sheet and More in Siphon, Corkbark and Leaflitter, booted with
// sample data at 412×915, deviceScaleFactor 2, a 32px status bar and a 24px gesture bar (test/kit-rig.js). One PNG per
// screen and app in a temp folder, then one side-by-side sheet per screen here (sheet-NN-<screen>.png, 256 colors).
//   node docs/design/ecosystem/round-b/shots.js [screen-key ...]
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { chromium } = require("playwright");
const R = require("../../../../test/kit-rig.js");
const OUT = process.env.SHOTS_OUT || __dirname, TMP = process.env.SHOTS_TMP || fs.mkdtempSync(path.join(os.tmpdir(), "round-b-"));
fs.mkdirSync(TMP, { recursive: true });
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const OPEN = { siphon: "[data-open]", corkbark: "[data-act=animal]", leaflitter: "[data-open]" };
const EDIT = { siphon: "#editbtn", corkbark: "[data-act=editanimal]", leaflitter: "#editbtn" };
const SCREENS = [["01-main-list", "Main List: List (With Photos)"], ["02-main-photos", "Main List: Photo Cards (With Photos)"], ["03-main-nophotos", "Main List: Photo Cards (No Photos)"], ["03b-main-list-nophotos", "Main List: List (No Photos)"], ["04-today", "Today"], ["05-log", "Log"], ["06-money", "Money"], ["07-money-chart", "Money: Chart And Breakdown"], ["08-add", "Add Sheet"], ["09-edit", "Edit Sheet"], ["10-more", "More"], ["11-log-sheet", "Log Sheet (A Bottom Sheet)"]];
const want = process.argv.slice(2);
const on = (k) => !want.length || want.some((w) => k.startsWith(w));
// a stand-in photo for every animal or colony (Corkbark and Leaflitter: there are no real ones in the repo), drawn on a
// canvas (a terrarium-like gradient, leaves and the animal's emoji) and put in the app's own photo store, as its 📷 button
// would. Siphon uses the owner's tank photos (scripts/store-shots.js).
async function addPhotos(h) {
  await h.page.evaluate(async (app) => {
    const draw = (emo, i) => { const c = document.createElement("canvas"); c.width = 640; c.height = 400; const g = c.getContext("2d");
      const hue = [[52, 84, 46], [92, 64, 40], [36, 70, 52]][i % 3], gr = g.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, `rgb(${hue.join(",")})`); gr.addColorStop(1, "rgb(20,16,10)"); g.fillStyle = gr; g.fillRect(0, 0, 640, 400);
      g.fillStyle = "rgba(120,170,90,.35)"; for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(40 + k * 70, 330 + (k % 2) * 20, 60, 22, -0.4 + k * 0.1, 0, 7); g.fill(); }
      g.fillStyle = "rgba(90,60,35,.8)"; g.fillRect(0, 352, 640, 48); g.font = "190px serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(emo, 320, 210); return c.toDataURL("image/jpeg", 0.85); };
    if (app === "corkbark") { const R = window.__reptile, E = ["🐍", "🦎", "🐸", "🐢"]; const G = { snake: "🐍", lizard: "🦎", amphibian: "🐸", turtle: "🐢" }; R.model.active.forEach((a, i) => { R.photos[a.id] = draw(G[a.group] || E[i % 4], i); }); R.render(); return; }
    const c = document.querySelector("isopod-room-card"), P = window.ARC.photos, E = ["🪨", "🍂", "🌿", "🪵"];
    const bins = c._model().bins.filter((b) => !b._d.archived);
    for (let i = 0; i < bins.length; i++) { const k = c._binKey && c._binKey(bins[i]); if (k) await P.add(k, draw(E[i % 4], i)); }
    P.rev = (P.rev || 0) + 1; c._render();
  }, h.app);
  await h.wait(900);
}
async function view(h, v) { await h.page.evaluate((v) => { const b = window.__deep(`[data-kview="${v}"]`).find(window.__vis); if (b && b.getAttribute("aria-pressed") !== "true") b.click(); }, v); await h.wait(600);
  await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); window.__deep(".k-toast").forEach((e) => { e.style.display = "none"; }); }); }
(async () => {
  const b = await chromium.launch();
  for (const app of R.APPS) {
    const shot = async (h, key) => { await h.wait(500); await h.page.screenshot({ path: path.join(TMP, `${key}-${app}.png`) }); };
    const top = (h) => h.page.evaluate(() => { window.scrollTo(0, 0); window.__deep(".apage, main, .iso-wrap, .scroller").forEach((e) => { e.scrollTop = 0; }); });
    let h = await R.open(b, app, { dpr: 2, photos: app === "siphon" });
    if (app !== "siphon" && (on("01") || on("02"))) await addPhotos(h);
    if (on("01")) { await view(h, "list"); await top(h); await shot(h, "01-main-list"); }
    if (on("02")) { await view(h, "cards"); await top(h); await shot(h, "02-main-photos"); await view(h, "list"); }
    if (on("04")) { await h.tab("today"); await shot(h, "04-today"); }
    if (on("05")) { await h.tab("log"); await shot(h, "05-log"); }
    if (on("06") || on("07")) { await h.tab("money"); await h.wait(400); if (on("06")) await shot(h, "06-money");
      if (on("07")) { await h.page.evaluate(() => { const e = window.__deep(".k-chart, .mchart, .chart, svg.bars").find(window.__vis); if (e) e.scrollIntoView({ block: "start" }); }); await shot(h, "07-money-chart"); } }
    if (on("10")) { await h.tab("more"); await shot(h, "10-more"); }
    if (on("11")) { await h.tab("main"); await h.click(".k-fab", 900); await shot(h, "11-log-sheet"); await h.page.keyboard.press("Escape"); await h.close(); h = await R.open(b, app, { dpr: 2 }); }
    if (on("08")) { await h.tab("main"); await h.click(ADD[app], 900); await shot(h, "08-add"); }
    await h.close();
    if (on("09")) { h = await R.open(b, app, { dpr: 2 }); await h.click(OPEN[app], 900); await h.click(EDIT[app], 900); await shot(h, "09-edit"); await h.close(); }
    if (on("03")) { h = await R.open(b, app, { dpr: 2 }); await view(h, "cards"); await top(h); await shot(h, "03-main-nophotos"); await view(h, "list"); await top(h); await shot(h, "03b-main-list-nophotos"); await h.close(); }
    if (h.errors.length) console.error(app, "page errors:", h.errors);
  }
  await b.close();
  const py = `
import sys, os
from PIL import Image, ImageDraw, ImageFont
tmp, out = sys.argv[1], sys.argv[2]
screens = [s.split("|") for s in sys.argv[3:]]
apps = ["siphon", "corkbark", "leaflitter"]; names = ["Siphon", "Corkbark", "Leaflitter"]
try: font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 34)
except Exception: font = ImageFont.load_default()
for key, title in screens:
    fs_ = [os.path.join(tmp, f"{key}-{a}.png") for a in apps]
    if not all(os.path.exists(f) for f in fs_): continue
    ims = [Image.open(f).convert("RGB") for f in fs_]
    w, h = ims[0].size; pad = 32; top = 120
    sheet = Image.new("RGB", (pad + 3 * (w + pad), top + h + pad), (27, 27, 29))
    d = ImageDraw.Draw(sheet)
    d.text((pad, 20), f"Round B: {title}", fill=(238, 238, 238), font=font)
    for i, im in enumerate(ims):
        x = pad + i * (w + pad)
        d.text((x, 70), names[i], fill=(200, 200, 200), font=font)
        sheet.paste(im, (x, top))
    sheet = sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT).convert("P")
    sheet.save(os.path.join(out, f"sheet-{key}.png"), optimize=True)
    print("wrote", f"sheet-{key}.png")
`;
  const r = cp.spawnSync("python3", ["-c", py, TMP, OUT, ...SCREENS.filter(([k]) => on(k)).map(([k, t]) => `${k}|${t}`)], { encoding: "utf8" });
  process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || "");
  console.log("single shots in " + TMP);
})().catch((e) => { console.error(e); process.exit(1); });
