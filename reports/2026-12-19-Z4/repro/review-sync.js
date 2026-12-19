// Z4 step 5: the plant review on two devices after the upgrade. Build 82's phone (plants in free-text notes) is synced to
// Home Assistant. Then the phone gets this build and the dashboard runs this build too. Both offer "Check N Plants From
// Your Notes". The phone, offline, reviews both tanks (Use These → Save) and photographs a plant; the dashboard reviews
// Planted 40 too (its own random plant ids). The phone comes back online and syncs.
// Expected: one list per tank (no plant twice), the same on phone, HA and dashboard; the photo still on its plant;
// livestock numbers untouched; no prompt that can't be answered.
// Run: REPO=<checkout> node OUT/repro/review-sync.js      (needs out/state-b82.json: make.js 82)
const fs = require("fs");
const path = require("path");
const L = require("./lib");
const { act, click, tick, say, P, J, text, clone } = L;
const { problems, flag, listsOf, prompts, photoKeys } = require("./z4");
if (!fs.existsSync(path.join(L.OUT, "out", "state-b82.json"))) require("child_process").execFileSync(process.execPath, [path.join(__dirname, "make.js"), "82"], { stdio: "ignore", env: process.env });
const ST = P(fs.readFileSync(path.join(L.OUT, "out", "state-b82.json"), "utf8"));
const plantsIn = (lists, name) => { const it = lists.tanks.find((x) => x.summary === name); const d = P(it.description); return Array.isArray(d.plants2) ? d.plants2.filter((p) => !p.gone).map((p) => `${p.name}#${p.id.slice(-5)}${p.ids ? "+" + p.ids.length : ""}`) : null; };
const closeAll = async (R) => { for (let i = 0; i < 3 && R.getElementById("close"); i++) { R.getElementById("close").click(); await tick(30); } };
async function review(R, name, w) {
  [...R.querySelectorAll("[data-open]")].find((b) => text(b).startsWith(name)).click(); await tick(120);
  const b = R.getElementById("plreview"); if (!b) return "no review offered";
  const t = text(b); b.click(); await tick(80); R.getElementById("pl_use").click(); await tick(80); R.getElementById("edsave").click(); await tick(600);
  await closeAll(R); return t;
}

(async () => {
  L.setClock("2026-12-13T12:00:00");
  const ha = L.fakeHA({});
  const files = clone(ST.files);
  const o = await L.boot({ read: L.buildReader(82), files, label: "b82", ha, idb: false });
  await o.idle(); if (!o.w.document.getElementById("sync_plan").classList.contains("hidden")) { o.$a("sp_go").click(); await o.idle(); }
  await tick(4500); await o.idle();
  say(`build 82 synced: ${o.syncline()} | HA ${ha.lists.tanks.length} tanks`);
  const nums0 = L.numbers(ha.lists);
  L.setClock("2026-12-13T13:00:00");
  const h = await L.boot({ read: L.buildReader("new"), files, label: "phone (this build)", ha });
  await h.idle(); await tick(4500); await h.idle();
  say(`this build started: ${h.syncline()} | prompts ${J(prompts(h, "start"))}`);
  // the dashboard runs this build too
  const d = await L.dashboard(L.buildReader("new"), ha);
  // phone offline: reviews both tanks and photographs Rotala
  ha.offline = true;
  for (const n of ["Planted 40", "Shrimp 10"]) say(`  phone (offline): ${n}: ${await review(h.R(), n, h.w)} → ${J(plantsIn(listsOf(files), n))}`);
  L.openTank(h, "Planted 40"); await tick(150);
  const pt = [...h.R().querySelectorAll("[data-plhist]")].find((b) => /Rotala/.test(b.textContent));
  if (pt) { pt.click(); await tick(100); h.nextPhoto = L.fileOf(h, "rotala-phone.jpg"); await act(h, "📷 Rotala (phone)", () => h.R().querySelector(".plhist .phbtn").click(), { wait: 400 }); }
  await closeAll(h.R());
  // the dashboard reviews Planted 40 meanwhile
  say(`  dashboard: Planted 40: ${await review(d.R, "Planted 40", d.w)} → HA ${J(plantsIn(ha.lists, "Planted 40"))} | toasts ${J(d.toasts.slice(-2))}`);
  // the phone comes back
  ha.offline = false;
  L.setClock("2026-12-13T14:00:00");
  click(h, "ha_check", h.w.document); await h.idle(); await tick(4500); await h.idle();
  const pr = prompts(h, "after"); say(`phone back online: ${h.syncline()} | prompts ${J(pr)} | toasts ${J(h.toasts.slice(-4))}`);
  if (!h.w.document.getElementById("sync_plan").classList.contains("hidden")) { h.$a("sp_go").click(); await h.idle(); await tick(4500); await h.idle(); }
  d.c.hass = { ...ha.hass }; await tick(300);
  for (const n of ["Planted 40", "Shrimp 10"]) {
    const ph = plantsIn(listsOf(files), n), hp = plantsIn(ha.lists, n);
    const dn = (d.c._model().tanks.find((t) => t.name === n).plants2 || []).filter((p) => !p.gone).length;
    say(`  ${n}: phone ${ph.length} ${J(ph)}\n      HA ${hp.length} ${J(hp)} | dashboard ${dn}`);
    const names = ph.map((x) => x.split("#")[0].toLowerCase()); if (new Set(names).size !== names.length) flag("DATA", `${n}: a plant listed twice after the sync`);
    if (J(ph) !== J(hp)) flag("DATA", `${n}: phone and HA plant lists differ`);
  }
  // the Rotala photo: still on the Rotala the phone shows?
  const pk = (await photoKeys(h)).filter((k) => k.startsWith("plant:"));
  const t40 = P(listsOf(files).tanks.find((x) => x.summary === "Planted 40").description);
  for (const k of pk) { const id = k.split(":")[2]; const p = t40.plants2.find((x) => x.id === id || (x.ids || []).includes(id)); say(`  photo ${k} → ${p ? p.name + (p.id === id ? "" : " (merged into)") : "NO PLANT (detached)"}`); if (!p) flag("DATA", "the plant photo is attached to nothing after the sync"); }
  L.openTank(h, "Planted 40"); await tick(150);
  const pt2 = [...h.R().querySelectorAll("[data-plhist]")].find((b) => /Rotala/.test(b.textContent)); if (pt2) { pt2.click(); await tick(300); say(`  Rotala history on the phone: photo ${h.R().querySelector(".plhist [data-thumb] img") ? "shown" : "NOT shown"}`); if (!h.R().querySelector(".plhist [data-thumb] img")) flag("DATA", "Rotala's photo no longer shows after the sync"); }
  await closeAll(h.R());
  const dn = L.diffNumbers(nums0, L.numbers(listsOf(files))); say(`  livestock vs before: ${dn.join("; ") || "equal"}`); if (dn.length) flag("DATA", `numbers moved: ${dn.join("; ")}`);
  say(`errors: ${J([...h.errors, ...d.errors])}`);
  say(`\nflagged (${problems.length}):\n  ${problems.join("\n  ") || "none"}`);
  fs.writeFileSync(path.join(L.OUT, "out", "review-sync.txt"), L.log.join("\n") + "\n");
  process.exit(0);
})().catch((e) => { console.error("FAILED", e); fs.writeFileSync(path.join(L.OUT, "out", "review-sync.txt"), L.log.join("\n") + "\nFAILED " + (e.stack || e) + "\n"); process.exit(1); });
