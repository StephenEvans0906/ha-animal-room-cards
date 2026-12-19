// Step B + C: the upgrade path on build 83 (REPO), as a new phone user.
//  B. A fresh phone (build 83, nothing on it) imports OUT/out/backup82.json (made by a_make82.js with the real build 82)
//     through Backup & Phone Data → Restore A Backup → 📂 Import File, opens Siphon, does the plant review the app offers
//     on both planted tanks, then adds photos (tank banner, a livestock row, a plant) and exports a Full Backup with
//     photos through the main page's ⬇️ Export → Full Backup → Share.
//  C. A second fresh phone imports that file the same way; everything is compared (tanks, log, counts, plants, photos)
//     and the thumbnails are looked for on screen.
// Run: REPO=/root/w/w1w-C node /root/w/w1-C/repro/b_upgrade.js     (run a_make82.js first, or it is run for you)
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const L = require("./lib");
const { act, set, click, clickSel, openTank, tick, say, P, J, text, modal, tanks, logs, photosOf, vis } = L;

const BK = path.join(L.OUT, "out", "backup82.json");
if (!fs.existsSync(BK)) cp.execFileSync(process.execPath, [path.join(__dirname, "a_make82.js")], { stdio: "ignore", env: process.env });
const findings = [];
const flag = (label, s) => { findings.push(`${label}: ${s}`); say(`  >>> ${label}: ${s}`); };

async function importFile(h, name, body) {
  await act(h, "⚙️ Backup & Phone Data", () => click(h, "dataopen", h.w.document), { expectToast: false, wait: 300 });
  say("    Restore card:", text(h.$a("importcard")));
  await act(h, `📂 Import File (${name})`, () => L.pickBackupFile(h, name, body), { expectToast: false, wait: 300 });
  say("    Preview shown?", vis(h, "preview"), "|", text(h.$a("preview")));
  await act(h, `Tap "${text(h.$a("pgo"))}"`, () => click(h, "pgo", h.w.document), { wait: 800 });
  say("    Message:", text(h.$a("msg")));
  say("    On This Phone:", text(h.$a("onphone")).slice(0, 300));
  await act(h, `Tap "${text(h.$a("back"))}"`, () => click(h, "back", h.w.document), { expectToast: false, wait: 300 });
}
const census = (h) => {
  const t = tanks(h), out = {};
  for (const x of t) out[x.name] = { live: (x.livestock || []).map((r) => `${r.name}=${r.count}`).join(", "), plants2: Array.isArray(x.plants2) ? x.plants2.filter((p) => !p.gone).map((p) => `${p.name}[${(p.cells || []).join("")}${(p.tags || []).length ? "|" + p.tags.join("+") : ""}]`).join("; ") : null, note: x.plants || "" };
  return out;
};
const onScreenCounts = (h) => [...h.R().querySelectorAll("[data-open]")].map((b) => text(b).slice(0, 120));

