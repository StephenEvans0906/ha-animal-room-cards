// Z4 shared checks: record diffs, what the app shows (every tank popup + Money), prompts with no answer, Import File.
const L = require("./lib");
const { click, tick, say, P, J, text } = L;
const problems = [];
const flag = (label, s) => { problems.push(`${label}: ${s}`); say(`  >>> ${label}: ${s}`); };

const listsOf = (files) => { const o = {}; for (const n of ["tanks", "log", "supplies", "deleted"]) o[n] = P(files[`fishroom/${n}.json`] || "[]"); return o; };
const recs = (lists) => { const o = {}; for (const [n, arr] of Object.entries(lists)) for (const it of arr) { const d = P(it.description || "{}"); o[`${n}:${d.id || it.summary}`] = { summary: it.summary, d }; } return o; };
// fields a newer build may add or restamp without changing the user's data
const IGN = new Set(["updated", "v"]);
function recDiff(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!(k in b)) { out.push(`removed ${k} (${a[k].summary})`); continue; }
    if (!(k in a)) { out.push(`added ${k} (${b[k].summary})`); continue; }
    if (a[k].summary !== b[k].summary) out.push(`renamed ${k}: ${a[k].summary} -> ${b[k].summary}`);
    for (const f of new Set([...Object.keys(a[k].d), ...Object.keys(b[k].d)])) if (!IGN.has(f) && J(a[k].d[f]) !== J(b[k].d[f])) out.push(`${k} .${f}: ${J(a[k].d[f])?.slice(0, 200)} -> ${J(b[k].d[f])?.slice(0, 200)}`);
  }
  return out;
}
const moneyOf = (s) => (s.match(/[−-]?\$[\d,]+\.\d\d/g) || []).join(" ");

// what the app shows: every tank popup (archived too) and the Money popup; the numbers from the card's own model
async function inspect(h, tag) {
  const out = { tanks: {}, money: "", errors: [] };
  const close = async () => { for (let i = 0; i < 3 && h.$("close"); i++) { click(h, "close"); await tick(30); } };
  await close();
  const names = [...new Set([...h.R().querySelectorAll("[data-open]")].map((b) => text(b)))];
  for (const b0 of [...h.R().querySelectorAll("[data-open]")].map((b) => b.dataset.open)) {
    const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.dataset.open === b0); if (!b) continue;
    const t0 = h.toasts.length, e0 = h.errors.length; b.click(); await tick(120);
    const m = h.R().querySelector(".modal"); const mt = text(m);
    const name = text(h.R().querySelector(".mtitle")) || b0;
    out.tanks[name] = { cant: /Can't Show This One/.test(mt), review: h.$("plreview") ? text(h.$("plreview")) : "", thumbs: [...h.R().querySelectorAll("[data-thumb]")].map((e) => `${e.dataset.thumb.split(":")[0]}:${e.querySelector("img") ? "img" : "empty"}`).join(" "), toasts: h.toasts.slice(t0), errors: h.errors.slice(e0), status: text(h.R().querySelector(".modal .status, .modal .stat"))?.slice(0, 120) };
    if (out.tanks[name].cant) flag("BROKEN", `${tag}: tank popup ${name} shows "Can't Show This One"`);
    if (out.tanks[name].errors.length) flag("BROKEN", `${tag}: error opening ${name}: ${out.tanks[name].errors.join(" | ")}`);
    await close();
  }
  if (h.$("moneyopen")) { h.$("moneyopen").click(); await tick(120); out.money = moneyOf(text(h.R().querySelector(".modal"))); await close(); }
  const c = h.card();
  out.numbers = {}; for (const t of c._model().tanks) for (const r of t.livestock || []) out.numbers[`${t.name} / ${r.name}`] = r.count;
  out.tileText = [...h.R().querySelectorAll("[data-open]")].map((b) => text(b).slice(0, 90));
  out.names = names;
  return out;
}
// any prompt on screen with no way to answer it
function prompts(h, tag) {
  const d = h.w.document, out = [];
  const plan = d.getElementById("sync_plan");
  if (plan && !plan.classList.contains("hidden")) { const go = d.getElementById("sp_go"), no = d.getElementById("sp_no"); out.push(`sync plan: ${text(d.getElementById("sp_text")).slice(0, 400)} [OK ${go && !go.disabled ? "ok" : "MISSING/DISABLED"}, No ${no && !no.disabled ? "ok" : "MISSING/DISABLED"}]`); if (!go || go.disabled || !no) flag("BROKEN", `${tag}: sync plan can't be answered`); }
  for (const m of h.R().querySelectorAll(".modal")) { const btns = [...m.querySelectorAll("button")].filter((b) => !b.disabled); if (!btns.length) flag("BROKEN", `${tag}: a popup with no button: ${text(m).slice(0, 120)}`); }
  for (const x of h.dialogs.splice(0)) out.push(x);
  return out;
}
async function importFile(h, name, body) {
  click(h, "dataopen", h.w.document); await tick(200);
  L.pickBackupFile(h, name, body); await tick(400);
  const prev = text(h.$a("preview")), go = text(h.$a("pgo"));
  click(h, "pgo", h.w.document); await tick(900);
  const msg = text(h.$a("msg"));
  click(h, "back", h.w.document); await tick(200);
  return { prev, go, msg };
}
const photoKeys = async (h) => (await h.w.ARC.photos.all()).map((x) => x.key).sort();
const oldPhotoKeys = (idb) => Object.values(idb || {}).flatMap((d) => (d.rows || []).map((r) => r.key)).filter(Boolean).sort();

// J's two-year build-81 data set (reports/2026-12-18-J), made by J's build-old.js with build 81's own code. The generator
// is copied to OUT/jcopy and run there when its output is missing; build 81's code comes from B81, else OUT/b81, else a
// `git archive` of 52c4488 from REPO into a temporary folder.
function jData() {
  const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
  const DR = process.env.DR || "/root/w/dr", JC = path.join(L.OUT, "jcopy"), f = path.join(JC, "out/old-phone-files.json");
  if (!fs.existsSync(f)) {
    fs.mkdirSync(path.join(JC, "out"), { recursive: true });
    if (!fs.existsSync(path.join(JC, "build-old.js"))) for (const x of fs.readdirSync(path.join(DR, "reports/2026-12-18-J/repro"))) if (x.endsWith(".js")) fs.copyFileSync(path.join(DR, "reports/2026-12-18-J/repro", x), path.join(JC, x));
    let old = process.env.B81 || path.join(L.OUT, "b81");
    if (!fs.existsSync(path.join(old, "app/www/store.js"))) {
      old = fs.mkdtempSync(path.join(os.tmpdir(), "z4-b81-"));
      cp.execSync(`git -C "${L.REPO}" archive ${L.BUILDS[81]} app cards | tar -x -C "${old}"`);
    }
    cp.execFileSync(process.execPath, ["build-old.js"], { cwd: JC, env: { ...process.env, REPO_OLD: old, REPO_NEW: L.REPO }, stdio: "ignore" });
  }
  const P = JSON.parse, files = P(fs.readFileSync(f, "utf8"));
  fs.unlinkSync(f); // 4 MB: made again (6 s) when needed, so no file in OUT is over 1 MB
  return { files, ha: P(fs.readFileSync(path.join(JC, "out/old-ha.json"), "utf8")), nums: P(fs.readFileSync(path.join(JC, "out/old-numbers.json"), "utf8")) };
}
module.exports = { jData, problems, flag, listsOf, recs, recDiff, moneyOf, inspect, prompts, importFile, photoKeys, oldPhotoKeys };
