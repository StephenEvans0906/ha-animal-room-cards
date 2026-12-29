// Pet Sitter Sheet (test1457): the Home Assistant dashboard bundle carries none of it (the sheet is app-only; test510
// checks every dashboard screen is unchanged), the shared core and the PDF writer show no word a store build forbids, and
// Corkbark's and Leaflitter's store builds carry the sheet and still pass scripts/roomapp-store.js.
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const ROOT = path.join(__dirname, "..");
const R = require("../scripts/roomapp-store.js");
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");

// 1. the dashboard bundle and its lazy chunks: no sitter code or words
// (dist/app-look.js is left out: the add-on that draws the apps' own screens on the dashboard, Corkbark's sitter sheet included)
for (const f of fs.readdirSync(path.join(ROOT, "dist")).filter((f) => f.endsWith(".js") && f !== "app-look.js")) {
  const t = read(`dist/${f}`);
  check(!/SitterSheet|Pet Sitter Sheet|sitter-siphon/.test(t), `dist/${f}: no Pet Sitter Sheet`);
}
// 2. no forbidden store words in the shared files a store build copies
for (const f of ["app/www/sitter.js", "cards/journal.js"]) {
  const bad = R.literals(read(f)).filter((w) => R.FORBIDDEN.some(([re]) => re.test(w)));
  check(!bad.length, `${f}: no store-forbidden words${bad.length ? `: ${bad.slice(0, 3).join(" | ")}` : ""}`);
}
// 3. Leaflitter store build (its build.js as roomapps-play.yml runs it) carries the sheet and passes
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "sitter-store-"));
try {
  const leaf = path.join(tmp, "leaflitter");
  const b = cp.spawnSync(process.execPath, [path.join(ROOT, "apps/isopod/scripts/build.js")], { encoding: "utf8", env: { ...process.env, ISO_RELEASE: "1", ISO_WWW: leaf } });
  check(b.status === 0, "Leaflitter store build runs" + (b.status ? `: ${b.stderr}` : ""));
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  const html = fs.readFileSync(path.join(leaf, "index.html"), "utf8");
  const libs = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  check(libs.some((s) => /sitter\.js$/.test(s)) && libs.some((s) => /journal\.js$/.test(s)), "Leaflitter loads sitter.js and journal.js");
  check(libs.every((s) => fs.existsSync(path.join(leaf, s)) || s === "link.js"), "every script Leaflitter loads is in its store build");
  const rl = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), leaf, "--name", cfg.appName, "--id", cfg.appId], { encoding: "utf8" });
  check(rl.status === 0, "Leaflitter store build passes with the sheet" + (rl.status ? `: ${rl.stderr}` : ""));
  // 4. Corkbark: the committed www plus what configure.js copies in, as a store build
  const cork = path.join(tmp, "corkbark");
  fs.cpSync(path.join(ROOT, "apps/reptile/www"), cork, { recursive: true });
  fs.rmSync(path.join(cork, "link.js"), { force: true });
  const cfgSrc = read("apps/reptile/scripts/configure.js");
  const copies = [["app/www/reptilelogic.js", "reptilelogic.js"], ["app/www/sitter.js", "sitter.js"], ["cards/journal.js", "journal.js"]];
  for (const [from, to] of copies) if (!fs.existsSync(path.join(cork, to))) fs.copyFileSync(path.join(ROOT, from), path.join(cork, to));
  fs.writeFileSync(path.join(cork, "build.json"), JSON.stringify({ number: 41, commit: "abc1234", date: "2026-12-25", store: "play", proForAll: false }));
  const chtml = fs.readFileSync(path.join(cork, "index.html"), "utf8");
  const clibs = [...chtml.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  check(clibs.some((s) => /sitter\.js$/.test(s)) && clibs.some((s) => /journal\.js$/.test(s)), "Corkbark loads sitter.js and journal.js");
  check(/sitter\.js/.test(cfgSrc) || fs.existsSync(path.join(ROOT, "apps/reptile/www/sitter.js")), "Corkbark's build gets sitter.js (configure.js copies it, or it is committed)");
  const ccfg = JSON.parse(read("apps/reptile/app.config.json"));
  const rc = cp.spawnSync(process.execPath, [path.join(ROOT, "scripts/roomapp-store.js"), cork, "--name", ccfg.appName, "--id", ccfg.appId], { encoding: "utf8" });
  check(rc.status === 0, "Corkbark store build passes with the sheet" + (rc.status ? `: ${rc.stderr}` : ""));
} finally { fs.rmSync(tmp, { recursive: true, force: true }); }
// 5. Siphon loads it (app only)
const sh = read("app/www/index.html");
check(/<script src="sitter\.js"><\/script>/.test(sh) && /card\/journal\.js/.test(sh), "Siphon loads sitter.js beside card/journal.js");
if (failed) { console.log(`test1457: ${failed} failed`); throw new Error(`test1457 failed (${failed})`); }
console.log("test1457 ok");