(async () => {
  const read = L.newReader();
  const bk = fs.readFileSync(BK, "utf8"), bdoc = P(bk);
  say(`build 83 = ${cp.execFileSync("git", ["-C", L.REPO, "rev-parse", "--short", "HEAD"], { encoding: "utf8" }).trim()}; backup: ${bdoc.lists.tanks.length} tanks, ${bdoc.lists.log.length} log, ${bdoc.lists.supplies.length} supplies, photos key present: ${"photos" in bdoc}`);

  // ======================= B. phone 1 =======================
  L.setClock("2026-12-19T10:00:00");
  const h = await L.boot({ read, files: {}, label: "phone 1" });
  say("\n=== B1. fresh phone: first screen ===");
  say("    card shown?", vis(h, "cardview"), "| data page shown?", vis(h, "dataview"), "| welcome:", text(h.R().querySelector(".first")));
  say("    buttons on the first screen:", [...h.R().querySelectorAll("button")].map(text).concat([...h.w.document.querySelectorAll("#cardview > button")].filter((b) => !b.classList.contains("hidden")).map(text)).join(" | "));
  say("\n=== B2. import the build-82 backup ===");
  await importFile(h, "siphon-backup-2026-12-18.json", bk);
  const c1 = census(h);
  say("    after import:", J(c1, null, 1));
  say("    main page tiles:", onScreenCounts(h).join("\n      "));
  say("    log entries on phone:", logs(h).length, "(backup had", bdoc.lists.log.length + ")");

  say("\n=== B3. plant review: Planted 40 ===");
  await act(h, "Open Planted 40", () => openTank(h, "Planted 40"), { expectToast: false });
  const tm = h.R().querySelector("#plreview");
  say("    Tank Map section:", tm ? text(tm.parentElement).slice(0, 400) : "(no review button)");
  const infoKv = [...h.R().querySelectorAll(".kv")].map(text).filter((x) => /^Plants/.test(x));
  say("    info rows about plants:", J(infoKv));
  await act(h, `Tap "${text(tm)}"`, () => tm.click(), { expectToast: false, wait: 200 });
  say("    now showing:", text(h.R().querySelector(".mtitle")), "| review panel:", text(h.R().querySelector(".plreview")).slice(0, 2000));
  const rv = [...h.R().querySelectorAll(".plreview .kv")].map((k) => text(k));
  say("    review rows (" + rv.length + "):\n      " + rv.join("\n      "));
  // what each found plant got (read the parse the panel shows: the grid icons' aria/labels)
  const minis = [...h.R().querySelectorAll(".plreview .kv")].map((k) => { const m = k.querySelector(".plmini, [class*=mini]"); return m ? (m.getAttribute("aria-label") || m.getAttribute("title") || m.innerHTML.slice(0, 80)) : ""; });
  say("    grid labels:", J(minis));
  say("    plants note box still in More Notes?", !!h.$("ed_plants"), h.$("ed_plants") ? J(h.$("ed_plants").value.slice(0, 60)) : "");
  await act(h, `Tap "${text(h.$("pl_use"))}"`, () => click(h, "pl_use"));
  const rows1 = [...h.R().querySelectorAll("[data-plopen]")].map((b) => b.getAttribute("aria-label") + " / " + text(b));
  say("    list now:\n      " + rows1.join("\n      "));
  // a new user fixes what the reader got wrong: Monte Carlo is the carpet (front), "salvinia" lower case is fine
  const fix = async (name, fn, why) => {
    const b = [...h.R().querySelectorAll("[data-plopen]")].find((x) => x.querySelector(".pln") && x.querySelector(".pln").textContent.trim() === name);
    if (!b) { say(`    (no row named ${name} to fix)`); return; }
    await act(h, `Fix ${name}: ${why}`, async () => { b.click(); await tick(); await fn(); click(h, "pl_done"); }, { expectToast: false });
  };
  await fix("Monte Carlo carpet", async () => { set(h, "pl_name", "Monte Carlo"); }, "rename to Monte Carlo");
  await act(h, "Save (Edit Tank)", () => click(h, "edsave"), { wait: 500 });
  const t40 = tanks(h).find((x) => x.name === "Planted 40");
  say("    saved plants2:", J((t40.plants2 || []).map((p) => ({ n: p.name, c: p.cells, t: p.tags, note: p.note, added: p.added }))));
  say("    Plants note kept?", J(t40.plants).slice(0, 80));
  if (!h.$("ov")) { openTank(h, "Planted 40"); await tick(); }
  say("    tank popup Tank Map:", text([...h.R().querySelectorAll(".sect, .stitle, .sh")].find((x) => /Tank Map/.test(x.textContent))?.parentElement).slice(0, 700));
  const plInfo = [...h.R().querySelectorAll(".kv")].map(text).filter((x) => /^Plants/.test(x));
  say("    info rows about plants now:", J(plInfo));
  if (h.$("close")) { click(h, "close"); await tick(); }

  say("\n=== B4. plant review: Shrimp 10 ===");
  await act(h, "Open Shrimp 10", () => openTank(h, "Shrimp 10"), { expectToast: false });
  const tm2 = h.R().querySelector("#plreview");
  say("    Tank Map section:", tm2 ? text(tm2.parentElement).slice(0, 300) : "(no review button)");
  if (tm2) {
    await act(h, `Tap "${text(tm2)}"`, () => tm2.click(), { expectToast: false });
    say("    review rows:\n      " + [...h.R().querySelectorAll(".plreview .kv")].map(text).join("\n      "));
    await act(h, `Tap "${text(h.$("pl_use"))}"`, () => click(h, "pl_use"));
    await act(h, "Save (Edit Tank)", () => click(h, "edsave"), { wait: 500 });
  }
  const t10 = tanks(h).find((x) => x.name === "Shrimp 10");
  say("    saved plants2:", J((t10.plants2 || []).map((p) => ({ n: p.name, c: p.cells, t: p.tags, note: p.note }))));
  if (h.$("close")) { click(h, "close"); await tick(); }
  say("    Quarantine 5 (no note) shows a review?", await (async () => { openTank(h, "Quarantine 5"); await tick(); const x = !!h.R().querySelector("#plreview"); click(h, "close"); await tick(); return x; })());

  say("\n=== B5. photos ===");
  openTank(h, "Planted 40"); await tick();
  const tankBtn = [...h.R().querySelectorAll(".phbtn[data-photo^='tank:']")][0];
  say("    tank photo button:", tankBtn ? `${text(tankBtn)} (${tankBtn.getAttribute("aria-label")})` : "(none)");
  h.nextPhoto = L.fileOf(h, "planted40-front.jpg");
  await act(h, "📷 Add Photo (tank)", () => tankBtn.click(), { wait: 300 });
  const rowBtns = [...h.R().querySelectorAll(".phbtn[data-photo^='row:']")];
  say("    livestock row photo buttons:", rowBtns.map((b) => `${b.getAttribute("aria-label")} → ${b.dataset.photo}`).join(" | "));
  const neonBtn = rowBtns.find((b) => /Neon/.test(b.getAttribute("aria-label")));
  h.nextPhoto = L.fileOf(h, "neons.jpg");
  await act(h, "📷 Neon Tetra row", () => neonBtn.click(), { wait: 300 });
  // a plant: tap it on the Tank Map, then 📷 in its history
  const plTap = [...h.R().querySelectorAll("[data-plhist], [data-plh], .tmap button, .plmap button")].find((b) => /Rotala/.test(b.textContent));
  say("    Tank Map plant buttons:", [...h.R().querySelectorAll("[data-plhist]")].map(text).slice(0, 20).join(" | ") || "(none found by [data-plhist])");
  if (plTap) {
    await act(h, `Tap ${text(plTap)} on the Tank Map`, () => plTap.click(), { expectToast: false });
    say("    plant history:", text(h.R().querySelector(".plhist")).slice(0, 300));
    const pb = h.R().querySelector(".plhist .phbtn");
    h.nextPhoto = L.fileOf(h, "rotala.jpg");
    await act(h, "📷 Rotala (from its history)", () => pb.click(), { wait: 300 });
  } else flag("BROKEN?", "no tappable Rotala on the Tank Map");
  await tick(200);
  say("    thumbnails painted in the popup:", [...h.R().querySelectorAll("[data-thumb]")].map((e) => `${e.dataset.thumb}:${e.querySelector("img") ? "img" : "empty"}`).join(" "));
  const ph1 = await photosOf(h);
  say("    photos on phone 1:", ph1.map((x) => x.key).join(", "));
  if (h.$("close")) { click(h, "close"); await tick(); }

  say("\n=== B6. export a backup with photos ===");
  L.setClock("2026-12-19T12:00:00");
  say("    Export button at the bottom of the main page?", !!h.$("exportopen"), h.$("exportopen") ? text(h.$("exportopen")) : "");
  await act(h, "⬇️ Export", () => click(h, "exportopen"), { expectToast: false, wait: 200 });
  say("    Export popup:", modal(h));
  await act(h, "Full Backup → Share", () => click(h, "ex_json"), { wait: 600 });
  const exName = Object.keys(h.files).filter((k) => /^exports\/siphon-backup-.*\.json$/.test(k)).pop();
  const ex = h.files[exName], exDoc = P(ex);
  fs.writeFileSync(path.join(L.OUT, "out", "backup83-photos.json"), ex);
  say(`    ${exName}: ${(ex.length / 1024).toFixed(1)} KB, ${exDoc.lists.tanks.length} tanks, ${exDoc.lists.log.length} log, photos: ${(exDoc.photos || []).length} (${(exDoc.photos || []).map((x) => x.key).join(", ")})`);
  say("    share sheet got:", J(h.shared.slice(-1).map((x) => ({ title: x.title, files: x.files }))));
  if (h.$("close")) { click(h, "close"); await tick(); }

  // ======================= C. phone 2 =======================
  say("\n=== C1. second fresh phone imports it ===");
  L.setClock("2026-12-19T13:00:00");
  const g = await L.boot({ read, files: {}, label: "phone 2" });
  g.label = "phone 2";
  await importFile(g, exName.split("/").pop(), ex);
  const c2 = census(g);
  const same = (a, b) => J(a) === J(b);
  const c1now = census(h);
  say("    phone 1:", J(c1now)); say("    phone 2:", J(c2));
  say("    tanks/livestock/plants/notes equal?", same(c1now, c2));
  const sig = (hh) => logs(hh).map((l) => `${l.date}|${l.tankId}|${l.type}|${l.what || ""}|${l.count ?? ""}|${l.move || ""}`).sort();
  say("    log equal?", same(sig(h), sig(g)), `(${logs(h).length} vs ${logs(g).length})`);
  const plIds = (hh) => tanks(hh).flatMap((t) => (t.plants2 || []).map((p) => `${t.id}:${p.id}:${p.name}:${p.upd || ""}`)).sort();
  say("    plant ids and upd equal?", same(plIds(h), plIds(g)));
  await tick(200);
  const ph2 = await photosOf(g);
  say("    photos on phone 2:", ph2.length, ph2.map((x) => x.key).join(", "), "| same as phone 1?", same(ph1.map((x) => `${x.key}|${x.at}|${x.data}`).sort(), ph2.map((x) => `${x.key}|${x.at}|${x.data}`).sort()));
  openTank(g, "Planted 40"); await tick(300);
  say("    thumbnails painted on phone 2:", [...g.R().querySelectorAll("[data-thumb]")].map((e) => `${e.dataset.thumb}:${e.querySelector("img") ? "img" : "empty"}`).join(" "));
  const plTap2 = [...g.R().querySelectorAll("[data-plhist]")].find((b) => /Rotala/.test(b.textContent));
  if (plTap2) { plTap2.click(); await tick(300); say("    Rotala history on phone 2:", text(g.R().querySelector(".plhist")).slice(0, 200), "| thumb:", g.R().querySelector(".plhist [data-thumb] img") ? "img" : "empty"); }
  click(g, "close"); await tick();

  say("\n=== C2. import the same file again on phone 2 (doubling?) ===");
  await importFile(g, exName.split("/").pop(), ex);
  const ph2b = await photosOf(g);
  say("    photos after a second import:", ph2b.length, "| tanks:", tanks(g).length, "| log:", logs(g).length);

  say("\n=== C3. phone 2 logs a Loss on the Neon row: does its photo stay? ===");
  openTank(g, "Planted 40"); await tick();
  await act(g, "Loss: 1 Neon Tetra", async () => { set(g, "ev", "loss", "change"); await tick(); if (g.$("f_what_sel")) set(g, "f_what_sel", "Neon Tetra", "change"); await tick(); set(g, "f_count", "1"); click(g, "logbtn"); }, { wait: 400 });
  if (!g.$("ov")) { openTank(g, "Planted 40"); await tick(300); }
  await tick(200);
  say("    Neon row thumb:", [...g.R().querySelectorAll("[data-thumb^='row:']")].map((e) => `${e.dataset.thumb}:${e.querySelector("img") ? "img" : "empty"}`).join(" "));

  say("\n=== C4. phone 1 re-imports the OLD build-82 file over its reviewed plants (Replace Everything) ===");
  await importFile(h, "siphon-backup-2026-12-18.json", bk);
  const t40b = tanks(h).find((x) => x.name === "Planted 40");
  say("    Planted 40 plants2 after:", Array.isArray(t40b.plants2) ? t40b.plants2.length : "none (review offered again)", "| photos kept:", (await photosOf(h)).length);
  await act(h, "⚙️ Backup & Phone Data", () => click(h, "dataopen", h.w.document), { expectToast: false, wait: 300 });
  say("    Export / orphan line on data page:", text(h.$a("onphone")).slice(0, 300));
  click(h, "back", h.w.document); await tick();
  await act(h, "⬇️ Export", () => click(h, "exportopen"), { expectToast: false, wait: 400 });
  say("    Export popup now:", modal(h));
  if (h.$("close")) { click(h, "close"); await tick(); }

  say("\nerrors:", J([...h.errors, ...g.errors]));
  say("\nfindings flagged by the script:\n  " + (findings.join("\n  ") || "(none)"));
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); process.exit(1); });
