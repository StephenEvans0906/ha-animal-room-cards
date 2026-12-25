// Store build and dashboard (test1447): Corkbark's store cut (scripts/roomapp-store.js) is clean with the Vet Sheet's
// files in it (www/rvet.js, and www/journal.js copied by configure.js from cards/journal.js), the cut app still opens a
// Vet Sheet and makes its PDF; nothing of this lives in the dashboard bundle (the Home Assistant card is unchanged:
// test510 checks its screens), and journal.js itself is Siphon's, unchanged (Corkbark only renames the PDF's Creator).
const assert = require("assert");
const fs = require("fs"), path = require("path"), os = require("os");
const { JSDOM } = require("jsdom");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
require("child_process").execFileSync(process.execPath, [path.join(ROOT, "apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const www = fs.mkdtempSync(path.join(os.tmpdir(), "cork-vet-"));
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), www, { recursive: true });
  fs.rmSync(path.join(www, "link.js"), { force: true });
  assert.ok(fs.existsSync(path.join(www, "journal.js")) && fs.existsSync(path.join(www, "rvet.js")), "configure.js copied journal.js");
  assert.strictEqual(fs.readFileSync(path.join(www, "journal.js"), "utf8"), fs.readFileSync(path.join(ROOT, "cards/journal.js"), "utf8"), "the same journal.js as Siphon's");
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "apps/reptile/app.config.json"), "utf8"));
  const files = R.files(www).map((f) => path.basename(f));
  assert.ok(files.includes("rvet.js") && files.includes("journal.js"));
  for (const f of R.files(www)) fs.writeFileSync(f, R.strip(fs.readFileSync(f, "utf8")));
  const problems = R.check(www, { name: cfg.appName, id: cfg.appId });
  assert.deepStrictEqual(problems, [], "the store cut is clean: " + JSON.stringify(problems));
  // the cut app: boots, a Vet Sheet opens (its two files loaded from the cut folder) and makes a PDF
  const html = fs.readFileSync(path.join(www, "index.html"), "utf8");
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.localStorage.setItem("reptileroom/animals.json", JSON.stringify([{ uid: "a", summary: "Noodle", description: JSON.stringify({ id: "noodle", species: "Ball Python", feedDays: 7, bulbs: [{ id: "b", kind: "uvb", type: "t5", installed: "2026-06-01" }] }) }]));
  w.__now = () => Date.parse("2026-12-24T15:00:00"); w.__noDownload = true; w.__reptileManualStart = true; w.scrollTo = () => {};
  w.fetch = async (u) => (String(u).includes("build.json") ? { ok: true, json: async () => ({ number: 50, store: "play", proForAll: true }) } : { ok: false });
  w.__vetLoader = async () => { w.eval(fs.readFileSync(path.join(www, "journal.js"), "utf8")); w.eval(fs.readFileSync(path.join(www, "rvet.js"), "utf8")); };
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) w.eval(fs.readFileSync(path.join(www, f), "utf8"));
  await w.__reptileStart(); await sleep(60);
  const $ = (s) => w.document.querySelector(s), click = async (s) => { $(s).click(); await sleep(40); };
  await click('[data-act="animal"][data-id="noodle"]');
  assert.ok(/T5 HO UVB/.test($("main").textContent));
  await click('[data-act="atab"][data-t="details"]'); await click('[data-act="vetopen"]'); await sleep(40);
  assert.ok($(".vetprev svg"), "the Vet Sheet opens in a store build");
  await click('[data-act="vetpdf"]'); await sleep(40);
  assert.ok(Buffer.from(w.__lastDownload.base64, "base64").toString("latin1").startsWith("%PDF"));
  assert.ok(!/Home Assistant|Test Build/i.test(w.document.body.textContent));
  // the dashboard bundle has none of it; Siphon's journal.js writes its own Creator as before
  const dist = fs.readFileSync(path.join(ROOT, "dist/ha-animal-room-cards.js"), "utf8");
  for (const s of ["CorkbarkVet", "Questions For The Vet", "brumOf", "bulbsOf", "BULB_TYPES"]) assert.ok(!dist.includes(s), `not in the dashboard bundle: ${s}`);
  assert.ok(fs.readFileSync(path.join(ROOT, "cards/journal.js"), "utf8").includes("/Creator (Siphon) /Producer (Siphon Tank Journal)"), "rvet.js's Creator swap still finds journal.js's text");
  // Corkbark's own APK build is started by a change to journal.js too
  assert.ok(/"cards\/journal\.js"/.test(fs.readFileSync(path.join(ROOT, ".github/workflows/reptile-apk.yml"), "utf8")));
  fs.rmSync(www, { recursive: true, force: true });
  console.log("test1447 ok: the store cut is clean with the Vet Sheet, it works there, the dashboard bundle has none of it");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
