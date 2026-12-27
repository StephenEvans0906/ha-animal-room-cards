// Round A of the app kit (AUDIT.md migration steps 1-5): the main list, Today, Log, Money, a toast and a toast over a
// sheet in Siphon, Corkbark and Leaflitter, booted with sample data at 412×915, deviceScaleFactor 2, with a 32px status
// bar and a 24px gesture bar (test/kit-rig.js). Writes one PNG per screen and app into a temp folder, then one
// side-by-side sheet per screen here (sheet-NN-<screen>.png; scripts below, reduced to 256 colors with Pillow).
//   node docs/design/ecosystem/round-a/shots.js
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { chromium } = require("playwright");
const R = require("../../../../test/kit-rig.js");
const OUT = __dirname, TMP = fs.mkdtempSync(path.join(os.tmpdir(), "round-a-"));
const ADD = { siphon: "#addtankbtn", corkbark: "[data-act=addanimal]", leaflitter: "#addbtn" };
const TOAST = { siphon: "✅ Logged: Guppy Tank · 30% Water Change", corkbark: "✅ Saved: Sample: Noodle · Fed · Small Rat", leaflitter: "✅ Logged: Rubber Ducky · Misted + Fed" };
const SCREENS = [["01-main", "Main List"], ["02-today", "Today"], ["03-log", "Log"], ["04-money", "Money"], ["05-toast", "Toast"], ["06-toast-sheet", "Toast Over A Sheet"]];
(async () => {
  const b = await chromium.launch();
  for (const app of R.APPS) {
    const shot = async (h, key) => { await h.wait(500); await h.page.screenshot({ path: path.join(TMP, `${key}-${app}.png`) }); };
    let h = await R.open(b, app, { dpr: 2 });
    await shot(h, "01-main");
    await h.tab("today"); await shot(h, "02-today");
    await h.tab("log"); await shot(h, "03-log");
    await h.tab("money"); await h.wait(400); await shot(h, "04-money");
    await h.tab("main"); await h.page.evaluate(() => window.scrollTo(0, 0));
    await h.toast(TOAST[app], true); await shot(h, "05-toast");
    await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); });
    await h.click(ADD[app], 900); await h.toast(TOAST[app], true); await shot(h, "06-toast-sheet");
    if (h.errors.length) console.error(app, "page errors:", h.errors);
    await h.close();
  }
  await b.close();
  // the sheets: three phones across, a caption over each (Pillow)
  const py = `
import sys, os
from PIL import Image, ImageDraw, ImageFont
tmp, out = sys.argv[1], sys.argv[2]
screens = [s.split("|") for s in sys.argv[3:]]
apps = ["siphon", "corkbark", "leaflitter"]; names = ["Siphon", "Corkbark", "Leaflitter"]
try: font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 34)
except Exception: font = ImageFont.load_default()
for key, title in screens:
    ims = [Image.open(os.path.join(tmp, f"{key}-{a}.png")).convert("RGB") for a in apps]
    w, h = ims[0].size; pad = 32; top = 120
    sheet = Image.new("RGB", (pad + 3 * (w + pad), top + h + pad), (27, 27, 29))
    d = ImageDraw.Draw(sheet)
    d.text((pad, 20), f"Round A: {title}", fill=(238, 238, 238), font=font)
    for i, im in enumerate(ims):
        x = pad + i * (w + pad)
        d.text((x, 70), names[i], fill=(200, 200, 200), font=font)
        sheet.paste(im, (x, top))
    sheet = sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT).convert("P")
    sheet.save(os.path.join(out, f"sheet-{key}.png"), optimize=True)
    print("wrote", f"sheet-{key}.png")
`;
  const r = cp.spawnSync("python3", ["-c", py, TMP, OUT, ...SCREENS.map(([k, t]) => `${k}|${t}`)], { encoding: "utf8" });
  process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || "");
  console.log("single shots in " + TMP);
})().catch((e) => { console.error(e); process.exit(1); });
