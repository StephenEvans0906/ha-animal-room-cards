// First Five Minutes: drives a brand-new install of the app (browser rig, test/rig) through the three first-run paths and
// counts taps, typed characters and screens, with a screenshot of every step. Used for docs/launch/first-five.md.
//   node scripts/first-five.js [label] [--scale 130] [--size 360x640]
// label: the folder under docs/launch/first-five/ (default "after"). Refresh the rig's card copy first:
//   node app/scripts/copy-card.js
// A select box counts as 2 taps (open, choose), as on Android. Time is modeled, not timed: 1.5 s a tap, 0.35 s a typed
// character, 2.5 s to read each new screen (the emulator run in .github/workflows/first-five.yml times the real APK).
const path = require("path"), fs = require("fs");
const { start } = require("../test/rig/lib.js");
const args = process.argv.slice(2);
const label = args.find((a) => !a.startsWith("--") && !/^\d/.test(a)) || "after";
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const scale = +opt("--scale", 100), [W, H] = opt("--size", "360x640").split("x").map(Number);
const OUT = path.join(__dirname, "..", "docs", "launch", "first-five", label + (scale !== 100 ? `-font${scale}` : ""));
const CSV = path.join(__dirname, "..", "test", "fixtures", "import", "google-sheets-export.csv");
const shotsOnly = scale !== 100; // big-font runs: screenshots and layout problems only

async function run(name, fn) {
  const h = await start({ width: W, height: H });
  const { page } = h;
  if (scale !== 100) await page.addStyleTag({ content: `html{-webkit-text-size-adjust:${scale}%;text-size-adjust:${scale}%}` });
  await h.wait(700);
  const m = { taps: 0, chars: 0, screens: 1, steps: [], layout: [] };
  let n = 0;
  const snap = async (what) => {
    n++; const file = `${name}-${String(n).padStart(2, "0")}-${what}.jpg`;
    await page.screenshot({ path: path.join(OUT, file), type: "jpeg", quality: 78 });
    m.layout.push(...(await h.layout(`${name} ${what}`)));
    m.steps.push({ what, file, taps: m.taps, chars: m.chars });
  };
  const ctx = {
    h, page, snap,
    tap: async (sel, { screen = false, select = null } = {}) => {
      const loc = typeof sel === "string" ? h.R(sel).first() : sel;
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      if (select != null) { await loc.selectOption(select); m.taps += 2; } else { await loc.click(); m.taps += 1; }
      if (screen) m.screens++;
      await h.wait(350);
    },
    type: async (sel, text) => { const loc = typeof sel === "string" ? h.R(sel).first() : sel; await loc.click(); m.taps += 1; await loc.fill(text); m.chars += text.length; await h.wait(150); },
    has: async (sel) => (await h.R(sel).count()) > 0 && (await h.R(sel).first().isVisible().catch(() => false)),
    appTap: async (sel, o = {}) => { await page.click(sel); m.taps += 1; if (o.screen) m.screens++; await h.wait(350); },
    tipsOpen: () => page.evaluate(() => !document.getElementById("tips").classList.contains("hidden")),
    m,
  };
  await snap("start");
  await fn(ctx);
  m.errors = h.errors;
  m.seconds = Math.round(m.taps * 1.5 + m.chars * 0.35 + m.screens * 2.5);
  await h.browser.close();
  return m;
}

// A. install → a first tank of your own with fish in it → the first water change logged
async function pathA(c) {
  const { tap, type, has, snap } = c;
  await tap("#guidestart", { screen: true }); await snap("name");
  await type("#gd_name", "Living Room"); await tap("#gdnext", { screen: true }); await snap("what-lives");
  await tap('[data-gdkind="community"]');
  if (await has('[data-gdpick="neon-tetra"]')) { await tap('[data-gdpick="neon-tetra"]'); }
  else { await type("#gd_spq", "neon"); await tap('[data-gdsp="neon-tetra"]'); }
  let counted = false;
  if (await has('[data-gdcnt="neon-tetra"]')) { await type('[data-gdcnt="neon-tetra"]', "10"); counted = true; }
  await snap("fish-picked");
  await tap("#gdnext", { screen: true }); await snap("size");
  await tap('[data-gdvol="20"]'); await tap("#gdnext", { screen: true }); await c.h.wait(500); await snap("ready");
  await tap("#gddone", { screen: true }); await c.h.wait(500); await snap("tour-1");
  // the tour's first stop is the 💧 30% Water Change button: tapping the real button logs it (the new tour moves on by itself)
  await tap('[data-wc="30"]'); await c.h.wait(700); await snap("first-wc");
  // (the first-entry moment closes by itself: no tap)
  for (let i = 0; i < 4 && (await has("#coachnext")); i++) { await tap("#coachnext"); }
  if (await c.tipsOpen()) await c.appTap("#tipskip");
  await snap("tank");
  if (!counted) {
    // the older setup left the fish "Not Counted": Log Something → Added → How Many → Log
    await tap("#ev", { select: "added" }); await c.h.wait(200);
    if (await has("#f_what_sel")) await tap("#f_what_sel", { select: "Neon Tetra" });
    await type("#f_count", "10"); await tap("#logbtn"); await c.h.wait(500); await snap("counted");
  }
}
// B. install → import from another app (a spreadsheet export); Android's file picker counts as 2 taps
async function pathB(c) {
  const { tap, snap, page } = c;
  await tap("#importbtn", { screen: true }); await snap("phone-data");
  c.m.taps += 3; c.m.screens++; // Choose A File, then Android's picker: Downloads, the file
  await page.setInputFiles("#sheetfile", CSV); await c.h.wait(900); await snap("match-columns");
  await c.appTap("#si_check", { screen: true }); await c.h.wait(500); await snap("check");
  await c.appTap("#si_go"); await c.h.wait(1200); await snap("imported");
  const onTanks = await page.evaluate(() => !document.getElementById("cardview").classList.contains("hidden"));
  if (!onTanks) { await c.appTap("#back", { screen: true }); await snap("tanks"); }
  if (await c.tipsOpen()) { await snap("tips"); await c.appTap("#tipskip"); }
}
// C. install → look at the sample → remove it
async function pathC(c) {
  const { tap, snap, has } = c;
  await tap("#sampletank"); await c.h.wait(800); await snap("sample-added");
  await tap("[data-open]", { screen: true }); await c.h.wait(400); await snap("sample-open");
  await tap("#close"); await c.h.wait(900);
  if (await c.tipsOpen()) { await snap("tips"); await c.appTap("#tipskip"); }
  await snap("back-on-list");
  await tap("#removesample"); await c.h.wait(800); await snap("removed");
  if (!(await has("#guidestart"))) throw new Error("no welcome after removing the sample");
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(OUT)) if (/\.(png|jpg)$/.test(f)) fs.unlinkSync(path.join(OUT, f));
  const res = {};
  for (const [k, fn] of [["A", pathA], ["B", pathB], ["C", pathC]]) {
    try { res[k] = await run(k, fn); } catch (e) { res[k] = { error: String(e && e.stack || e) }; }
  }
  const sum = Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.error ? { error: v.error } : { taps: v.taps, chars: v.chars, screens: v.screens, seconds: v.seconds, layout: [...new Set(v.layout)], errors: v.errors }]));
  if (shotsOnly) for (const v of Object.values(sum)) { delete v.taps; delete v.chars; delete v.seconds; delete v.screens; }
  fs.writeFileSync(path.join(OUT, "numbers.json"), JSON.stringify(sum, null, 2) + "\n");
  console.log(JSON.stringify(sum, null, 2));
})();
