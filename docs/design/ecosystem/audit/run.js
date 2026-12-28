// The full look audit of Siphon, Corkbark and Leaflitter (owner-approved, after round C). Reads the crawl (test/audit-rig.js:
// every screen reached by tapping through each app, saved as crawl-<app>.json here), then:
//   screens.json / screens.md  every screen, the taps that reach it (what test3549 opens again)
//   mismatches.md              screens paired by job across the apps and what each scan found (non-kit buttons, headings,
//                              sheets, UI emoji), screen by screen
//   group-NN-<key>.png         one side-by-side picture per matched group (412×915 each, 256 colors), summary.png all of them
//   node docs/design/ecosystem/audit/run.js [--crawl] [--no-shots]
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const { chromium } = require("playwright");
const A = require("../../../../test/audit-rig.js"), R = A.R;
const DIR = __dirname, TMP = fs.mkdtempSync(path.join(os.tmpdir(), "audit-"));
const APPS = R.APPS, NAMES = { siphon: "Siphon", corkbark: "Corkbark", leaflitter: "Leaflitter" };
// a screen's job, from its title (the first match wins); a job no other app has is listed alone
const GROUPS = [
  ["main", "Main List", /^(Siphon|Corkbark|Leaflitter|Tanks|Animals|Colonies)(: \w+)?$/], ["today", "Today", /^Today$/], ["log", "Log", /^Log$/], ["money", "Money", /^Money$/], ["more", "More", /^More$/],
  ["menu", "The ⋮ Sheet", /^(More Options|Colony Tools)$/], ["search", "Search", /^Search/], ["add", "Add Sheet", /^Add (A Tank|An Animal|A Colony)$/],
  ["edit", "Edit Sheet", /^Edit (?!.*·)(?!Entry)/], ["logsheet", "The Log Sheet", /^(What Happened\?|Log For |Log Something)/], ["editlog", "Edit A Log Entry", /^Edit .*·|^Edit Entry/],
  ["purchase", "Log A Purchase", /Purchase$/], ["sale", "Log A Sale", /Sale( Or Trade)?$/], ["guide", "Species / Care Guide", /Guide$/], ["supplies", "Supplies", /^Supplies/],
  ["breeding", "Breeding", /^Breeding/], ["sitter", "Pet Sitter Sheet", /Sitter/], ["backup", "Backup", /Backup|Phone Data/], ["reminders", "Reminders", /Reminder/],
  ["maint", "Maintenance Days", /Maintenance/], ["whatsnew", "What's New", /What's New/], ["export", "Export", /^Export/], ["settings", "Settings", /^Settings$/],
  ["pro", "Pro", /Pro\b/], ["photo", "Add A Photo", /Photo/], ["calc", "Calculators", /Calculator/], ["away", "Away Dates", /Away/], ["sales", "Sales Log", /Sales Log/],
];
const groupOf = (t0) => { const t = String(t0).replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, ""); return (GROUPS.find(([, , re]) => re.test(t)) || [null])[0]; };
// the taps of a crawled screen: its root, then each tap's words ("root → first → second"; a tap's words may hold " → ")
function stepsOf(it, all) {
  const rest = it.path === it.root ? "" : it.path.slice(it.root.length + 3);
  if (!rest) return [it.root];
  const firsts = all.filter((x) => x.root === it.root && x.path !== x.root).map((x) => x.path.slice(it.root.length + 3)).filter((p) => rest.startsWith(p + " → "));
  const f = firsts.sort((a, b) => b.length - a.length)[0];
  return f ? [it.root, f, rest.slice(f.length + 3)] : [it.root, rest];
}
(async () => {
  const b = await chromium.launch();
  const crawl = {};
  for (const app of APPS) {
    const f = path.join(DIR, `crawl-${app}.json`);
    if (process.argv.includes("--crawl") || !fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(await A.crawl(b, app, { log: console.log }), null, 1));
    crawl[app] = JSON.parse(fs.readFileSync(f, "utf8"));
  }
  const screens = [];
  for (const app of APPS) for (const it of crawl[app]) screens.push({ app, n: it.n, title: it.title, kind: it.dialog ? "sheet" : "page", group: groupOf(it.title), steps: stepsOf(it, crawl[app]) });
  // the same taps reaching another entry's copy of a screen (each log row's Edit Entry, each schedule's Change): a variant
  // of the first, listed but not opened again (taps by their words can't tell those buttons apart)
  { const first = new Map(); for (const s of screens) { const k = `${s.app}|${s.steps.join(" → ")}`; if (first.has(k)) s.variantOf = first.get(k).n; else first.set(k, s); } }
  // the scan again, now (after the fixes), and a picture of each screen
  const shots = !process.argv.includes("--no-shots");
  await Promise.all(APPS.map(async (app) => { for (const s of screens.filter((x) => x.app === app)) {
    if (s.variantOf) { s.reached = true; s.find = { btn: [], emoji: [], head: [], sheet: [] }; continue; }
    const h = await R.open(b, app, { photos: false });
    try { s.reached = await A.replay(h, app, s.steps); const sc = await A.scan(h); s.now = sc.title; s.find = sc.find; if (shots) { await h.page.evaluate(() => { const t = document.getElementById("toast"); if (t) t.classList.add("hidden"); window.__deep(".k-toast").forEach((e) => { e.style.display = "none"; }); }); await h.page.screenshot({ path: path.join(TMP, `${app}-${s.n}.png`) }); } }
    catch (e) { s.reached = false; s.err = e.message; }
    await h.close(); const nf = Object.values(s.find || {}).flat().length; console.log(app, s.n, s.title, s.reached ? "" : "NOT REACHED", nf ? JSON.stringify(s.find) : "");
  } }));
  fs.writeFileSync(path.join(DIR, "scan.json"), JSON.stringify(screens, null, 1));
  await b.close();
  fs.writeFileSync(path.join(DIR, "screens.json"), JSON.stringify(screens.map(({ app, n, title, kind, group, steps, variantOf }) => ({ app, n, title, kind, group, steps, ...(variantOf ? { variantOf } : {}) })), null, 1));
  const md = ["# Every Screen Reached", "", `The look audit's crawl (test/audit-rig.js), ${new Date().toISOString().slice(0, 10)}: every page, sheet and pop-up a tap reaches from the five tabs, the ⋮ sheet, the detail page and each of its tabs, the tank menu, the Log sheet, Add and Search, and one tap further from More, the ⋮ sheet and Money. Taps that delete, share, buy or leave the app are never made. test3549 opens each again from its taps. ${screens.length} screens.`, ""];
  for (const app of APPS) { const L = screens.filter((s) => s.app === app); md.push(`## ${NAMES[app]} (${L.length})`, "", "| # | Screen | Kind | Group | Taps |", "|---|---|---|---|---|"); for (const s of L) md.push(`| ${s.n} | ${s.title.replace(/\|/g, "/")} | ${s.kind}${s.variantOf ? ` (a variant of #${s.variantOf})` : ""} | ${s.group || "(its own)"} | ${s.steps.join(" → ").replace(/\|/g, "/")} |`); md.push(""); }
  fs.writeFileSync(path.join(DIR, "screens.md"), md.join("\n"));
  // matched groups: the first screen of each app in the group
  const groups = GROUPS.map(([k, t]) => ({ k, t, by: Object.fromEntries(APPS.map((a) => [a, screens.find((s) => s.app === a && s.group === k)])) })).filter((g) => Object.values(g.by).filter(Boolean).length >= 1);
  const mm = ["# Mismatches", "", "Each matched group (the same job in each app) and, per screen, what the scan found on top: buttons without a kit class (`btn`), app headings without `.k-sect` (`head`), sheets or dialogs not the kit's (`sheet`), and UI emoji where the kit has a line icon (`emoji`). Items' own emoji (animals, colonies) aren't counted. What was found and fixed is in the report; what's left, and why, is at the end.", ""];
  let left = 0;
  for (const g of groups) { mm.push(`## ${g.t}`, ""); for (const a of APPS) { const s = g.by[a]; if (!s) { mm.push(`- ${NAMES[a]}: no counterpart`); continue; } const f = s.find || {}, n = Object.values(f).reduce((x, v) => x + v.length, 0); left += n; mm.push(`- ${NAMES[a]} #${s.n} ${s.title}: ${n ? Object.entries(f).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.slice(0, 6).join("; ")}`).join(" · ") : "all kit"}`); } mm.push(""); }
  mm.push("## Screens With No Counterpart", ""); for (const s of screens.filter((x) => !x.group)) { const n = Object.values(s.find || {}).reduce((x, v) => x + v.length, 0); left += n; mm.push(`- ${NAMES[s.app]} #${s.n} ${s.title}: ${n ? Object.entries(s.find).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.slice(0, 6).join("; ")}`).join(" · ") : "all kit"}`); }
  mm.push("", `Findings left: ${left}.`, "");
  const extra = path.join(DIR, "left-different.md"); if (fs.existsSync(extra)) mm.push(fs.readFileSync(extra, "utf8"));
  fs.writeFileSync(path.join(DIR, "mismatches.md"), mm.join("\n"));
  if (!shots) return;
  const plan = groups.map((g, i) => [`group-${String(i + 1).padStart(2, "0")}-${g.k}`, g.t, ...APPS.map((a) => (g.by[a] ? path.join(TMP, `${a}-${g.by[a].n}.png`) : "-"))].join("|"));
  const py = `
import sys, os
from PIL import Image, ImageDraw, ImageFont
out = sys.argv[1]; plans = [p.split("|") for p in sys.argv[2:]]
names = ["Siphon", "Corkbark", "Leaflitter"]
try: font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
except Exception: font = ImageFont.load_default()
thumbs = []
for key, title, *fs_ in plans:
    w, h = 412, 915; pad = 16; top = 70
    sheet = Image.new("RGB", (pad + 3 * (w + pad), top + h + pad), (27, 27, 29)); d = ImageDraw.Draw(sheet)
    d.text((pad, 10), "Look Audit: " + title, fill=(238, 238, 238), font=font)
    for i, f in enumerate(fs_):
        x = pad + i * (w + pad); d.text((x, 40), names[i], fill=(200, 200, 200), font=font)
        if f != "-" and os.path.exists(f): sheet.paste(Image.open(f).convert("RGB").resize((w, h)), (x, top))
        else: d.text((x + 20, top + 40), "No Counterpart", fill=(150, 150, 150), font=font)
    thumbs.append(sheet.copy())
    sheet.quantize(colors=256, method=Image.Quantize.MEDIANCUT).convert("P").save(os.path.join(out, key + ".png"), optimize=True)
cols = 4; tw = 640; th = int(thumbs[0].size[1] * tw / thumbs[0].size[0]) if thumbs else 0
rows = (len(thumbs) + cols - 1) // cols
summ = Image.new("RGB", (cols * (tw + 8) + 8, rows * (th + 8) + 8), (18, 18, 20))
for i, t in enumerate(thumbs): summ.paste(t.resize((tw, th)), (8 + (i % cols) * (tw + 8), 8 + (i // cols) * (th + 8)))
summ.quantize(colors=256, method=Image.Quantize.MEDIANCUT).convert("P").save(os.path.join(out, "summary.png"), optimize=True)
print("wrote", len(thumbs), "groups and summary.png")
`;
  for (const f of fs.readdirSync(DIR)) if (/^group-\d+-.*\.png$/.test(f)) fs.unlinkSync(path.join(DIR, f));
  const r = cp.spawnSync("python3", ["-c", py, DIR, ...plan], { encoding: "utf8" }); process.stdout.write(r.stdout || ""); process.stderr.write(r.stderr || "");
  console.log("single shots in " + TMP);
})().catch((e) => { console.error(e); process.exit(1); });
